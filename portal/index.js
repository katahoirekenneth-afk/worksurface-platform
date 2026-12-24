/* Search only public catalog metadata; stable page identity, optional relevance ranking. */
(function(){
 'use strict';
 const input=document.querySelector('#module-search'),filter=document.querySelector('#module-group'),intent=document.querySelector('#module-intent');
 if(!input||!filter||!intent||!window.WorksurfaceCatalog)return;
 const list=document.querySelector('#index-pages'),cards=[...list.querySelectorAll('[data-module]')],entries=cards.map(card=>JSON.parse(card.dataset.catalog));
 const reset=document.querySelector('#clear-search'),message=document.querySelector('#search-status'),empty=document.querySelector('#no-results'),byId=new Map(cards.map(c=>[c.dataset.module,c]));
 function update(){
  const query=input.value.trim(),group=filter.value,purpose=intent.value,ranked=WorksurfaceCatalog.rank(entries,{query,intent:purpose,group}),isRanked=!!(query||purpose),visible=new Set(ranked.map(x=>x.entry.id));
  for(const card of cards){card.hidden=!visible.has(card.dataset.module);card.querySelector('[data-relevance]').hidden=true}
  for(const {entry,rank} of ranked){const card=byId.get(entry.id);list.append(card);const r=card.querySelector('[data-relevance]');r.hidden=!isRanked;r.textContent='Rank '+rank}
  message.textContent=ranked.length+' of '+cards.length+' pages · '+(isRanked?'relevance order':'permanent page order');empty.hidden=ranked.length!==0;reset.hidden=!query&&!group&&!purpose;
 }
 input.addEventListener('input',update);filter.addEventListener('change',update);intent.addEventListener('change',update);
 reset.addEventListener('click',()=>{input.value='';filter.value='';intent.value='';update();input.focus()});update();
})();
