// Node 24 / Supabase REST reference service, no browser secret. No credentials included.
import http from 'node:http';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {assert,append,replay,learningManifest,digest} from './core.mjs';
const ID=/^[A-Za-z0-9_-][A-Za-z0-9_.:-]{0,99}$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const sha=b=>createHash('sha256').update(b).digest('hex');
export function createSupabaseAdapter({url,serviceKey,publicKey,fetcher=fetch}){
 assert(typeof url==='string'&&new URL(url).protocol==='https:'&&!new URL(url).username&&!new URL(url).password&&new URL(url).pathname==='/'&&typeof serviceKey==='string'&&serviceKey.length>10&&typeof publicKey==='string'&&publicKey.length>10,'Missing Supabase server configuration');
 const base=url.replace(/\/$/,'');const call=async(path,{token,body,method='GET',raw=false,bytes=false,headers={}}={})=>{
  const response=await fetcher(base+path,{method,headers:{apikey:token?publicKey:serviceKey,Authorization:'Bearer '+(token||serviceKey),...(body?{'Content-Type':bytes?'application/octet-stream':'application/json'}:{}),...headers},body:body?(bytes?body:JSON.stringify(body)):undefined,signal:AbortSignal.timeout(15000)});
  if(!response.ok){await response.arrayBuffer();const e=new Error('Backend request failed ('+response.status+')');e.status=response.status;throw e}
  return raw?Buffer.from(await response.arrayBuffer()):await response.json()
 };
 const query=(p,filter)=>'/rest/v1/'+p+'?'+new URLSearchParams(filter);
 return {
  async authorize(org,token){assert(ID.test(org)&&typeof token==='string'&&token.length<10000,'Invalid identity context');const u=await call('/auth/v1/user',{token});assert(UUID.test(u.id),'Invalid authenticated identity');const members=await call(query('rei_integration_members',{org_id:'eq.'+org,user_id:'eq.'+u.id,select:'role'}));assert(members.length===1,'Membership required');const o=await call(query('rei_integration_orgs',{id:'eq.'+org,select:'id,origin,seq,head'}));assert(o.length===1,'Unknown organization');return {actor:{id:u.id,role:members[0].role},org:o[0]}},
  async getEvents(org){const all=[];for(let offset=0;;offset+=500){const page=await call(query('rei_integration_events',{org_id:'eq.'+org,select:'event',order:'seq.asc',limit:'500',offset:String(offset)}));assert(Array.isArray(page),'Invalid event page');all.push(...page.map(x=>x.event));if(page.length<500)break;assert(all.length<=10000,'Pilot ledger limit')}return all},
  async append(org,actor,expected,event){return call('/rest/v1/rpc/rei_append_evidence_event',{method:'POST',body:{p_org:org,p_actor:actor.id,p_expected:expected,p_event:event}})},
  async assertAssignees(org,tasks){const roster=await call(query('rei_integration_members',{org_id:'eq.'+org,select:'user_id,role'}));for(const t of tasks){assert(roster.some(m=>m.user_id===t.owner&&m.role==='operator'),'Owner not authorized in tenant');assert(roster.some(m=>m.user_id===t.receiver&&m.role==='reviewer'),'Receiver not authorized in tenant')}},
  async putArtifact(org,actor,ref,bytes){assert(ID.test(ref)&&bytes.length>0&&bytes.length<=1048576,'Invalid artifact');const key=encodeURIComponent(org)+'/'+encodeURIComponent(actor.id)+'/'+encodeURIComponent(ref);await call('/storage/v1/object/rei-evidence-private/'+key,{method:'POST',body:bytes,bytes:true,headers:{'x-upsert':'false'}});return {ref,sha256:sha(bytes),bytes:bytes.length}},
  async getArtifact(org,actor,ref){assert(ID.test(ref)&&UUID.test(actor.id),'Invalid artifact ref or owner');const key=encodeURIComponent(org)+'/'+encodeURIComponent(actor.id)+'/'+encodeURIComponent(ref);const bytes=await call('/storage/v1/object/authenticated/rei-evidence-private/'+key,{raw:true});assert(bytes.length>0&&bytes.length<=1048576,'Invalid stored artifact size');return bytes},
  async verifyArtifact(org,actor,ref,expected){const bytes=await this.getArtifact(org,actor,ref);assert(sha(bytes)===expected,'Evidence content hash mismatch');return bytes}
 };
}
async function body(req){let n=0,parts=[];for await(const chunk of req){n+=chunk.length;assert(n<=2*1024*1024,'Request too large');parts.push(chunk)}return JSON.parse(Buffer.concat(parts).toString('utf8'))}
const respond=(res,code,value)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value))};
export function createService(adapter){
 return http.createServer(async(req,res)=>{
  try{
   const m=/^\/api\/integration\/([A-Za-z0-9_-][A-Za-z0-9_.:-]{0,99})\/(state|command|artifact|learning)$/.exec(new URL(req.url,'http://local').pathname);if(!m)return respond(res,404,{error:'Not found'});
   const token=/^Bearer (\S+)$/.exec(req.headers.authorization||'')?.[1];if(!token)return respond(res,401,{error:'Authentication required'});
   const {actor,org}=await adapter.authorize(m[1],token);assert(org.id===m[1],'Tenant mismatch');
   const load=async()=>{const events=await adapter.getEvents(org.id);const state=await replay(org.id,org.origin,events);assert(state.seq===org.seq&&state.head===org.head,'Snapshot advanced; retry');return {events,state}};
   if(req.method==='POST'&&m[2]==='artifact'){
    assert(['operator','reviewer','admin'].includes(actor.role),'Artifact role denied');const p=await body(req);assert(typeof p.ref==='string'&&ID.test(p.ref)&&typeof p.base64==='string'&&/^[A-Za-z0-9+/]*={0,2}$/.test(p.base64),'Invalid artifact');const bytes=Buffer.from(p.base64,'base64');assert(bytes.toString('base64')===p.base64&&bytes.length>0&&bytes.length<=1048576,'Noncanonical or oversized artifact');return respond(res,201,await adapter.putArtifact(org.id,actor,p.ref,bytes));
   }
   if(req.method==='GET'&&m[2]==='artifact'){
    const q=new URL(req.url,'http://local').searchParams,owner=q.get('owner')||actor.id,ref=q.get('ref');
    assert(['admin','reviewer'].includes(actor.role)||(actor.role==='operator'&&owner===actor.id),'Artifact access denied');
    assert(UUID.test(owner)&&ID.test(ref||''),'Invalid artifact lookup');const bytes=await adapter.getArtifact(org.id,{id:owner},ref);
    return respond(res,200,{ref,owner,sha256:sha(bytes),base64:bytes.toString('base64')});
   }
   if(req.method==='GET'&&m[2]==='state'){assert(actor.role!=='learner','Raw state access denied for learner');const {state}=await load();return respond(res,200,state)}
   if(req.method==='GET'&&m[2]==='learning'){assert(['learner','admin'].includes(actor.role),'Dataset export denied');const {state}=await load();return respond(res,200,learningManifest(state))}
   if(req.method==='POST'&&m[2]==='command'){
    assert(actor.role!=='learner','Command access denied');const command=await body(req);const {events,state}=await load();const x=await append({orgId:org.id,origin:org.origin,events,actor,command});
    if(!x.duplicate){
     if(command.type==='stageImport'||(command.type==='reviewImport'&&command.payload.decision==='approve')){
      const p=command.type==='stageImport'?command.payload:state.imports[command.payload.id];
      const uploader=command.type==='stageImport'?actor:{id:p.submittedBy};
      const bytes=await adapter.verifyArtifact(org.id,uploader,p.sourceRef,p.sourceHash);
      const source=JSON.parse(Buffer.from(bytes).toString('utf8'));
      assert(source.origin===org.origin,'Source origin differs from tenant');
      assert(await digest({rows:source.rows,coverage:source.coverage})===p.dataHash,'Parsed source rows differ from reviewed payload');
     }
     if(command.type==='registerWorkflow')await adapter.assertAssignees(org.id,command.payload.tasks);
     if(command.type==='registerModel')await adapter.verifyArtifact(org.id,actor,command.payload.artifactRef,command.payload.sha256);
     if(command.type==='reviewGate'&&command.payload.decision==='accept'){const t=state.runs[command.payload.runId].tasks[command.payload.taskId];const ev=t.evidence.at(-1);await adapter.verifyArtifact(org.id,{id:ev.submittedBy},ev.sourceRef,ev.sha256)}
     if(command.type==='submitGate')await adapter.verifyArtifact(org.id,actor,command.payload.evidence.sourceRef,command.payload.evidence.sha256);
     if(command.type==='approveRule'||command.type==='approveWorkflow')await adapter.verifyArtifact(org.id,actor,command.payload.reviewRef,command.payload.reviewHash);
     await adapter.append(org.id,actor,state.head,x.event);
    }
    return respond(res,x.duplicate?200:201,{event:x.event,state:x.state,duplicate:x.duplicate})
   }
   return respond(res,405,{error:'Method not allowed'})
  }catch(e){const msg=e.message||'Request rejected';return respond(res,msg.includes('Membership')||msg.includes('denied')||e.status===401||e.status===403?403:msg.includes('Stale')||msg.includes('advanced')||msg.includes('Idempotency')?409:400,{error:msg})}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const adapter=createSupabaseAdapter({url:process.env.SUPABASE_URL,serviceKey:process.env.SUPABASE_SERVICE_ROLE_KEY,publicKey:process.env.SUPABASE_ANON_KEY});
 createService(adapter).listen(Number(process.env.PORT||8787),'127.0.0.1',()=>console.log('REI integration API on loopback; configure private HTTPS reverse proxy.'));
}
