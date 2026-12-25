// Additive Worksurface boundary; the source-supplied engine and weights remain unchanged.
// Unknown external dependencies are not silently treated as accepted.
export function validateBoard(tasks){
 const errors=[];if(!Array.isArray(tasks)||tasks.length<1||tasks.length>10)return ['Plan between 1 and 10 tasks at a time.'];
 const by=new Map();for(const t of tasks){if(!t||typeof t.id!=='string'||!t.id.trim()||by.has(t.id)){errors.push('Every task needs a unique nonblank ID.');continue}by.set(t.id,t)}
 for(const t of by.values()){
  const deps=[].concat(t.after??[]);if(new Set(deps).size!==deps.length)errors.push(t.id+': duplicate dependency.');
  for(const d of deps){if(typeof d!=='string'||!by.has(d))errors.push(t.id+': unresolved prerequisite '+String(d)+'. Include it with verified acceptance before planning.');
   else if(((t.step??0)>0||(t.remaining??0)>0)&&(by.get(d).step??0)!==4)errors.push(t.id+': progressed before prerequisite acceptance.')}
  if(!Array.isArray(t.gates)||t.gates.length!==4||t.gates.some(g=>!g||typeof g.dept!=='string'||!g.dept.trim()))errors.push(t.id+': four valid department gates required.');
 }
 return errors;
}
export function guardedEngine(engine){
 return {...engine,
  plan(tasks,opt){const errors=validateBoard(tasks);return errors.length?{errors}:engine.plan(tasks,opt)},
  whatIf(tasks,id,opt){const errors=validateBoard(tasks);return errors.length?{errors,allowed:false}:engine.whatIf(tasks,id,opt)},
  guideText(tasks,opt){const errors=validateBoard(tasks);if(errors.length)return errors;return engine.guideText(tasks,opt).map(s=>s.replace('This order is proven best for these times.','The engine reports a best-order proof for these model assumptions; independent verification is separate.').replace('No order can do more than','The engine’s reported bound allows no more than'))}
 };
}
