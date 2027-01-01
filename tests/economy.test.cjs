const test=require('node:test'),assert=require('node:assert');
const E=require('../economy/economy-core.js'),C=require('../calc-core.js'),F=require('../economy/feed.json');
const near=(a,b,t=.05)=>assert.ok(Math.abs(a-b)<=t,`${a} vs ${b}`);
test('every feed entry has a known source and reader',()=>assert.deepEqual(E.validateFeed(F),[]));
test('feed validation catches a missing source',()=>{const f=structuredClone(F);f.items[0].src=[];assert.equal(E.validateFeed(f).length,1)});
test('derived figures in the text recompute',()=>{
 near(1.078*1.171,1.262,.001);near(2096/2352,.891,.001);near(4877.6/11574.7,.421,.001);near(1887639/84347,22.4);
 near((11574.7+1031.8),12606.5);near(1031.8/12606.5*100,8.2);near((21.9-5.8)/(58.1-5.8)*100,30.8);
 near(41.858-41.858/1.171,6.1);near(75707/84347*100,89.8);near(1930-1440,495,10)});
test('hotel preset by hand',()=>{const[,s,c,p,sh]=F.calculator.presets.hotel,r=E.costSqueeze({sales:s,cost:c,priceRise:p,shares:sh,rises:F.calculator.rises});
 near(r.costRise,.25*12+.05*58.1+.08*16.3+.07*17.1+.55*5.8);near(r.gainNow,50*1.092-42*(1+r.costRise/100))});
test('raising prices by keepRise keeps the same return',()=>{const a={sales:50,cost:42,priceRise:0,shares:{diesel:20},rises:F.calculator.rises},r=E.costSqueeze(a),q=E.costSqueeze({...a,priceRise:r.keepRise});near(q.newSales/q.newCost,50/42,1e-9)});
test('break-even rise gives zero gain and passes the operator',()=>{const a={sales:50,cost:49,priceRise:0,shares:{diesel:20},rises:F.calculator.rises},r=E.costSqueeze(a),q=E.costSqueeze({...a,priceRise:r.breakEvenRise});assert.equal(r.now,'Not paying back');near(q.gainNow,0,1e-9);assert.equal(q.now,'Paying back')});
test('bad input is refused',()=>{assert.ok(E.costSqueeze({sales:1,cost:0,priceRise:0,shares:{},rises:{other:5}}).error);assert.ok(E.costSqueeze({sales:1,cost:1,priceRise:0,shares:{food:101},rises:{food:1,other:5}}).error);assert.ok(E.costSqueeze({sales:NaN,cost:1,priceRise:0,shares:{},rises:{other:5}}).error)});
test('savings check uses the same operator',()=>assert.equal(C.operatorStatement('co_upsilon_return',1.127,1.08).statement,'Paying back'));
