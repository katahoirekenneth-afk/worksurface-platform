// ---------- Measure additions: template, work-study, ILO benchmark, capacity ----------
function renderStdCalc(){const t=sel();if(!t)return;const p=prof(t),R=wvCalc(t,+t.target||0),L=procLevel(p),C=calcCfg(),cur=C.cur||'UGX',g=ISCO.find(x=>x[0]===String(p.isco))||ISCO[3],maj=String(p.isco).replace(/^0\d$/,'0');
  fillSel($('mcTpl'),[['','No template']].concat(Object.entries(TPLS).map(([k,v])=>[k,`${v.n} · ISCO-08 ${v.isco8.split(' ')[0]}`])),tplOf(t)||'');
  const set=(id,v)=>{if(document.activeElement!==$(id))$(id).value=v};set('mcRate',p.rating??100);set('mcAllow',p.allow??9);set('mcTT',p.ttype||'RC');set('mcNov',p.novelty||'routine');
  const gs=tplOf(t)?null:tplGuess(t.name);$('mcSug').innerHTML=gs?`Suggested from the task name: <b>${esc(TPLS[gs].n)}</b> (ISCO-08 ${esc(TPLS[gs].isco8)}). <button data-tplapply="${gs}">Apply</button>`:tplOf(t)?`Template: ${esc(TPLS[t.tpl].n)} · ISCO-08 ${esc(TPLS[t.tpl].isco8)} · unit: ${esc(TPLS[t.tpl].unit)}`:'No template matches this task name. Pick one, or keep your own inputs.';
  const myRate=(+C.rates[R.sl]||0)*R.c*R.loc,ih=iloHour(maj),wk=iloWeek(maj),left=Math.max(0,R.H-wvCalc(t,Math.min(+t.done||0,+t.target||0)).H),due=parse(t.due),wkDue=due?Math.max(0,(due-TODAY)/(7*864e5)):null,need=wk?left/wk:null;
  const vph=R.H?(+t.value||0)/R.H:0,ppp=+C.ppp||0,prodR=ppp?(vph/ppp)/ILO.prod.perHour:null;
  $('mcIlo').innerHTML=[[`Level ${L.level}`,`${L.label} · ${TT[L.ttype]} · expects a ${L.model==='sech'?'learning (sech-bell)':'steady (flat Poisson)'} pattern`],
    [ih?fmtC(ih,cur):'—',`ILOSTAT mean for ISCO major group ${maj}, at 2026 prices. Your rate: ${fmtC(myRate,cur)} (${ih?(myRate/ih).toFixed(2)+'×':'—'})`],
    [`${wk} h/week`,`ILOSTAT average hours worked, major group ${maj}`],
    [need==null?'—':`${nf(need,1)} weeks`,`One person to finish the ${nf(left,1)} standard hours left${wkDue!=null?`. Due in ${nf(wkDue,1)} weeks: ${need>wkDue&&wkDue>0?Math.ceil(need/wkDue)+' people needed':wkDue===0&&left>0?'already due':'on time with one person'}`:''}`],
    [prodR==null?'—':prodR.toFixed(2)+'×',`Value per standard hour against Uganda's output per hour worked (Int$ ${ILO.prod.perHour}, ILO 2026 estimate)`]]
    .map(([b,s])=>`<div><b>${esc(b)}</b><span>${s}</span></div>`).join('')}
$('mcTpl').addEventListener('change',e=>{const t=sel();if(!t)return;if(e.target.value)applyTpl(t,e.target.value);else{delete t.tpl;render()}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-tplapply]');if(b){const t=sel();if(t)applyTpl(t,b.dataset.tplapply)}});
$('mcRate').addEventListener('change',e=>{const t=sel();if(t)wvPatch(t,'rating',Math.max(50,Math.min(150,+e.target.value||100)))});
$('mcAllow').addEventListener('change',e=>{const t=sel();if(t)wvPatch(t,'allow',Math.max(0,Math.min(60,+e.target.value||0)))});
$('mcTT').addEventListener('change',e=>{const t=sel();if(t)wvPatch(t,'ttype',e.target.value)});$('mcNov').addEventListener('change',e=>{const t=sel();if(t)wvPatch(t,'novelty',e.target.value)});

// ---------- Regression card ----------
let RGcache={};
function rgFor(t){const S=seriesOf(t),key=t.id+':'+J(S.o)+':'+J(prof(t));if(RGcache[t.id]&&RGcache[t.id].key===key)return RGcache[t.id];const r={key,S,R:S.o.length>=8&&S.o.some(x=>x>0)?regress(S.o):null};RGcache[t.id]=r;return r}
function renderRegress(){const t=sel();if(!t)return;const{S,R}=rgFor(t),L=procLevel(prof(t));$('rgH').textContent='Progress regression · '+t.name;
  if(document.activeElement!==$('rgObs'))$('rgObs').value=Array.isArray(t.obs)?t.obs.join(', '):'';
  $('rgSrc').textContent=S.o.length?`Series: ${S.src}, ${S.o.length} periods, ${S.o.reduce((a,b)=>a+b,0)} units.`:'No series yet. Progress logged on separate days builds one here, or paste counts from count sheets or sensor logs.';
  if(!R){$('rgRo').innerHTML='';$('rgOut').textContent=S.o.length?'At least 8 periods with some output are needed to fit the models.':'';drawRg(S.o,null);renderRgOrg();return}
  const agree=(R.verdict==='new')===(L.model==='sech');
  $('rgOut').innerHTML=`<b>${R.verdict==='new'?'Behaves like a new task: output follows a learning or adoption curve.':'Consistent with routine work: output runs at a steady rate.'}</b> ${agree?`That matches its process level (${esc(L.label)}).`:`Its process level (${esc(L.label)}) expected the other pattern: review the template, novelty and learning rate.`} Next period's target: ${nf(R.next,1)} units, 95% range ${R.band[0]}–${R.band[1]}.`;
  $('rgRo').innerHTML=[[R.p<0.0001?'< 0.0001':R.p.toFixed(4),`p for routine (LR = ${R.LR.toFixed(2)}, χ² with 2 df)`],[`${(R.dev/R.df).toFixed(2)}`,`Deviance ÷ df (≈1 is a good fit; above ${L.dLim} use a wider model)`],[`${R.nFlag} of ${S.o.length}`,`Periods flagged (about ${Math.round(0.05*S.o.length)} expected by chance)`],
    [R.F.l.toFixed(2),'Flat rate λ per period'],[R.best.model==='sech'?`period ${(R.S.peak+1).toFixed(1)}`:'—','Peak of the learning curve'],[`${R.aicF.toFixed(1)} · ${R.aicS.toFixed(1)}`,'AIC flat · sech (lower is better)']]
    .map(([b,s])=>`<div><b>${esc(b)}</b><span>${s}</span></div>`).join('');
  // regression → suggested input: implied hours per unit from observed rate
  const p=prof(t),wk=iloWeek(String(p.isco).replace(/^0\d$/,'0')),hpd=wk/6,imp=R.F.l>0?hpd/R.F.l:null;
  $('rgSug').innerHTML=imp&&!t.obsSample?`If one person works ${nf(hpd,1)} h a day on this (ILOSTAT weekly hours ÷ 6), your counts imply about <b>${nf(imp,3)} h per unit</b>; the calculator now assumes ${nf(+p.t1,3)} h for the first unit. <button id="rgUse">Use ${nf(imp,3)} h</button>`:t.obsSample?'This is a sample series. Paste real counts to get suggested inputs from your own data.':'';
  drawRg(S.o,R);renderRgOrg()}
function drawRg(o,R){const s=$('rgChart'),W=s.clientWidth,H=s.clientHeight;if(!W){return}if(!o.length){s.innerHTML='';return}const L=30,B=H-22,T=8,N=o.length,mx=Math.max(1,...o,...(R?R.best.mu.map((l,i)=>pq(l,0.975)):[])),bw=(W-L-8)/N,y=v=>B-v/mx*(B-T),x=i=>L+i*bw+bw/2;
  let h=`<line x1="${L}" y1="${B}" x2="${W-8}" y2="${B}" stroke="var(--line)"/><text x="${L-6}" y="${T+8}" text-anchor="end" font-size="12" fill="var(--mute)">${mx}</text><text x="${L-6}" y="${B}" text-anchor="end" font-size="12" fill="var(--mute)">0</text>`;
  if(R){const lo=R.best.mu.map((l,i)=>`${x(i)},${y(pq(l,0.025))}`),hi=R.best.mu.map((l,i)=>`${x(i)},${y(pq(l,0.975))}`).reverse();h+=`<polygon points="${lo.concat(hi).join(' ')}" fill="var(--acc)" opacity=".12"/>`}
  o.forEach((k,i)=>{const f=R?R.flags[i]:'ok';h+=`<rect x="${L+i*bw+bw*.15}" y="${y(k)}" width="${Math.max(1,bw*.7)}" height="${B-y(k)}" fill="${f==='ok'?'var(--mute)':'var(--bad)'}" opacity=".7"/>`});
  if(R){h+=`<polyline points="${R.F.mu.map((l,i)=>`${x(i)},${y(l)}`).join(' ')}" fill="none" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="5 4"/><polyline points="${R.S.mu.map((l,i)=>`${x(i)},${y(l)}`).join(' ')}" fill="none" stroke="var(--acc)" stroke-width="2.5"/>`}
  [0,N-1].forEach(i=>h+=`<text x="${x(i)}" y="${H-6}" text-anchor="middle" font-size="12" fill="var(--mute)">${i+1}</text>`);s.innerHTML=h}
function renderRgOrg(){const rows=st.tasks.map(t=>({t,...rgFor(t)}));
  $('rgOrg').innerHTML='<thead><tr><th>Task</th><th>Series</th><th>Process level expects</th><th>Data says</th><th>Deviance ÷ df</th><th>Flagged</th><th>Next period, 95% range</th></tr></thead><tbody>'+rows.map(({t,S,R})=>{const L=procLevel(prof(t));
    return`<tr data-sel="${t.id}" style="cursor:pointer"${t.id===st.sel?' class="sel"':''}><td>${esc(t.name)}</td><td>${S.o.length?S.o.length+' periods'+(t.obsSample?' · sample':''):'—'}</td><td>${L.model==='sech'?'learning curve':'steady rate'}</td><td>${R?(R.verdict==='new'?'learning curve':'steady rate')+((R.verdict==='new')===(L.model==='sech')?' ✓':' · review'):'not enough data'}</td><td class="r">${R?(R.dev/R.df).toFixed(2):'—'}</td><td class="r">${R?R.nFlag:'—'}</td><td class="r">${R?`${nf(R.next,1)} (${R.band[0]}–${R.band[1]})`:'—'}</td></tr>`}).join('')+'</tbody>'}
$('rgSave').addEventListener('click',()=>{const t=sel();if(!t)return;const v=$('rgObs').value.split(/[\s,;]+/).filter(Boolean).map(Number).filter(x=>isFinite(x)&&x>=0);t.obs=v;t.obsSample=false;logL(t,`Observed counts saved: ${v.length} periods`);render()});
$('rgSample').addEventListener('click',()=>{const t=sel();if(!t)return;t.obs=sampleSeries(t);t.obsSample=true;$('rgObs').value='';render();toast('Sample series loaded. It is simulated, not real data: replace it with your counts.')});
$('rgClear').addEventListener('click',()=>{const t=sel();if(!t)return;delete t.obs;delete t.obsSample;$('rgObs').value='';render()});
$('rgOrg').addEventListener('click',e=>{const r=e.target.closest('[data-sel]');if(r){st.sel=+r.dataset.sel;render()}});
document.addEventListener('click',e=>{if(e.target.id==='rgUse'){const t=sel();const{R}=rgFor(t);if(!t||!R)return;const p=prof(t),hpd=iloWeek(String(p.isco).replace(/^0\d$/,'0'))/6;wvPatch(t,'t1',+(hpd/R.F.l).toFixed(4))}});
new ResizeObserver(()=>{if(st.tab==='measure'){const t=sel();if(t){const r=rgFor(t);drawRg(r.S.o,r.R)}}}).observe($('rgChart'));

// ---------- Standards tab ----------
function renderStd(){const cur=calcCfg().cur||'UGX',src=df=>`<a href="${ILO.api}${df}/UGA" target="_blank" rel="noopener">${df}</a>`;
  $('sdEar').innerHTML='<thead><tr><th>ISCO-08 major group</th><th>Hourly, 2021</th><th>At 2026 prices</th><th>Weekly hours, 2021</th></tr></thead><tbody>'+ISCO.filter(g=>!/^0[23]/.test(g[0])).map(g=>{const k=g[0].replace(/^0\d$/,'0');return`<tr><td>${esc(g[0]==='01'?'0 Armed forces occupations':g[1])}</td><td class="r">${fmtC(ILO.ear.by[k],cur)}</td><td class="r">${fmtC(ILO.ear.by[k]*UPR,cur)}</td><td class="r">${ILO.how.by[k]}</td></tr>`}).join('')+`<tr><td><b>All occupations</b></td><td class="r">${fmtC(ILO.ear.by.total,cur)}</td><td class="r">${fmtC(ILO.ear.by.total*UPR,cur)}</td><td class="r">${ILO.how.by.total}</td></tr></tbody>`;
  $('sdSrc').innerHTML=`Earnings: ${esc(ILO.ear.label)}; hours: ${esc(ILO.how.label)}. Both from the ${esc(ILO.ear.src)} (${src(ILO.ear.df)}, ${src(ILO.how.df)}). Brought to 2026 prices with the national CPI (${src(ILO.cpi.df)}: ${Object.entries(ILO.cpi.by).map(([y,v])=>y+' '+v+'%').join(', ')}; ${esc(ILO.cpi.note)}), a factor of ${UPR.toFixed(3)}. That reflects prices, not wage growth. These are national means for employees across all sectors, formal and informal; formal Kampala rates are usually higher. Output per hour worked: Int$ ${ILO.prod.perHour}, per worker Int$ ${nf(ILO.prod.perWorker,0)} (${src(ILO.prod.df)}, ${esc(ILO.prod.label)}). Retrieved ${fd(ILO.retrieved)}.`;
  $('sdPre').innerHTML=[1,2,3,4].map(l=>`<div><b>${fmtC(PRESET_ILO[l],cur)}</b><span>Skill level ${l}${l===3?' (from major group 3)':l===4?' (from major group 2)':''} · now ${fmtC(calcCfg().rates[l],cur)}</span></div>`).join('');$('sdApply').disabled=!canMint();
  $('sdTpl').innerHTML='<thead><tr><th>Template</th><th>ISCO-08 unit group</th><th>Task content</th><th>Unit · first-unit hours · learning</th><th>Evidence</th><th>Prerequisites</th><th></th></tr></thead><tbody>'+Object.entries(TPLS).map(([k,v])=>`<tr><td>${esc(v.n)}</td><td>${esc(v.isco8)}</td><td>${esc(v.wv.ttype)} · ${v.wv.novelty}</td><td>${esc(v.unit)} · ${v.wv.t1} h · ${v.wv.lr}%</td><td>${esc(CLS[v.ev])}</td><td class="note">${esc(v.chk.join('; '))}</td><td><button data-tplapply="${k}">Apply to selected</button></td></tr>`).join('')+'</tbody>';
  renderLedger2()}
$('sdApply').addEventListener('click',()=>{if(!canMint())return;const c={...JSON.parse(J(calcCfg())),rates:{...PRESET_ILO},publishedAt:new Date().toISOString(),by:ME||'',preset:'ILOSTAT Uganda 2021, CPI to 2026'};if(dbState==='live')liveSet('config/calc',c);else st.calc=c;CD=null;
  toast('Organization rates set to ILOSTAT national means at 2026 prices. Align UGX per WVU in Work value with the new skill level 1 rate.');render()});
// Möbius csch/sech ledger closures and validation (REI guide sections 2 and 8)
function mobLedger(z0,b,N){let sx=0,se=0;for(let n=0;n<N;n++){const a=z0+n*b,c=a+b;sx+=Math.sinh(b)/(Math.sinh(a)*Math.sinh(c));se+=Math.sinh(b)/(Math.cosh(a)*Math.cosh(c))}const zN=z0+N*b,coth=x=>1/Math.tanh(x);
  return{sx,se,cp:coth(z0)-coth(zN),co:Math.tanh(zN)-Math.tanh(z0),R:(Math.tanh(zN)-Math.tanh(z0))/(coth(z0)-coth(zN)),c:Math.exp(-2*b)}}
function cycleChk(t0,t,N){let s=0;for(let n=0;n<N;n++){const a=t0+n*t,b=a+t;s+=Math.sin(t)/(Math.sin(a)*Math.sin(b))}const tr=N*t/Math.PI;return{s,closes:Math.abs(tr-Math.round(tr))<1e-9,sign:Math.round(tr)%2===0?1:-1}}
function renderLedger2(){const z0=+$('lgZ').value||0.5,b=+$('lgB').value||0.05,N=Math.max(1,Math.round(+$('lgN').value||105)),K=+$('lgK').value||100,M=mobLedger(z0,b,N),t=sel();
  $('lgRo').innerHTML=[[M.cp.toFixed(6),'Σ ξ process = coth z₀ − coth z_N'],[M.co.toFixed(6),'Σ η outcome = tanh z_N − tanh z₀'],[M.R.toFixed(4),'Conversion R'],[M.c.toFixed(4),'Contraction per step e^(−2β)'],[`${(K*M.cp).toFixed(1)} ± ${(1.96*Math.sqrt(K*M.cp)).toFixed(1)}`,'Expected process events (95%)'],[`${(K*M.co).toFixed(1)} ± ${(1.96*Math.sqrt(K*M.co)).toFixed(1)}`,'Expected outcome events (95%)'],
    [t?nf((+t.target||0)/M.co,1):'—',`K needed for ${t?esc(t.name)+"'s":'the'} target of ${t?nf(+t.target||0):'—'} outcomes`]].map(([v,s])=>`<div><b>${v}</b><span>${s}</span></div>`).join('');
  const V=mobLedger(0.5,0.05,105),c1=cycleChk(Math.PI/210,Math.PI/105,105),c2=cycleChk(Math.PI/210,Math.PI/105,210),coth=x=>1/Math.tanh(x),ms=(c,bb)=>(c*Math.cosh(bb)+Math.sinh(bb))/(c*Math.sinh(bb)+Math.cosh(bb)),tb=(l,a)=>Math.exp(-l+a*(1+Math.log(l/a)));
  const chk=[['Σ ξ = 1.163933153346',Math.abs(V.sx-1.163933153346)<1e-9&&Math.abs(V.sx-V.cp)<1e-12],['Σ η = 0.537862582758',Math.abs(V.se-0.537862582758)<1e-9&&Math.abs(V.se-V.co)<1e-12],['R = 0.462108',Math.abs(V.R-0.462108)<1e-6],['e^(−2β) = 0.904837',Math.abs(V.c-0.904837)<1e-6],
    ['Möbius step coth 0.5 → coth 0.55 = 1.997921',Math.abs(ms(coth(0.5),0.05)-coth(0.55))<1e-12],['Cycle θ = π/105 closes at 105 with sign −1',c1.closes&&c1.sign===-1&&Math.abs(c1.s)<1e-9],['Cycle closes at 210 with sign +1',c2.closes&&c2.sign===1&&Math.abs(c2.s)<1e-9],['Chernoff bound P(N ≥ 80; 53.8) ≈ 0.0039',Math.abs(tb(53.8,80)-0.0039)<5e-5]];
  $('lgChk').innerHTML=chk.map(([l,ok])=>`<li><span class="${ok?'y':'x'}">${ok?'✓':'✗'}</span> ${l}</li>`).join('')}
['lgZ','lgB','lgN','lgK'].forEach(id=>$(id).addEventListener('input',renderLedger2));
