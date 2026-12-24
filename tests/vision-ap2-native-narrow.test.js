import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {gunzipSync} from 'node:zlib';
import {createAP2Detector} from '../src/vision-ap2-fusion.js';
const fixture=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/tesla-camera/ap2-rain-night-narrow-recovery.json.gz',import.meta.url))));
const bundle={...fixture.bundle,frames:fixture.bundle.frames.map(f=>({...f,rgba:Buffer.from(f.rgba,'base64')}))};
test('actual rain/night failure: use native narrow paint pixels rather than low-confidence reflected main corridor',()=>{
 const l=createAP2Detector({useNarrow:true,usePartial:true})(bundle);
 assert(l.valid);assert(l.sensorIds.includes('front-narrow'));
 assert(Math.abs(l.crossTrackNormalized)<.2,JSON.stringify({cross:l.crossTrackNormalized,heading:l.headingNormalized,sensors:l.sensorIds}));
 assert(Math.abs(l.headingNormalized)<.1);
 assert(l.narrowSamples.left.length>=6&&l.narrowSamples.right.length>=6);
 assert.deepEqual(l.leftSamples,[],'do not show narrow-only evidence as main-camera paint');
});
test('blank narrow view cannot fabricate an observed narrow corridor',()=>{
 const frames=bundle.frames.map(f=>f.id==='front-narrow'?{...f,rgba:new Uint8Array(f.rgba.length)}:f);
 const l=createAP2Detector({useNarrow:true,usePartial:true})({...bundle,frames});assert(!l.sensorIds?.includes('front-narrow'));
});

test('fresh native narrow recoverable when main and rectified wide cannot establish geometry',()=>{
 const d=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/tesla-camera/ap2-rain-night-narrow-invalid.json.gz',import.meta.url))));
 const b={...d.bundle,frames:d.bundle.frames.map(f=>({...f,rgba:Buffer.from(f.rgba,'base64')}))};
 const l=createAP2Detector({useNarrow:true,usePartial:true})(b,d.prior);
 assert(l.valid,l.reason);assert(l.sensorIds.includes('front-narrow'));assert(Math.abs(l.crossTrackNormalized)<.2);assert(Math.abs(l.headingNormalized)<.1);
 assert(l.narrowSamples.left.length>=6&&l.narrowSamples.right.length>=6);
 const noPrior=createAP2Detector({useNarrow:true,usePartial:true})(b);
 assert(!noPrior.valid,'do not initialize a primary missing corridor from one uncorroborated alternative');
});

test('two independently observed main and native narrow corridors resolve a conflicting rectified wide view',()=>{
 const d=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/tesla-camera/ap2-rain-night-narrow-two-agree.json.gz',import.meta.url))));
 const b={...d.bundle,frames:d.bundle.frames.map(f=>({...f,rgba:Buffer.from(f.rgba,'base64')}))};
 const l=createAP2Detector({useNarrow:true,usePartial:true})(b);
 assert(l.valid,l.reason);assert.deepEqual(l.sensorIds,['front-main','front-narrow']);assert(Math.abs(l.crossTrackNormalized)<.12);assert(Math.abs(l.headingNormalized)<.08);
 const blank={...b,frames:b.frames.map(f=>f.id==='front-narrow'?{...f,rgba:new Uint8Array(f.rgba.length)}:f)};
 assert(!createAP2Detector({useNarrow:true,usePartial:true})(blank).valid,'a conflicting main and wide pair must not become certain without independent corroboration');
});
