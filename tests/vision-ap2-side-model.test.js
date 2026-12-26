import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {scoreSidePatches,sideModelMetadata} from '../src/vision-ap2-side-model.js';
const cases=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap2-side-parity.json',import.meta.url)));
test('runtime pixel model preserves verified JavaScript results for held-out rendered frames',()=>{
 assert(sideModelMetadata.qualified&&sideModelMetadata.runtimeV4.qualified);
 let max=0,n=0;
 for(const row of cases)for(const frame of row.frames){
  const rgb=new Uint8Array(Buffer.from(frame.rgbBase64,'base64')),results=scoreSidePatches({...frame,rgb},row.side);
  assert.equal(results.length,frame.scores.length);
  for(let i=0;i<results.length;i++){const a=results[i],b=frame.scores[i];assert.deepEqual(a.box,b.box);assert.equal(a.gap,b.gap);max=Math.max(max,Math.abs(a.score-b.jsScore));n++;}
 }
 console.log({maxScoreError:max,patches:n});assert(max<1e-7);
});

import {observeSideFrame} from '../src/vision-ap2-side-model.js';
const shoulderCases=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap2-side-shoulder.json',import.meta.url)));
test('camera rejects visually unobstructed shoulder false positives while retaining real adjacent vehicles',()=>{
 for(const row of shoulderCases){
  const frames=row.frames.map(f=>({...f,rgb:new Uint8Array(Buffer.from(f.rgbBase64,'base64'))}));
  const raw=frames.some(f=>scoreSidePatches(f,row.side).some(s=>s.score>=sideModelMetadata.threshold));
  const occupied=frames.some(f=>observeSideFrame(f,row.side)?.occupied);
  assert.equal(occupied,!!row.label,`${row.source}: station ${row.station}, fixture ${row.i}`);
  if(row.source.startsWith('AP3') && [8,24].includes(row.i))assert.equal(raw,true,'regression fixture must reproduce legacy false veto');
  if(row.label)assert.equal(raw,true,'previously detected vehicle must remain detected');
 }
});
