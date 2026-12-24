import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {observeDistantCorridor} from '../src/vision-ap2-distant-corridor.js';
import {createAP2ForwardAssociation} from '../src/vision-ap2-forward-association.js';
const frames=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/tesla-camera/ap2-distant-paint.json.gz',import.meta.url)))).map(d=>({...d,frame:{...d.frame,rgba:Buffer.from(d.frame.rgba,'base64')}}));
test('actual narrow-camera painted curve distinguishes in-lane lead from adjacent moving vehicle',()=>{
 for(const d of frames){
  const g=observeDistantCorridor(d.frame,d.evidence.lane);assert(g,d.case);assert(g.farL>=2&&g.farR>=2);
  for(const r of d.packet.returns.filter(r=>r.rangeRateMps+d.egoSpeed>3)){
   const angle=r.bearingDeg*Math.PI/180,u=g.position(r.rangeM*Math.sin(angle),r.rangeM*Math.cos(angle)+2.28);
   assert.notEqual(u,null,d.case);if(d.case==='inside')assert(u>.10&&u<.90, String(u));else assert(u>1.25,String(u));
  }
  assert.equal(g.position(0,100),null);
  assert.equal(observeDistantCorridor({...d.frame,rgba:new Uint8Array(d.frame.rgba.length)},d.evidence.lane),null);
 }
});
test('distant paint can restore current measured moving lead but not invent a stale reading',()=>{
 const d=frames[0],a=createAP2ForwardAssociation({distantPaint:true});
 const bundle={time:d.time,frames:[d.frame]};
 const r=a.update(d.packet,d.evidence,bundle,d.egoSpeed,d.time);assert.equal(r.status,'tracked');assert.match(r.reason,/distant curved paint/);
 const absent=a.update({...d.packet,returns:[]},d.evidence,bundle,d.egoSpeed,d.time);assert.notEqual(absent.status,'tracked');
 assert.notEqual(a.update(d.packet,d.evidence,bundle,d.egoSpeed,d.time+1).status,'tracked');
});
test('weak actual distant paint fits from an adjacent-vehicle run must not become an in-lane assertion',()=>{
 const samples=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/tesla-camera/ap2-distant-weak-paint.json.gz',import.meta.url))));
 for(const d of samples){
  const model=observeDistantCorridor({...d.frame,rgba:Buffer.from(d.frame.rgba,'base64')},d.evidence.lane);
  if(d.expect==='weak')assert.equal(model,null, String(d.simTime));
  else assert(model&&model.farL>=3&&model.farR>=3,String(d.simTime));
 }
});
