import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {associateAP3RampRadar} from '../src/vision-ap3-ramp-association.js';
const d=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/tesla-camera/ap3-ramp-stationary-gore.json.gz',import.meta.url))));
test('actual ramp gore echo is only a bounded cautious speed, not a clear-path assertion',()=>{
 const a=associateAP3RampRadar(d.packet,d.evidence,d.bundle,d.speed,d.now);
 assert.equal(a.status,'caution');assert(a.speedLimitMph>=8&&a.speedLimitMph<=30);
});
test('compact, moving, close or stale echo remains unresolved, never removed as roadside surface',()=>{
 const run=(packet=d.packet,evidence=d.evidence,bundle=d.bundle,now=d.now)=>associateAP3RampRadar(packet,evidence,bundle,d.speed,now);
 const add=r=>({ ...d.packet,returns:[...d.packet.returns,r]});
 assert.equal(run(add({bearingDeg:0,rangeM:20,rangeRateMps:0})).status,'unresolved');
 assert.equal(run(add({bearingDeg:0,rangeM:35,rangeRateMps:10})).status,'unresolved');
 assert.equal(run(add({bearingDeg:0,rangeM:8,rangeRateMps:0})).status,'unresolved');
 assert.equal(run(d.packet,d.evidence,d.bundle,d.now+1).status,'unresolved');
 assert.equal(run(d.packet,{...d.evidence,lane:{...d.evidence.lane,partial:true}}).status,'unresolved');
 assert.equal(run({...d.packet,returns:[{bearingDeg:0,rangeM:50,rangeRateMps:0},{bearingDeg:.5,rangeM:50,rangeRateMps:0}]}).status,'unresolved');
});
test('only AP3 guarded cruise can advance at the measured corridor cap, never a generic caution',async()=>{
 const {createLeadCruiseGuard}=await import('../src/vision-ap1-follow.js');
 const a=associateAP3RampRadar(d.packet,d.evidence,d.bundle,d.speed,d.now);
 const guard=createLeadCruiseGuard({distantCaution:true,observedCorridorCaution:true});
 const out=guard.update(a,0,d.now,40);assert.equal(out.targetLimitMph,a.speedLimitMph);assert(out.cautionFollow);
 const ap2=createLeadCruiseGuard({distantCaution:true});assert.equal(ap2.update(a,0,d.now,40).targetLimitMph,0);
 assert.equal(guard.update({...a,reason:'other'},0,d.now,40).targetLimitMph,0);
 assert(guard.update(a,0,d.now+1,40).waitingForLead);
});
test('actual long roadside surface continues to distant consecutive beams without a false stop',()=>{
 const d=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/tesla-camera/ap3-ramp-straight-exterior.json.gz',import.meta.url))));
 const run=packet=>associateAP3RampRadar(packet,d.evidence,d.bundle,d.speed,d.now);
 const a=run(d.packet);assert.equal(a.status,'caution');assert(a.speedLimitMph<=25);
 const replace=(bearing,rangeM)=>({...d.packet,returns:d.packet.returns.map(r=>r.bearingDeg===bearing?{...r,rangeM}:r)});
 assert.equal(run(replace(-2,25)).status,'unresolved');
 assert.equal(run(replace(-1.5,40)).status,'unresolved');
});
test('a separately bounded distant stationary echo does not prevent measured-corridor cautious progress',()=>{
 const d=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/tesla-camera/ap3-ramp-distant-grazing.json.gz',import.meta.url))));
 const run=packet=>associateAP3RampRadar(packet,d.evidence,d.bundle,d.speed,d.now);
 assert.equal(run(d.packet).status,'caution');
 const replace=(bearing,changes)=>({...d.packet,returns:d.packet.returns.map(r=>r.bearingDeg===bearing?{...r,...changes}:r)});
 assert.equal(run(replace(-2,{rangeM:55})).status,'unresolved');
 assert.equal(run(replace(-2,{rangeRateMps:-10})).status,'unresolved');
});
