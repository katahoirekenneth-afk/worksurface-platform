'use strict';
// The app and the demo pages must use calc-core.js, not their own copies of the formulas.
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const pages={'index.html':'calc-core.js','related/worksurface-desk/index.html':'../../calc-core.js','related/work-value-calculator/index.html':'../../calc-core.js'};
const copies=[/Math\.min\(1\.5,\(\+t\.done/,/\(1\+0\.02\*Math\.min\(exp,15\)\)/,/Math\.log2\(Math\.max\(0\.5,Math\.min\(1,/,/\*\(\(\(\+\w\.fee\|\|0\)\+\(\+\w\.vol\|\|0\)\)\/100\)/,/r1>0\?\w+(\.P)?\/\(r1\*loc\)/];
for(const [file,src] of Object.entries(pages))test(file+' loads calc-core.js before its own script and keeps no copied formulas',()=>{
 const s=read(file),at=s.indexOf('<script src="'+src+'"></script>');a.ok(at>0,'calc-core.js is not loaded');
 a.ok(at<s.indexOf('const WC=window.WorksurfaceCalc'),'calc-core.js must load before it is used');
 for(const re of copies)a.doesNotMatch(s,re,'copied formula left in '+file);
});
