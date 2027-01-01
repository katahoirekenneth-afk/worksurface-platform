/* Public/static Worksurface presentation adapter. Existing actions remain in index.html. */
(function(){
 'use strict';
 const groups=[
 ['tasks','Tasks',['tasks','board','editor']],
 ['process','Process',['orbit','ladder','dynamics']],
 ['network','Network',['switch','sphere']],
 ['measure','Measure',['measure','field','calendar']],
 ['value','Value',['value','plan','economy']],
 ['library','Library',['library']],
 ['guide','Guide',['guide']],
 ['setup','Setup',['start','std']]
 ];
 const views={tasks:'Grid',board:'Board',editor:'Editor',orbit:'β Orbit',ladder:'Ladder',dynamics:'Dynamics',switch:'Switchboard',sphere:'Timer & sphere',measure:'Work value',field:'11 dimensions',calendar:'Calendar',value:'Ledger',plan:'Planner',economy:'Economy',library:'Library',guide:'Guide',start:'Organization',std:'Standards'};
 let bridge=null,all=false,scope={},lastTab=null,lastFocus=null;
 const el=id=>document.getElementById(id),find=t=>groups.find(g=>g[2].includes(t));
 function setup(adapter){
   bridge=adapter;const nav=document.querySelector('.tabs'),header=nav.closest('header');
   // Name each view exactly as its tab button does, so the hub and the tabs never disagree.
   for(const v in views){const b=nav.querySelector('[data-tab="'+v+'"]');if(b&&b.textContent.trim())views[v]=b.textContent.trim()}
   const hub=document.createElement('section');hub.id='guxHub';hub.className='gux-hub card';hub.setAttribute('aria-label','Functional modules');
   hub.innerHTML='<div class="gux-hub-head"><div><h2>Workspaces</h2><p class="note">Functional modules · separate from the eight operational phases</p></div><button id="guxToggle" aria-expanded="true" aria-controls="guxModules">Collapse hub</button></div><div id="guxModules" class="gux-modules"><div class="gux-orbit"><div class="gux-circle"></div><div class="gux-h" aria-label="Current orthocenter H"><b>H</b><span id="guxFocus">No task</span><small id="guxStep"></small></div>'+groups.map((g,i)=>'<button class="gux-petal petal-'+i+'" data-gux-group="'+g[0]+'">'+g[1]+'</button>').join('')+'</div><div class="gux-list">'+groups.map(g=>'<button data-gux-group="'+g[0]+'"><b>'+g[1]+'</b><small>'+g[2].map(v=>views[v]).join(' · ')+'</small></button>').join('')+'</div></div>';
   header.insertBefore(hub,nav);
   const label=document.createElement('div');label.className='gux-mode';label.innerHTML='<div><strong id="guxMode"></strong><small id="guxContext"></small></div><button id="guxAll" aria-pressed="false">All views</button>';header.insertBefore(label,nav);
   const bar=document.createElement('footer');bar.className='gux-decision';bar.innerHTML='<div><strong>Next valid action</strong><small id="guxActionText"></small></div><button id="guxReview" class="pri">Review action</button><button id="guxReturn">Hub</button>';document.body.append(bar);
   const showHub=show=>{el('guxModules').hidden=!show;el('guxToggle').setAttribute('aria-expanded',String(show));el('guxToggle').textContent=show?'Collapse hub':'Expand hub'};
   el('guxToggle').addEventListener('click',()=>showHub(el('guxModules').hidden));
   hub.addEventListener('click',e=>{const b=e.target.closest('[data-gux-group]');if(!b)return;const g=groups.find(x=>x[0]===b.dataset.guxGroup);all=false;showHub(false);const current=bridge.context().tab;bridge.navigate(g[2].includes(current)?current:g[2][0]);el('guxMode').scrollIntoView({block:'start',behavior:'auto'})});
   el('guxAll').addEventListener('click',()=>{all=!all;update()});
   el('guxReturn').addEventListener('click',()=>{showHub(true);hub.scrollIntoView({block:'start',behavior:'auto'});el('guxToggle').focus({preventScroll:true})});
   el('guxReview').addEventListener('click',()=>{el('nextBar').scrollIntoView({block:'start',behavior:'auto'});el('doNext')?.focus({preventScroll:true})});
   // Mode changes keep the original nav/handlers and collapse the large hub on phones.
   nav.addEventListener('click',e=>{if(e.target.closest('[data-tab]')&&innerWidth<=700)showHub(false)},true);
   // On phones the open hub is about two screens tall: start collapsed so the work is in reach.
   if(innerWidth<=700)showHub(false);
   update();
 }
 function update(){
   if(!bridge)return;const c=bridge.context(),group=find(c.tab)||groups[0],t=c.task;
   document.querySelectorAll('[data-tab]').forEach(b=>b.hidden=!all&&!group[2].includes(b.dataset.tab));
   document.querySelectorAll('[data-gux-group]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.guxGroup===group[0])));
   el('guxAll').setAttribute('aria-pressed',String(all));el('guxAll').textContent=all?'Module views':'All views';
   el('guxMode').textContent=group[1]+' / '+(views[c.tab]||c.tab);el('guxContext').textContent=t?t.name+' · step '+c.step+' / 105':'No task selected';
   el('guxFocus').textContent=t?.name||'No task';el('guxStep').textContent=t?'Step '+c.step+' / 105':'Alpha start';el('guxActionText').textContent=c.next||'Create or select a task';el('guxReview').disabled=!t;
   if(c.tab==='field'){
     if(lastTab!=='field'||lastFocus!==t?.id){scope.scope='task';scope.id=String(t?.id??'')}
     WorksurfaceField.render(el('legacyWorkField'),bridge.fields(),scope,{focusId:t?.id,showSource:true,departmentNote:'Legacy organization setup uses a combined team/department grouping. Separate departments are supported in the enterprise server.'});
   }
   lastTab=c.tab;lastFocus=t?.id;
 }
 window.WorksurfaceGux={setup,update};
})();
