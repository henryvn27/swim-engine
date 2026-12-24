import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createAP2ForwardAssociation} from '../src/vision-ap2-forward-association.js';
const frames=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/tesla-camera/ap2-exterior-continuity.json.gz',import.meta.url)))).map(d=>({...d,frame:{...d.frame,rgba:Buffer.from(d.frame.rgba,'base64')}}));
const make=()=>createAP2ForwardAssociation({distantPaint:true,distantContinuity:true,distantCaution:true});
const advance=(a,d,packet=d.packet,blank=false)=>a.update(packet,d.evidence,{time:d.time,frames:[blank?{...d.frame,rgba:new Uint8Array(d.frame.rgba.length)}:d.frame]},d.egoSpeed,d.time);
test('two observed exterior positions allow fresh correlated radar through one brief paint gap',()=>{
 const a=make();advance(a,frames[0]);advance(a,frames[1]);const r=advance(a,frames[2],frames[2].packet,true);assert.equal(r.status,'clear');assert.match(r.reason,/Fresh radar matches recently observed exterior/);
});
test('exterior association cannot clear the road when a distinct nearer stopped target is measured',()=>{
 const a=make();advance(a,frames[0]);advance(a,frames[1]);const d=frames[2];
 const p={...d.packet,returns:[...d.packet.returns,{rangeM:16,bearingDeg:0,rangeRateMps:-d.egoSpeed},{rangeM:16,bearingDeg:.5,rangeRateMps:-d.egoSpeed}]};
 const r=advance(a,d,p,true);assert.notEqual(r.status,'clear');if(r.status==='tracked')assert(r.lead.rangeM<=20);
});
