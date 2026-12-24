/* REI-WS-DNS page identity contract. This is separate from search ranking. */
'use strict';
const assert=require('node:assert/strict');
const identity=p=>({id:p.id,number:p.number,route:p.route});
function validate(catalog,register,previous=null){
  assert.equal(register.standard,'REI-WS-DNS','Unrecognized page standard');
  assert.ok(Array.isArray(register.pages)&&register.pages.length>=20,'Missing adopted page assignments');
  const pages=register.pages;
  assert.equal(catalog.length,pages.length,'Register every page before publishing');
  for(const key of ['id','number','route'])assert.equal(new Set(pages.map(p=>p[key])).size,pages.length,'Duplicate page '+key);
  pages.forEach((p,i)=>{
    assert.match(p.id,/^[a-z][a-z-]*$/);
    assert.equal(p.number,String(i+1).padStart(2,'0'),'Page numbers must be contiguous and append-only');
    assert.match(p.route,/^(?:[a-z0-9-]+\/)*index\.html$/,'Invalid canonical route');
    assert.deepEqual(identity(catalog[i]),identity(p),'Catalog differs from registered page identity');
  });
  if(previous){
    assert.equal(previous.standard,register.standard,'Standard identity cannot be replaced');
    assert.ok(pages.length>=previous.pages.length,'Registered pages may not be removed');
    previous.pages.forEach((p,i)=>assert.deepEqual(identity(pages[i]),identity(p),'Established page identity changed: '+p.number));
  }
  return true;
}
module.exports={validate,identity};
