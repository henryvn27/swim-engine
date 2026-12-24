import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import{createAP2ForwardAssociation}from'../src/vision-ap2-forward-association.js';
import{createLeadCruiseGuard}from'../src/vision-ap1-follow.js';import{createSpeedCruise}from'../src/vision-speed-cruise.js';
const d=JSON.parse(fs.readFileSync(new URL('./fixtures/tesla-camera/ap2-distant-uncertain-returns.json',import.meta.url)));
test('actual distant unconfirmed echoes may hold current speed cautiously, not certify a clear road',()=>{
 const a=createAP2ForwardAssociation({distantCaution:true}),r=a.update(d.packet,d.evidence,null,d.speed,d.now);
 assert.equal(r.status,'caution');assert.equal(r.time,d.packet.time);
 assert.equal(createAP2ForwardAssociation().update(d.packet,d.evidence,null,d.speed,d.now).status,'unresolved');
 assert.equal(a.update(d.packet,d.evidence,null,d.speed,d.now+1).status,'unresolved');
 const close={...d.packet,returns:[{rangeM:12,bearingDeg:0,rangeRateMps:-10}]};
 assert.notEqual(a.update(close,d.evidence,null,d.speed,d.now).status,'caution');
});
test('AP2 distant caution restrains target to current measured speed without a needless hard brake; stale and urgent still fail closed',()=>{
 const g=createLeadCruiseGuard({distantCaution:true}),c=createSpeedCruise({initialMph:65});c.engage();
 const o=g.update({status:'caution',time:1},20,1,65,3);
 assert(o.cautionHold);assert(o.targetLimitMph<=20*2.23693629);assert(!o.waitingForLead);
 const u=c.update(20,{},1/60,o);assert(u.brake<.05);assert(u.throttle<=.15);
 assert(g.update({status:'caution',time:1},20,1.5,65,3).waitingForLead);
 assert(createLeadCruiseGuard().update({status:'caution',time:1},20,1,65,3).waitingForLead);
});
