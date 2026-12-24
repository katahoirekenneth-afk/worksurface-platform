/* A single, deterministic relevance calculation. Page numbers never change on search. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WorksurfaceCatalog=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const normalize=v=>String(v??'').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,' ').trim();
 const tokens=q=>normalize(q).split(' ').filter(Boolean);
 function score(entry,query,intent){
  const text=normalize([entry.title,entry.keywords,entry.summary,entry.inputs,entry.process,entry.outputs].join(' ')), title=normalize(entry.title), keys=normalize(entry.keywords), q=normalize(query), words=tokens(query);
  const number=/^(?:p(?:age)?\s*)?0*([1-9]\d?)$/i.exec(String(query).trim());
  if(number)return Number(entry.number)===Number(number[1])?1000:null;
  if(words.length&&!words.every(w=>text.includes(w)))return null;
  let n=0;if(words.length){if(title===q)n+=120;else if(title.includes(q))n+=35;for(const w of words)n+=(title.split(' ').includes(w)?24:title.includes(w)?10:0)+(keys.split(' ').includes(w)?14:keys.includes(w)?5:0)+1}
  if(intent&&entry.intents.includes(intent))n+=40;
  return n;
 }
 function rank(entries,{query='',intent='',group=''}={}){
   return entries.filter(e=>!group||e.group===group).map(e=>({entry:e,score:score(e,query,intent)})).filter(x=>x.score!==null&&(!intent||query.trim()||x.entry.intents.includes(intent))).sort((a,b)=>b.score-a.score||Number(a.entry.number)-Number(b.entry.number)).map((x,i)=>({...x,rank:i+1}));
 }
 return {rank,score,normalize};
});
