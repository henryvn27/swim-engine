import test from 'node:test';import assert from 'node:assert/strict';import {finishViewWork,finishViewWorkAsync,labelViewWork} from '../src/atlanta-view-work.js';
test('staged view construction retains exact sequence/result and yields within specified work budget',async()=>{
 const synchronous=[],staged=[];let time=0,pauses=0;
 function* work(dest){for(let i=0;i<12;i++){dest.push(i);time+=2;yield;}return dest.join(',');}
 const expected=finishViewWork(work(synchronous));time=0;
 const actual=await finishViewWorkAsync(work(staged),{budgetMs:6,now:()=>time,pause:async()=>{pauses++;time+=16;}});
 assert.equal(actual.value,expected);assert.deepEqual(staged,synchronous);assert.equal(actual.yields,4);assert.equal(pauses,4);assert.ok(actual.worstSlice<=6);
});
test('reports an atomic over-budget step separately from accumulated slice and excludes wait time',async()=>{
 let time=0;function* work(){time+=4;yield;time+=4;yield;time+=31;yield;time+=2;return 'ok';}
 const result=await finishViewWorkAsync(work(),{budgetMs:7,now:()=>time,pause:async()=>{time+=16.7;}});
 assert.equal(result.value,'ok');assert.equal(result.yields,2);assert.equal(result.steps,4);assert.ok(Math.abs(result.worstStep-31)<1e-8);assert.equal(result.worstStepIndex,3);assert.equal(result.overBudgetSteps,1);assert.ok(Math.abs(result.worstSlice-31)<1e-8);
});

test('phase timings label measured batches without changing nested geometry work or suspension count',async()=>{
 const plain=[],labelled=[];let time=0,pauses=0;
 function* inner(dest){dest.push('index');time+=12;yield;dest.push('mesh');time+=3;yield 'specific-mesh';return 7;}
 function* work(dest,withLabels){
  dest.push('road');time+=3;yield withLabels?'road':undefined;
  const result=yield* (withLabels?labelViewWork(inner(dest),'scenery-index'):inner(dest));
  dest.push(result);time+=6;yield withLabels?'building':undefined;dest.push('done');time+=2;return dest.join(',');
 }
 const opts={budgetMs:7,now:()=>time,pause:async()=>{pauses++;time+=21;}};
 const baseline=await finishViewWorkAsync(work(plain,false),opts),baselinePauses=pauses;time=0;pauses=0;
 const result=await finishViewWorkAsync(work(labelled,true),opts);
 assert.equal(result.value,baseline.value);assert.deepEqual(labelled,plain);
 for(const key of ['steps','yields','worstSlice','worstStep','worstStepIndex','overBudgetSteps','totalStepMs'])assert.equal(result[key],baseline[key],key);
 assert.equal(pauses,baselinePauses);assert.equal(result.worstStepLabel,'scenery-index');assert.equal(result.totalStepMs,26);
 assert.deepEqual(result.phases,{'road':{steps:1,totalStepMs:3,worstStep:3,overBudgetSteps:0},'scenery-index':{steps:1,totalStepMs:12,worstStep:12,overBudgetSteps:1},'specific-mesh':{steps:1,totalStepMs:3,worstStep:3,overBudgetSteps:0},'building':{steps:1,totalStepMs:6,worstStep:6,overBudgetSteps:0},'finalize':{steps:1,totalStepMs:2,worstStep:2,overBudgetSteps:0}});
 time=0;assert.equal(finishViewWork(work([],true)),result.value);
});
