/* Usage: node scripts/check-page-register.cjs [previous Git commit SHA].
 * In CI compare to the PR base or previous push; no mutation of existing identities. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),catalog=require('../portal/catalog.json'),register=require('../portal/page-register.json'),{validate}=require('../portal/page-register.cjs');
const ref=process.argv[2];let previous=null;
if(ref&&!/^0+$/.test(ref)){
 assert.match(ref,/^[a-f0-9]{40}$/i,'Expected base commit SHA');
 cp.execFileSync('git',['cat-file','-e',ref+'^{commit}'],{cwd:root,stdio:'pipe'});
 const paths=cp.execFileSync('git',['ls-tree','--name-only',ref,'portal/page-register.json'],{cwd:root,encoding:'utf8'}).trim();
 if(paths){previous=JSON.parse(cp.execFileSync('git',['show',ref+':portal/page-register.json'],{cwd:root,encoding:'utf8'}));}
 else console.log('No predecessor register: initial adoption check.');
}
validate(catalog,register,previous);
for(const p of register.pages)assert.ok(fs.existsSync(path.join(root,p.route)),'Missing registered page '+p.route);
console.log('Verified '+register.pages.length+' permanent Worksurface page identities'+(previous?' against predecessor.':'.'));
