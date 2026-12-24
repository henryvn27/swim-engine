import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {gunzipSync} from 'node:zlib';
import {createAP2ForwardAssociation} from '../src/vision-ap2-forward-association.js';
const fixture=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/tesla-camera/ap2-native-radar-curve.json.gz',import.meta.url))));
const args=a=>[a.packet,a.evidence,{time:a.time,frames:[{...a.frame,rgba:Buffer.from(a.frame.rgba,'base64')}]},a.egoSpeed,Math.max(a.packet.time,a.time)];
test('actual moving in-lane target on curve remains tracked through fresh independent narrow evidence',()=>{
 const tr=createAP2ForwardAssociation();let first=tr.update(...args(fixture[0]));assert.equal(first.status,'tracked');let result=tr.update(...args(fixture[1]));
 assert.equal(result.status,'tracked',JSON.stringify(result));assert.equal(result.reason,'Fresh native narrow-camera and radar continuity');assert(result.lead.returnCount>=2);
});
test('no invented new track without an existing measured lead or fresh camera evidence',()=>{
 let tr=createAP2ForwardAssociation();assert.notEqual(tr.update(...args(fixture[1])).status,'tracked');tr.update(...args(fixture[0]));let a=args(fixture[1]);a[2].time-=1;assert.notEqual(tr.update(...a).status,'tracked');
 tr=createAP2ForwardAssociation();tr.update(...args(fixture[0]));a=args(fixture[1]);a[2].frames[0].rgba.fill(0);assert.notEqual(tr.update(...a).status,'tracked');
});
