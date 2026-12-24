import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {recoverContrastLane} from '../src/vision-ap2-contrast.js';
import {createWideRectifier,AP2_MAIN,AP2_NARROW} from '../src/vision-ap2-fusion.js';
const fixtures=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/tesla-camera/ap2-night-contrast.json.gz',import.meta.url))));
const rectify=createWideRectifier(AP2_MAIN,AP2_NARROW);
test('actual wet nighttime headlight glare frames still contain measurable lane paint',()=>{
 for(const d of fixtures){
  const frames=d.frames.map(f=>({...f,rgba:Buffer.from(f.rgba,'base64')})),main=frames.find(f=>f.id==='front-main'),narrow=rectify(frames.find(f=>f.id==='front-narrow'));
  const r=recoverContrastLane(main,narrow,d.prior);assert(r?.valid,d.case);assert(r.confidence>=.30);assert(r.leftSamples.length>=6&&r.rightSamples.length>=6);
  assert.equal(recoverContrastLane({...main,rgba:new Uint8Array(main.rgba.length)},null,d.prior),null);
  assert.equal(recoverContrastLane(main,narrow,null),null);
 }
});
