// ================= Switchboard (from the Worksurface Switchboard artifact), read from the platform's own tasks =================
// i = input committed (cost), Σ = output earned (value × progress), j = throughput per day, k = spare days before due.
const SBK=['i','S','j','k'],SBS={i:'i',S:'Σ',j:'j',k:'k'},SBN={i:'input committed',S:'output earned',j:'throughput per day',k:'spare days'},SBO={prod:['i','S','j','k'],cap:['j','k','i','S']};
const sbCfg=()=>{if(!st.sb||!Array.isArray(st.sb.custom))st.sb={mode:'prod',custom:['i','S','j','k'],th:0.5};return st.sb};
const sbOrd=()=>sbCfg().mode==='custom'?st.sb.custom:SBO[st.sb.mode];
const sbPpl=t=>String(t.people!=null&&t.people!==''?t.people:(t.owner||'')).split(',').map(s=>s.trim()).filter(Boolean);
const zeta=s=>{let z=0;for(let k=1;k<=3000;k++)z+=Math.pow(k,-s);return z+Math.pow(3000,1-s)/(s-1)};
const SBHW=[1,1,2,3,4,5].map((h,i)=>i?(Math.sqrt(zeta(i+1))-1)/(Math.sqrt(zeta(2))-1):1),SBMAXH=SBHW.findIndex((w,h)=>h>0&&w<0.05)-1;
function sbRaw(t){const tg=+t.target||0,dn=+t.done||0,s=parse(t.start),d=parse(t.due),endT=t.status==='Done'&&d&&d<TODAY?d:TODAY,days=s&&endT>s?Math.max(1,(endT-s)/864e5):0;
  const j=days?dn/days:0,left=d?Math.max(0,(d-TODAY)/864e5):0,rem=Math.max(0,tg-dn),need=rem?(j>0?rem/j:Infinity):0;
  return{i:+t.cost||0,S:(+t.value||0)*Math.min(1,tg?dn/tg:0),j,k:isFinite(need)?Math.max(0,left-need):0,left,rem,need}}
function sbEval(){const ord=sbOrd(),raw=st.tasks.map(sbRaw),mx={};SBK.forEach(k=>mx[k]=Math.max(0,...raw.map(r=>r[k])));
  return st.tasks.map((t,n)=>{const v={};SBK.forEach(k=>v[k]=mx[k]?raw[n][k]/mx[k]:0);const links=[0,1,2].map(x=>v[ord[x]]>v[ord[x+1]]),held=links.filter(Boolean).length;
    return{t,r:raw[n],v,links,held,score:ord.reduce((a,k,x)=>a+(4-x)*v[k],0)/10*100}})}
function sbLinks(ev){const n=ev.length,th=sbCfg().th,mean={};SBK.forEach(k=>mean[k]=n?ev.reduce((a,e)=>a+e.v[k],0)/n:0);
  const c=ev.map(e=>SBK.map(k=>e.v[k]-mean[k])),nr=c.map(x=>Math.hypot(...x)),L=c.map((a,m)=>c.map((b,q)=>m===q?1:(nr[m]&&nr[q]?a.reduce((s,x,y)=>s+x*b[y],0)/(nr[m]*nr[q]):0)));
  const par=ev.map((_,x)=>x),f=x=>par[x]===x?x:(par[x]=f(par[x])),edges=[];for(let m=0;m<n;m++)for(let q=m+1;q<n;q++)if(L[m][q]>=th){edges.push([m,q,L[m][q]]);par[f(m)]=f(q)}
  const roots=[],mod=[];ev.forEach((_,x)=>{const r=f(x);if(!roots.includes(r))roots.push(r);mod[x]=roots.indexOf(r)});
  const adj=ev.map(()=>[]);edges.forEach(([a,b])=>{adj[a].push(b);adj[b].push(a)});return{L,mod,edges,adj,deg:adj.map(a=>a.length),count:roots.length}}
function sbCollab(ev,K,idx){const n=ev.length,th=sbCfg().th,Ps=ev.map(e=>new Set(sbPpl(e.t).map(s=>s.toLowerCase())));
  const J=Ps.map((a,i)=>Ps.map((b,k)=>{if(i===k)return 1;let c=0;a.forEach(x=>{if(b.has(x))c++});const u=a.size+b.size-c;return u?c/u:0}));
  let need=0,met=0;const gaps=[];for(let a=0;a<n;a++)for(let b=a+1;b<n;b++)if(K.L[a][b]>=th){need++;if(J[a][b]>0)met++;else gaps.push([a,b])}
  const mine=ev.map((_,k)=>k).filter(k=>k!==idx&&K.L[idx][k]>=th),hm=(x,y)=>x+y>0?2*x*y/(x+y):0,harm=mine.length?mine.reduce((s,k)=>s+hm(Math.max(0,K.L[idx][k]),J[idx][k]),0)/mine.length:0;
  const shared=ev.map((_,k)=>k).filter(k=>k!==idx&&J[idx][k]>0),cross=shared.filter(k=>K.mod[k]!==K.mod[idx]).length,myGaps=mine.filter(k=>!(J[idx][k]>0));
  const role=!mine.length&&!shared.length?'Idle':myGaps.length?'Slipping gear':cross?'Drive train':'Chassis';
  const names={};ev.forEach((e,k)=>sbPpl(e.t).forEach(p=>{const kk=p.toLowerCase();(names[kk]=names[kk]||{name:p,tasks:[]}).tasks.push(k)}));
  const people=Object.values(names).map(p=>{let s=0,c=0;for(let a=0;a<p.tasks.length;a++)for(let b=a+1;b<p.tasks.length;b++){s+=Math.max(0,K.L[p.tasks[a]][p.tasks[b]]);c++}return{...p,har:c?s/c:1}});
  return{J,STC:need?met/need:1,need,met,gaps,harm,mine,myGaps,shared,cross,role,people,rho:n>1?(mine.length+shared.length)/(2*(n-1)):0}}
const SBPH=[['Align',0],['Design',.12],['Validate',.28],['Prepare',.42],['Equip',.56],['Integrate',.70],['Test',.85],['Operate',1]],SBRK=['Trainee','Assistant','Associate','Specialist','Senior','Lead','Manager','Head'];
const sbPhase=c=>{let k=0;SBPH.forEach(([,v],i)=>{if(c>=v-1e-9)k=i});return k},sbPips=(n,of)=>`<span class="pips" aria-label="step ${n} of ${of}">${Array.from({length:of},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</span>`;
const SBG=[['G02','Vacuum first','Clear missing items before logging work: a blocked start wastes the growth steps.','vstart',3],['G03','Alignment','When a switchboard link breaks, fix the measure on its left first: it carries more weight.','align',2],
  ['G06','Behind pace','Progress trails the calendar. Review inputs and missing items before the next round of work.','behind',2.5],['G07','Weak bridge','This new task resembles no routine one. Write its own routine steps, or apply a template, before scaling it.','bridge',2],
  ['G10','Work in progress','More than 3 tasks in progress splits focus. Close or park one before starting another.','wip',1.5],['G11','Closure at 105','Task is done: attach evidence (count, signature or photo) so its work value can be certified.','close',2],
  ['G12','Hub coordination','This task is a hub in its module. Coordinate linked tasks through it and update them together.','hub',1],['G13','Conway gap','This task is coupled to work that shares no one with it. Add a person across, or set a standing check-in.','conway',2]];
function renderSB(){const C=sbCfg(),ord=sbOrd(),ev=sbEval(),n=ev.length,t=sel();if(!n||!t){$('sbChain').innerHTML='<p>No tasks yet.</p>';return}
  const idx=Math.max(0,ev.findIndex(e=>e.t.id===t.id)),K=sbLinks(ev),CB=sbCollab(ev,K,idx),e=ev[idx];
  document.querySelectorAll('[data-sbm]').forEach(b=>b.classList.toggle('on',b.dataset.sbm===C.mode));$('sbCus').hidden=C.mode!=='custom';
  $('sbChain').innerHTML=ord.map((k,x)=>{const c=x<3?ev.filter(q=>q.links[x]).length:0,f=c/n,col=f>=.67?'var(--ok)':f>=.34?'var(--warn)':'var(--bad)';return`<div class="sbt"><b>${SBS[k]}</b><small>${SBN[k]}</small></div>`+(x<3?`<div class="sbw"><b style="color:${col}">&gt;</b><small>${c}/${n} hold</small></div>`:'')}).join('');
  $('sbCus').innerHTML=C.custom.map((k,x)=>`<select data-sbx="${x}" aria-label="Position ${x+1}">${SBK.map(o=>`<option value="${o}"${o===k?' selected':''}>${SBS[o]} · ${SBN[o]}</option>`).join('')}</select>`).join(' &gt; ');
  const cur=calcCfg().cur||'UGX',rk=[...ev].sort((a,b)=>b.score-a.score);
  $('sbRank').innerHTML='<thead><tr><th>Rank</th><th>Task</th><th>i</th><th>Σ</th><th>j</th><th>k</th><th>Links</th><th>Score</th></tr></thead><tbody>'+rk.map((q,x)=>`<tr data-sel="${q.t.id}" style="cursor:pointer" class="${q.t.id===t.id?'sel':''}"><td class="r">${x+1}</td><td>${esc(q.t.name)}</td><td class="r">${fmtC(q.r.i,'')}</td><td class="r">${fmtC(q.r.S,'')}</td><td class="r">${nf(q.r.j,1)}</td><td class="r">${nf(q.r.k,1)}</td><td class="mono">${ord.map((k,y)=>SBS[k]+(y<3?`<span class="${q.links[y]?'y':'x'}"> ${q.links[y]?'&gt;':'≯'} </span>`:'')).join('')} · ${q.held}/3</td><td class="r">${q.score.toFixed(1)}</td></tr>`).join('')+'</tbody>';
  $('sbTh').value=C.th;$('sbThv').textContent=(+C.th).toFixed(2);
  const cell=v=>`rgba(${v>=0?'45,160,140':'214,69,69'},${(Math.min(1,Math.abs(v))*.55).toFixed(2)})`;
  $('sbMx').innerHTML=`<tr><th></th>${ev.map((_,x)=>`<th>T${x+1}</th>`).join('')}</tr>`+ev.map((q,m)=>`<tr><th class="rl" title="${esc(q.t.name)}">T${m+1} ${esc(q.t.name.length>18?q.t.name.slice(0,17)+'…':q.t.name)}</th>${ev.map((_,y)=>`<td class="${m!==y&&K.L[m][y]>=C.th?'hit':''}" style="background:${m===y?'transparent':cell(K.L[m][y])}">${m===y?'·':K.L[m][y].toFixed(2)}</td>`).join('')}</tr>`).join('');
  const groups=[];ev.forEach((_,x)=>(groups[K.mod[x]]=groups[K.mod[x]]||[]).push(x));
  $('sbMods').innerHTML=`<b>${K.count} module${K.count===1?'':'s'} · ${K.edges.length} link${K.edges.length===1?'':'s'}</b>`+groups.map((g,k)=>`<p style="margin:6px 0 0;font-size:15px"><b>M${k+1}</b> ${g.map(x=>`T${x+1} ${esc(ev[x].t.name)}${K.deg[x]&&K.deg[x]===Math.max(...K.deg)?' (hub)':''}`).join(' · ')}</p>`).join('');
  // reach, norms
  const hop=ev.map(()=>-1);hop[idx]=0;const qq=[idx];while(qq.length){const x=qq.shift();for(const y of K.adj[x])if(hop[y]<0){hop[y]=hop[x]+1;qq.push(y)}}
  const others=ev.map((_,k)=>k).filter(k=>k!==idx),inR=others.filter(k=>hop[k]>0&&hop[k]<=SBMAXH),infl=inR.reduce((s,k)=>s+SBHW[hop[k]]*Math.abs(K.L[idx][k]),0);
  let s2=0;for(let a=0;a<n;a++)for(let b=0;b<n;b++)if(a!==b)s2+=K.L[a][b]**2;const Kc=n>1?Math.sqrt(s2/(n*(n-1))):0;
  const push=(e.v.S+e.v.j)/2,pull=(e.v.i+e.v.k)/2,B=push+pull?(push-pull)/(push+pull):0,pos=K.L[idx].map((r,k)=>[r,k]).filter(([r,k])=>k!==idx&&r>0.05),Hc=pos.length?pos.length/pos.reduce((s,[r])=>s+1/r,0):0;
  const best=others.length?others.reduce((b,k)=>K.L[idx][k]>K.L[idx][b]?k:b,others[0]):null,brk=e.links.findIndex(x=>!x),miss=(t.missing||[]).length,share=others.length?inR.length/others.length:0;
  const NR=[['N1','Coupling to identity',Kc.toFixed(2),'≤ 0.60',Kc<=.6,'Tasks are entangled: raise the link threshold, or split the largest module so changes stay local.'],
    ['N2','Push ↔ pull balance',(B>0?'+':'')+B.toFixed(2),'−0.35 to +0.35',Math.abs(B)<=.35,B>0?'Output is outrunning input: commit more input or free spare days before pushing more output.':'Input is waiting: raise throughput to pull it through.'],
    ['N3','Harmonic correlation',Hc.toFixed(2),'≥ 0.25',Hc>=.25,best===null?'Add related tasks so this one has partners.':`Weakly tied: link it to T${best+1} ${ev[best].t.name}, its closest match.`],
    ['N4','coπξ reach share',Math.round(share*100)+'%','≤ 50% of tasks',share<=.5,`A change here reaches ${inR.length} tasks within ${SBMAXH} hops: log it and tell those owners before acting.`],
    ['N5','Missing to start',String(miss),'0 once work starts',!miss||t.status==='Not started',`Clear: ${(t.missing||[])[0]||''}.`],
    ['N6','Switchboard links held',e.held+'/3','3/3',e.held===3,brk<0?'':`Fix the first broken link: raise ${SBN[ord[brk]]} (${SBS[ord[brk]]}) above ${SBN[ord[brk+1]]} (${SBS[ord[brk+1]]}).`],
    ['N7','Conway congruence',Math.round(CB.STC*100)+'%','≥ 70% of coupled pairs share people',CB.STC>=.7,CB.gaps.length?`T${CB.gaps[0][0]+1} and T${CB.gaps[0][1]+1} are coupled but share no one: add a person across them, or set a standing check-in.`:''],
    ['N8','Collaboration harmony',CB.harm.toFixed(2),'≥ 0.30',CB.harm>=.3||!CB.mine.length,CB.myGaps.length?`Bring someone from T${CB.myGaps[0]+1} ${ev[CB.myGaps[0]].t.name} onto this task.`:'Share people with the tasks this one is coupled to.']];
  $('sbH').textContent='Norms and suggested actions · '+t.name;
  $('sbRo').innerHTML=[[CB.role,`Role in the team structure (Conway): ${{Chassis:'its coupled tasks share its people',['Drive train']:'carries people into other modules','Slipping gear':'coupled to work that shares no one with it',Idle:'no work or people links yet'}[CB.role]}`],[`${inR.length} of ${others.length}`,`Tasks a change reaches within ${SBMAXH} hops (weighted ${infl.toFixed(2)})`],[CB.rho.toFixed(2),'Density ρ: work and people links against all possible']].map(([b,s])=>`<div><b>${esc(b)}</b><span>${s}</span></div>`).join('');
  $('sbNrm').innerHTML='<thead><tr><th>Norm</th><th>Measure</th><th>Value</th><th>Standard</th><th>Status</th><th>Suggested action</th></tr></thead><tbody>'+NR.map(([id,nm,v,sd,ok,act])=>`<tr><td class="mono">${id}</td><td>${nm}</td><td class="r">${v}</td><td>${sd}</td><td class="${ok?'y':'x'}">${ok?'Within':'Outside'}</td><td>${ok?'<span class="note">No action needed.</span>':esc(act)}</td></tr>`).join('')+'</tbody>';
  // guideline bot
  const c=calc(t),wip=st.tasks.filter(x=>x.status==='In progress').length,cert=st.wvu.some(w=>live(w)&&w.taskId===t.id),nov=prof(t).novelty==='new';let br=-2;ev.forEach((q,k)=>{if(k!==idx&&prof(q.t).novelty!=='new')br=Math.max(br,K.L[idx][k])});
  const f={vstart:miss?Math.min(1,miss/3):0,align:1-e.held/3,behind:c.pace==='Behind'?1:0,bridge:nov&&br<0.3?1:0,wip:Math.max(0,Math.min(1,(wip-3)/3)),close:t.status==='Done'&&!cert?1:0,hub:K.deg[idx]>=2?1:0,conway:CB.myGaps.length?1:0};
  const fired=SBG.map(g=>({g,s:g[4]*f[g[3]]})).filter(x=>x.s>0.15).sort((a,b)=>b.s-a.s).slice(0,4);
  $('sbBot').innerHTML=fired.length?fired.map(({g,s})=>`<li><b class="mono">${g[0]}</b> <b>${esc(g[1])}</b> <span class="note">score ${s.toFixed(2)}</span><br>${esc(g[2])}</li>`).join(''):'<li>No guideline fires: the task is aligned, staffed and unblocked.</li>';
  if(document.activeElement!==$('sbPeople'))$('sbPeople').value=sbPpl(t).join(', ');
  // unit limits: organization → department (module) → task → person
  const R=ev.map((q,k)=>{const tt=q.t,ps=sbPpl(tt),np=Math.max(1,ps.length),tg=+tt.target||0,dn=Math.min(+tt.done||0,tg||+tt.done||0),Hp=wvCalc(tt,tg).H,He=wvCalc(tt,dn).H,proj=Math.min(tg*1.5,(+tt.done||0)+q.r.j*q.r.left);
    return{k,t:tt,ps,np,tg,dn,Hp,He,proj,c:tg?Math.min(1,dn/tg):0,pc:tg?Math.min(1.5,proj/tg):0,held:q.held,mod:K.mod[k],pace:calc(tt)}});
  const agg=rs=>{const m=rs.length||1;return{Hp:rs.reduce((a,r)=>a+r.Hp,0),He:rs.reduce((a,r)=>a+r.He,0),c:rs.reduce((a,r)=>a+r.c,0)/m,pc:rs.reduce((a,r)=>a+Math.min(1,r.pc),0)/m,short:rs.filter(r=>r.t.status!=='Done'&&r.proj<r.tg-1e-9).length}};
  const ph=c=>`${sbPips(sbPhase(c)+1,8)} ${SBPH[sbPhase(c)][0]}`,O=agg(R);
  let h=`<thead><tr><th>Unit</th><th>Standard hours earned / planned</th><th>Done</th><th>Projected by due date</th><th>Readiness, 8 steps</th><th>Status</th></tr></thead><tbody><tr class="l0"><td>Organization · ${R.length} tasks</td><td class="r">${nf(O.He,1)} / ${nf(O.Hp,1)} h</td><td class="r">${pct(O.c)}</td><td class="r">${pct(O.pc)}</td><td>${ph(O.c)}</td><td class="${O.short?'x':'y'}">${O.short?O.short+' short':'Within limits'}</td></tr>`;
  [...new Set(R.map(r=>r.mod))].sort((a,b)=>a-b).forEach(m=>{const rs=R.filter(r=>r.mod===m),D=agg(rs),team=[...new Set(rs.flatMap(r=>r.ps))];
    h+=`<tr class="l1"><td>Department M${m+1} · ${team.length?esc(team.join(', ')):'no one assigned'}</td><td class="r">${nf(D.He,1)} / ${nf(D.Hp,1)} h</td><td class="r">${pct(D.c)}</td><td class="r">${pct(D.pc)}</td><td>${ph(D.c)}</td><td class="${D.short?'x':'y'}">${D.short?D.short+' short':'Within limits'}</td></tr>`;
    rs.forEach(r=>{const ok=r.t.status==='Done'||r.proj>=r.tg-1e-9;h+=`<tr class="l2"><td>T${r.k+1} ${esc(r.t.name)}</td><td class="r">${nf(r.He,1)} / ${nf(r.Hp,1)} h</td><td class="r">${nf(r.dn)} / ${nf(r.tg)}</td><td class="r">${nf(r.proj,1)}</td><td>${ph(r.c)}</td><td class="${ok?'y':'x'}">${r.t.status==='Done'?'Done':ok?'On course':'Short by '+nf(r.tg-r.proj,1)}</td></tr>`;
      r.ps.forEach(p=>{h+=`<tr class="l3"><td>${esc(p)} · 1/${r.np} share</td><td class="r">${nf(r.He/r.np,1)} / ${nf(r.Hp/r.np,1)} h</td><td class="r">${nf(r.dn/r.np,1)}</td><td class="r">${nf(r.proj/r.np,1)}</td><td></td><td></td></tr>`})})});
  $('sbUt').innerHTML=h+'</tbody>';
  const har={};CB.people.forEach(p=>har[p.name.toLowerCase()]=p.har);const P={};R.forEach(r=>r.ps.forEach(p=>{const kk=p.toLowerCase();(P[kk]=P[kk]||{name:p,rs:[]}).rs.push(r)}));
  const PP=Object.values(P).map(p=>{const craft=p.rs.reduce((a,r)=>{const el=r.pace.prog!=null?r.pace:null,s=parse(r.t.start),d=parse(r.t.due),elf=s&&d&&d>s?Math.max(.05,Math.min(1,(TODAY-s)/(d-s))):1;return a+(r.held/3+Math.min(1,r.c/elf))/2},0)/p.rs.length,
      sk=new Set(p.rs.map(r=>tplOf(r.t)||String(prof(r.t).isco))),comp=.4*craft+.2*Math.min(1,sk.size/4)+.2*Math.min(1,p.rs.length/4)+.2*(har[p.name.toLowerCase()]??1),step=Math.max(1,Math.min(8,Math.ceil(comp*8)));
    return{...p,craft,step,hs:p.rs.reduce((a,r)=>a+r.He/r.np,0),mods:[...new Set(p.rs.map(r=>'M'+(r.mod+1)))]}}).sort((a,b)=>b.step-a.step||b.craft-a.craft);
  $('sbPr').innerHTML=PP.length?'<thead><tr><th>Person or role</th><th>Departments</th><th>Standard hours earned</th><th>Craftsmanship</th><th>Rank, 8 steps</th></tr></thead><tbody>'+PP.map(p=>`<tr><td><b>${esc(p.name)}</b><br><span class="note">${p.rs.map(r=>'T'+(r.k+1)).join(', ')}</span></td><td>${p.mods.join(', ')}</td><td class="r">${nf(p.hs,1)} h</td><td class="r">${pct(p.craft)}</td><td>${sbPips(p.step,8)} ${p.step} · ${SBRK[p.step-1]}</td></tr>`).join('')+'</tbody>':'<tr><td>No people yet. Add names to a task above.</td></tr>'}
document.querySelector('#sbModes').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const C=sbCfg();
  if(b.id==='sbTurn'){if(C.mode==='prod')C.mode='cap';else if(C.mode==='cap')C.mode='prod';else C.custom=[C.custom[2],C.custom[3],C.custom[0],C.custom[1]]}else C.mode=b.dataset.sbm;save();renderSB()});
$('sbCus').addEventListener('change',e=>{const s=e.target.closest('select');if(!s)return;const C=sbCfg(),x=+s.dataset.sbx,v=s.value,y=C.custom.indexOf(v);C.custom[y]=C.custom[x];C.custom[x]=v;save();renderSB()});
$('sbTh').addEventListener('input',e=>{sbCfg().th=+e.target.value;save();renderSB()});
$('sbRank').addEventListener('click',e=>{const r=e.target.closest('[data-sel]');if(r){st.sel=+r.dataset.sel;render()}});
$('sbPeople').addEventListener('change',e=>{const t=sel();if(!t)return;t.people=e.target.value.split(',').map(s=>s.trim()).filter(Boolean).join(', ');logL(t,`People set to ${t.people||'the owner only'}`);render()});
