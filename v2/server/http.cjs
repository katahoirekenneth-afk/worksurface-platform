'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {createStore}=require('./store.cjs'),{createAssistant}=require('./assistant.cjs');
const {fail,safeEqual}=require('./security.cjs');
const root=path.resolve(__dirname,'../web');
const assets=new Map([['/v2/','index.html'],['/v2/index.html','index.html'],['/v2/styles.css','styles.css'],['/v2/app.js','app.js'],['/v2/framework-contract.js','../../framework-contract.js'],['/v2/workfield.js','workfield.js'],['/v2/theme.js','theme.js'],['/v2/gux.css','gux.css']]);
const cookieKey='ws_v2_session';
function readCookie(req){
  const all=(req.headers.cookie||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(cookieKey+'='));
  return all.length===1?all[0].slice(cookieKey.length+1):null;
}
function createApp({dbFile=':memory:',setupToken='',publicOrigin=null,apiKey='',model='',fetcher,store=createStore(dbFile)}={}){
  if(publicOrigin){const u=new URL(publicOrigin);if(u.origin!==publicOrigin||!['http:','https:'].includes(u.protocol))throw new Error('PUBLIC_ORIGIN must be an exact origin')}
  const assistant=createAssistant(store,{apiKey,model,fetcher}),buckets=new Map(),inflight=new Set();
  function rate(key,max,windowMs){
    const now=Date.now();
    if(buckets.size>10000)for(const [k,v] of buckets){if(v.until<=now)buckets.delete(k)}
    if(buckets.size>20000&&!buckets.has(key))throw fail(429,'Rate limiter busy; retry later');
    let b=buckets.get(key);if(!b||b.until<=now){b={n:0,until:now+windowMs};buckets.set(key,b)}
    if(++b.n>max)throw fail(429,'Too many requests; retry later');
  }
  function headers(res){
    res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
    res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
  }
  function send(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data))}
  const secure=publicOrigin?.startsWith('https://')?'; Secure':'';
  function sessionCookie(res,key){res.setHeader('Set-Cookie',cookieKey+'='+key+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+(key?43200:0)+secure)}
  async function body(req){
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw fail(415,'Use application/json');
    const chunks=[];let length=0;
    for await(const chunk of req){length+=chunk.length;if(length>65536)throw fail(413,'Request too large');chunks.push(chunk)}
    try{const o=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!o||Array.isArray(o)||typeof o!=='object')throw Error();return o}catch{throw fail(400,'Invalid JSON object')}
  }
  const server=http.createServer(async(req,res)=>{
    headers(res);
    try{
      const method=req.method,raw=req.url||'/';if(!raw.startsWith('/')||raw.startsWith('//'))throw fail(400,'Invalid request path');
      const url=new URL(raw,'http://loopback'),p=url.pathname;
      if(method==='GET'&&p==='/'){res.writeHead(302,{Location:'/v2/'});res.end();return}
      if(method==='GET'&&p==='/v2'){res.writeHead(302,{Location:'/v2/'});res.end();return}
      if(method==='GET'&&assets.has(p)){
        const f=assets.get(p),ctype=f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/javascript';
        res.writeHead(200,{'Content-Type':ctype+'; charset=utf-8'});res.end(fs.readFileSync(path.join(root,f)));return;
      }
      if(!p.startsWith('/api/v2/'))throw fail(404,'Not found');
      const route=p.slice('/api/v2'.length),write=method==='POST'||method==='PATCH';
      if(!write&&method!=='GET')throw fail(405,'Method not allowed');
      if(write){
        const port=server.address().port,allowed=publicOrigin?[publicOrigin]:['http://127.0.0.1:'+port,'http://localhost:'+port];
        if(!allowed.includes(req.headers.origin))throw fail(403,'Same-origin request required');
      }
      const ip=req.socket.remoteAddress||'unknown';
      if(method==='GET'&&route==='/health')return send(res,200,{ok:true,version:'2.1-gux-pilot',externalAssistant:assistant.enabled});
      if(method==='POST'&&['/setup','/login','/accept'].includes(route)){
        rate('auth:'+ip,20,60000);rate('auth:global',120,60000);const data=await body(req);
        if(route==='/setup'){
          if(setupToken.length<32||!safeEqual(setupToken,data.setupToken))throw fail(403,'Setup unavailable or token invalid');
          return send(res,201,store.provision(data,{firstOnly:true}));
        }
        if(route==='/accept')return send(res,201,store.accept(data));
        const r=store.login(data);sessionCookie(res,r.key);return send(res,200,{user:r.user,csrf:r.csrf});
      }
      const key=readCookie(req),user=store.authenticate(key);
      if(!user)throw fail(401,'Sign in required');
      if(write&&!safeEqual(req.headers['x-csrf-token'],user.csrf))throw fail(403,'Invalid CSRF token');
      if(method==='POST'&&route==='/logout'){store.logout(key);sessionCookie(res,'');return send(res,200,{ok:true})}
      if(method==='GET'&&route==='/workspace')return send(res,200,{...store.overview(user),externalAssistant:assistant.enabled});
      if(method==='GET'&&route==='/audit')return send(res,200,store.auditView(user));
      if(method==='POST'&&route==='/invite')return send(res,201,store.invite(user,await body(req)));
      const memberMatch=/^\/members\/([a-f0-9-]{36})\/status$/.exec(route);
      if(method==='POST'&&memberMatch)return send(res,200,store.memberStatus(user,memberMatch[1],await body(req)));
      if(method==='POST'&&route==='/departments')return send(res,201,store.addDepartment(user,await body(req)));
      if(method==='POST'&&route==='/department-teams')return send(res,201,store.assignDepartment(user,await body(req)));
      if(method==='POST'&&route==='/axis-weeks')return send(res,201,store.recordAxisWeek(user,await body(req)));
      if(method==='GET'&&route==='/axis-weeks')return send(res,200,{records:store.axisWeeks(user)});
      if(method==='POST'&&route==='/teams')return send(res,201,store.addTeam(user,await body(req)));
      if(method==='POST'&&route==='/projects')return send(res,201,store.addProject(user,await body(req)));
      if(method==='POST'&&route==='/tasks')return send(res,201,store.addTask(user,await body(req)));
      if(method==='POST'&&route==='/assistant'){
        rate('ai:'+user.id,12,60000);if(inflight.has(user.id))throw fail(429,'Assistant request already running');
        inflight.add(user.id);try{return send(res,200,await assistant.ask(user,await body(req)))}finally{inflight.delete(user.id)}
      }
      const match=/^\/tasks\/([a-f0-9-]{36})(?:\/(events|evidence|analytics|decisions|field))?$/.exec(route);
      if(match){
        const [,tid,action]=match;
        if(method==='GET'&&!action)return send(res,200,store.details(user,tid));
        if(method==='PATCH'&&!action)return send(res,200,store.patchTask(user,tid,await body(req)));
        if(method==='POST'&&action==='field')return send(res,201,store.recordField(user,tid,await body(req)));
        if(method==='POST'&&action==='events')return send(res,201,store.record(user,tid,await body(req)));
        if(method==='POST'&&action==='evidence')return send(res,201,store.addEvidence(user,tid,await body(req)));
        if(method==='POST'&&action==='decisions')return send(res,201,store.decide(user,tid,await body(req)));
        if(method==='POST'&&action==='analytics')return send(res,200,store.analytics(user,tid,await body(req)));
      }
      throw fail(404,'Not found');
    }catch(e){if(!res.headersSent){const status=e.status||500;send(res,status,{error:status===500?'Internal server error':e.message});if(status===500)console.error('Unhandled server error:',e.code||e.name)}else res.end()}
  });
  server.requestTimeout=35000;server.headersTimeout=10000;server.keepAliveTimeout=5000;
  return {server,store,assistant};
}
module.exports={createApp};
