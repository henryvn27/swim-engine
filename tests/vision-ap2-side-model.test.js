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
