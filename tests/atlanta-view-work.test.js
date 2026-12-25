import test from 'node:test';import assert from 'node:assert/strict';import {finishViewWork,finishViewWorkAsync} from '../src/atlanta-view-work.js';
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
