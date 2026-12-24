import test from 'node:test';import assert from 'node:assert/strict';import {finishViewWork,finishViewWorkAsync} from '../src/atlanta-view-work.js';
test('staged view construction retains exact sequence/result and yields within specified work budget',async()=>{
 const synchronous=[],staged=[];let time=0,pauses=0;
 function* work(dest){for(let i=0;i<12;i++){dest.push(i);time+=2;yield;}return dest.join(',');}
 const expected=finishViewWork(work(synchronous));time=0;
 const actual=await finishViewWorkAsync(work(staged),{budgetMs:6,now:()=>time,pause:async()=>{pauses++;time+=16;}});
 assert.equal(actual.value,expected);assert.deepEqual(staged,synchronous);assert.equal(actual.yields,4);assert.equal(pauses,4);assert.ok(actual.worstSlice<=6);
});
