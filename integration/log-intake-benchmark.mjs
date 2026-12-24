// Deterministic synthetic benchmark; not Hotel Buffalo records or a reproduction of Claude's unstaged CSV.
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {prepareDraft,approveDraft,recalibrate} from './logforms.mjs';
export async function benchmark(){
 const pack=JSON.parse(await readFile(new URL('onet-sector-pack.json',import.meta.url),'utf8'));
 const model=[
  {alias:'Check in guests',stepId:'43-4081.00#2610',lambda:12,probability:.98,minutes:9.5,unit:'checkins'},
  {alias:'Clean rooms and change linen',stepId:'37-2012.00#9561',lambda:18,probability:.97,minutes:31,unit:'rooms'},
  {alias:'Take reservations by phone',stepId:'43-4081.00#2620',lambda:6,probability:.8,minutes:5.5,unit:'reservations'}
 ];
 let state=731;const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 const poisson=l=>{let k=0,p=1,L=Math.exp(-l);do{k++;p*=rand()}while(p>L);return k-1};
 const rows=['Date,Activity,Qty,Minutes,Accepted units,Timed units,Entry ID,Guest Name'];let entry=0;
 for(let d=1;d<=30;d++)for(const t of model){const k=poisson(t.lambda);let accepted=0;for(let j=0;j<k;j++)if(rand()<t.probability)accepted++;rows.push(['2026-11-'+String(d).padStart(2,'0'),t.alias,k,k?k*t.minutes:'',accepted,k||'','synthetic-'+(++entry),'SYNTHETIC PRIVATE FIELD'].join(','))}
 rows.push('invalid-date,Clean rooms and change linen,1,31,1,1,bad-row,DEMO');
 const draft=await prepareDraft(rows.join('\n'),{origin:'SYNTHETIC',sector:'hotel',map:{date:0,task:1,count:2,duration:3,accepted:4,timedUnits:5,entryId:6},dateFormat:'ISO',durationUnit:'min'},pack);
 const approved=await approveDraft(draft,draft.groups.map(g=>{const t=model.find(t=>t.alias===g.alias);return {groupId:g.id,approved:true,stepId:t.stepId,unit:t.unit,confirmed:true,observed:g.rowDays,closed:[]}}),pack);
 const estimates=await recalibrate(approved);
 return {seed:731,inputRows:rows.length-1,skippedRows:draft.problems.length,excludedHeaders:draft.excludedCount,dimensions:[approved.axes.task.length,approved.axes.day.length,approved.axes.layer.length],results:estimates.map(r=>({...r,trueRate:model.find(t=>t.stepId===r.stepId).lambda,containsTrueRate:r.lambdaCredible95[0]<=model.find(t=>t.stepId===r.stepId).lambda&&r.lambdaCredible95[1]>=model.find(t=>t.stepId===r.stepId).lambda}))};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(await benchmark(),null,2));
