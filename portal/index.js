/* Search only public, pre-rendered module descriptions; never touches work records. */
(function(){
  'use strict';
  const input=document.querySelector('#module-search'), filter=document.querySelector('#module-group');
  if(!input||!filter)return;
  const cards=[...document.querySelectorAll('[data-module]')], groups=[...document.querySelectorAll('[data-index-group]')];
  const reset=document.querySelector('#clear-search'), message=document.querySelector('#search-status'), empty=document.querySelector('#no-results');
  function update(){
    const query=input.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean), group=filter.value;
    let count=0;
    cards.forEach(card=>{
      const text=card.dataset.search.toLocaleLowerCase();
      const visible=(!group||card.dataset.group===group)&&query.every(word=>text.includes(word));
      card.hidden=!visible;if(visible)count++;
    });
    groups.forEach(section=>section.hidden=![...section.querySelectorAll('[data-module]')].some(card=>!card.hidden));
    message.textContent=count+' of '+cards.length+' modules';empty.hidden=count!==0;reset.hidden=!query.length&&!group;
  }
  input.addEventListener('input',update);filter.addEventListener('change',update);
  reset.addEventListener('click',()=>{input.value='';filter.value='';update();input.focus()});update();
})();
