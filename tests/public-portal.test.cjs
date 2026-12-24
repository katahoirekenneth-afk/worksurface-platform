'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'), modules=JSON.parse(fs.readFileSync(path.join(root,'portal/modules.json'),'utf8'));
const catalog=JSON.parse(fs.readFileSync(path.join(root,'portal/catalog.json'),'utf8'));const pages=['welcome/index.html','guide/index.html',...modules.map(m=>'guide/'+m.id+'/index.html')];
test('public pages match single navigation manifest and are reproducibly generated',()=>{
  cp.execFileSync(process.execPath,[path.join(root,'scripts/build-portal.cjs'),'--check']);
  assert.equal(new Set(pages).size,modules.length+2);assert.ok(catalog.length>=20);assert.equal(new Set(catalog.map(p=>p.route)).size,catalog.length);
});
test('every local link and asset resolves, every guide is indexed and uses identical brand controls',()=>{
  for(const page of pages){
    const html=fs.readFileSync(path.join(root,page),'utf8');
    assert.match(html,/id="main"/);assert.match(html,/data-gux-theme/);
    assert.match(html,/Skip to content/);assert.match(html,/aria-label="Primary"/);
    for(const [,href] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
      if(href.startsWith('#'))continue;
      assert.ok(!/^[a-z]+:|^\//i.test(href),page+' URL must be project-relative: '+href);
      const target=href.split(/[?#]/)[0];assert.ok(fs.existsSync(path.resolve(root,path.dirname(page),target)),page+' missing '+href);
    }
  }
  const index=fs.readFileSync(path.join(root,'guide/index.html'),'utf8');
  for(const [i,p] of catalog.entries()){assert.equal(p.number,String(i+1).padStart(2,'0'));assert.ok(index.includes('data-module="'+p.id+'"'));assert.ok(fs.existsSync(path.join(root,p.route)));}
  for(const m of modules){
    assert.ok(index.includes('data-module="'+m.id+'"'));
    const page=fs.readFileSync(path.join(root,'guide',m.id,'index.html'),'utf8');
    assert.match(page,/Implementation & evidence boundary/);assert.match(page,/Current focus:/);assert.match(page,/Input → process → output/);assert.match(page,/data-mission-context/);
  }
});
test('existing application exposes guide links and allowlisted view selection',()=>{
  const source=fs.readFileSync(path.join(root,'index.html'),'utf8');
  assert.match(source,/href="welcome\/index.html"/);assert.match(source,/href="guide\/index.html"/);
  assert.match(source,/some\(b=>b\.dataset\.tab===portalView\)/);
  for(const m of modules)assert.ok(source.includes('data-tab="'+m.view+'"'));
});
