import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {distantStationarySurfaceOnly} from '../src/vision-ap2-stationary-surface.js';
const frames=JSON.parse(fs.readFileSync(new URL('./fixtures/tesla-camera/ap2-distant-stationary-surface.json',import.meta.url)));
const stationary=(r,s)=>Math.abs(r.rangeRateMps+s*Math.cos(r.bearingDeg*Math.PI/180))<1.5;
test('actual distributed stationary distant radar surface supports restrained pace only after other returns resolved',()=>{
 for(const d of frames){
  // Offline diagnostic: the production association filters only a separately
  // camera-confirmed exterior moving group, not every moving echo.
  const p={...d.packet,returns:d.packet.returns.filter(r=>stationary(r,d.speed))};
  assert(distantStationarySurfaceOnly(p,d.evidence,d.speed,d.now));
  assert(!distantStationarySurfaceOnly(d.packet,d.evidence,d.speed,d.now),'unresolved moving target must still block');
  assert(!distantStationarySurfaceOnly(p,d.evidence,d.speed,d.now+1),'stale packet must not pass');
  const compact={...p,returns:[{rangeM:95,bearingDeg:0,rangeRateMps:-d.speed},{rangeM:95,bearingDeg:.5,rangeRateMps:-d.speed}]};
  assert(!distantStationarySurfaceOnly(compact,d.evidence,d.speed,d.now),'compact stopped vehicle is not a distributed surface');
  const close={...p,returns:[...p.returns,{rangeM:25,bearingDeg:0,rangeRateMps:-d.speed}]};
  assert(!distantStationarySurfaceOnly(close,d.evidence,d.speed,d.now),'near stopped target must not be hidden');
 }
});

test('captured second merge: distant curved stationary wall allows only cautious final centering',async()=>{
 const {associateAP2LaneChangeConflict}=await import('../src/vision-ap2-stationary-surface.js');
 const d=JSON.parse(fs.readFileSync(new URL('./fixtures/tesla-camera/ap2-merge-distant-surface.json',import.meta.url)));
 const run=(p=d.packet,e=d.evidence,opts={finishCentering:true},now=d.now)=>associateAP2LaneChangeConflict(p,e,now,d.speed,opts);
 assert.equal(run().status,'caution');
 assert.equal(run().reason,'Distant closing echo');
 assert.equal(run(d.packet,d.evidence,{finishCentering:false}).status,'unresolved','must not initiate the merge');
 assert.equal(run(d.packet,{...d.evidence,lane:{...d.evidence.lane,partial:true}}).status,'unresolved');
 assert.equal(run(d.packet,d.evidence,{finishCentering:true},d.now+1).status,'unresolved');
 const compact={...d.packet,returns:[...d.packet.returns,{rangeM:35,bearingDeg:0,rangeRateMps:-d.speed}]};
 assert.notEqual(run(compact).status,'caution','near stationary return must still block');
 const independent={...d.packet,returns:[...d.packet.returns,{rangeM:95,bearingDeg:5,rangeRateMps:-2}]};
 assert.notEqual(run(independent).status,'caution','unclassified moving echo must still block');
});
