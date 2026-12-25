// Run only against a Guide artifact you trust and have authorization to execute.
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {guardedEngine} from '../guide-engine/guard.mjs';
import {demoLedger,approveDemo,attachGuide} from './scenarios.mjs';
if(!process.argv[2])throw Error('Usage: node integration/guide-check.mjs /path/to/guideEngine.js');
const file=resolve(process.argv[2]),bytes=await readFile(file),hash=createHash('sha256').update(bytes).digest('hex');
const {plan}=guardedEngine(await import(pathToFileURL(file)));if(typeof plan!=='function')throw Error('Guide plan export required');
for(const sector of ['hotel','engineering']){
 const d=await demoLedger(sector);await approveDemo(d);
 const result=await attachGuide(d,plan,'guide-v03',hash,'authorized-guide-artifact','User-supplied Guide v0.3');
 console.log(JSON.stringify({sector,artifactSHA256:hash,feasible:result.score.validFeasible,cost:result.score.cost,finish:result.score.finish,guideReportedProven:result.result.proven,proofStatus:result.score.optimality,gatesAdvanced:0}));
 const n=await attachGuide(d,b=>plan(b,{quick:0,maxScored:2000,proofScored:0}),'guide-v03-neural-search',hash,'authorized-guide-artifact','Guide learned-order search path');
 console.log(JSON.stringify({sector,mode:'network-search-budget',artifactSHA256:hash,feasible:n.score.validFeasible,cost:n.score.cost,finish:n.score.finish,guideReportedProven:n.result.proven,proofStatus:n.score.optimality,gatesAdvanced:0}));
}
