import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {associateForwardLead} from '../src/vision-ap1-association.js';
const d=JSON.parse(fs.readFileSync(new URL('./fixtures/tesla-camera/ap2-night-stationary-far.json',import.meta.url)));
const opts={farExtension:16,minWidth:8,extendedConfidence:.38};
test('AP2 must retain measured far stationary reflector from 80mph night collision',()=>{
 assert.equal(associateForwardLead(d.radar,d.evidence,d.radar.time).status,'clear','AP1 unchanged');
 const result=associateForwardLead(d.radar,d.evidence,d.radar.time,opts);
 assert.equal(result.status,'tracked');
 assert.equal(result.lead.rangeM,72.25);
 assert.equal(result.lead.rangeRateMps,-35.75);
});
test('extended projection never promotes exterior walls, stale observations or unsupported single echoes',()=>{
 const wall={...d.radar,returns:d.radar.returns.filter(r=>Math.abs(r.bearingDeg)>3)};
 assert.notEqual(associateForwardLead(wall,d.evidence,d.radar.time,opts).status,'tracked');
 assert.equal(associateForwardLead(d.radar,d.evidence,d.radar.time+.4,opts).status,'unresolved');
 assert.notEqual(associateForwardLead(d.radar,{...d.evidence,lane:{...d.evidence.lane,confidence:.31}},d.radar.time,opts).status,'tracked');
 const single={...d.radar,returns:d.radar.returns.filter(r=>r.bearingDeg!==0)};
 assert.notEqual(associateForwardLead(single,d.evidence,d.radar.time,opts).status,'tracked');
});
