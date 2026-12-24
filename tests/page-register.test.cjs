'use strict';
const test=require('node:test'),a=require('node:assert/strict'),catalog=require('../portal/catalog.json'),register=require('../portal/page-register.json'),{validate}=require('../portal/page-register.cjs');
// Initial owner-approved standard; protects initial adoption even without a prior register.
const initial=[
 ['home','welcome/index.html'],['index','guide/index.html'],['intro','guide/intro/index.html'],['mission','guide/mission/index.html'],['organization','guide/organization/index.html'],['standards','guide/standards/index.html'],['projects','guide/projects/index.html'],['people','guide/people/index.html'],['cycles','guide/cycles/index.html'],['operations','guide/operations/index.html'],['library','guide/library/index.html'],['integration','integration/index.html'],['measurement','guide/measurement/index.html'],['dynamics','guide/dynamics/index.html'],['value','guide/value/index.html'],['assistant','guide/assistant/index.html'],['research','guide/research/index.html'],['pilot','guide/pilot/index.html'],['help','guide/help/index.html'],['app','index.html']
].map(([id,route],i)=>({id,route,number:String(i+1).padStart(2,'0')}));
test('owner-adopted 01–20 page assignments are unchanged',()=>{a.ok(validate(catalog,register));a.deepEqual(register.pages.slice(0,20),initial)});
test('page identity guard rejects renumber, reuse, removal, route swap and unregistered additions',()=>{
 for(const mutate of [
  c=>{c[0].number='02'},c=>{c[0].id=c[1].id},c=>{c.pop()},c=>{c[0].route='other/index.html'},c=>{c.push({id:'new-page',number:'21',route:'guide/new-page/index.html'})}
 ]){const c=structuredClone(catalog);mutate(c);a.throws(()=>validate(c,register,register))}
 const c=structuredClone(catalog),r=structuredClone(register);c[0].route=r.pages[0].route='other/index.html';a.throws(()=>validate(c,r,register),/Established page identity changed/);
});
test('append-only registration preserves original assignment and permits content changes',()=>{
 const c=structuredClone(catalog),r=structuredClone(register);c[0].title='Updated wording';const newPage={id:'new-page',number:String(c.length+1).padStart(2,'0'),route:'guide/new-page/index.html'};c.push(newPage);r.pages.push(newPage);a.ok(validate(c,r,register));a.equal(require('../portal/catalog-core.js').rank([{...newPage,number:'100',title:'Future',intents:[]}],{query:'page 100'})[0].entry.number,'100');
});
