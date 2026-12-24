import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createAP2ForwardAssociation} from '../src/vision-ap2-forward-association.js';
import {createLeadCruiseGuard} from '../src/vision-ap1-follow.js';
import {createSpeedCruise} from '../src/vision-speed-cruise.js';
const [first,next]=JSON.parse(fs.readFileSync(new URL('./fixtures/tesla-camera/ap2-moving-continuity.json',import.meta.url)));
const empty={id:'front-narrow',width:320,height:180,rgba:new Uint8Array(320*180*4)};
const advance=(a,d,packet=d.packet)=>a.update(packet,d.evidence,{time:d.evidence.sourceTime,frames:[empty]},d.speed,d.now);
const make=()=>createAP2ForwardAssociation({distantPaint:true,distantContinuity:true,distantCaution:true});
test('two actual consecutive radar packets sustain measured moving pace during narrow-camera loss, not a fictitious lane claim',()=>{
 const a=make();assert.equal(advance(a,first).status,'tracked');
 const r=advance(a,next);assert.equal(r.status,'caution');assert.match(r.reason,/Fresh moving radar continuity/);
 assert(r.lead.support.every(x=>next.packet.returns.some(y=>y.rangeM===x.rangeM&&y.bearingDeg===x.bearingDeg)));
 const g=createLeadCruiseGuard({distantCaution:true});g.update(advance(make(),first),first.speed,first.now,65,7);
 const control=g.update(r,next.speed,next.now,65,7);assert(control.cautionFollow);assert(control.targetLimitMph<=2.237*(next.speed+r.lead.rangeRateMps));
 const c=createSpeedCruise({initialMph:65});c.engage();assert(c.update(next.speed,{},1/60,control).brake<.08);
});
test('never uses ambiguous continuity to hide a fresh closer stationary return or an aged packet',()=>{
 const a=make();advance(a,first);
 const stopped={...next.packet,returns:[...next.packet.returns,{rangeM:15,bearingDeg:0,rangeRateMps:-next.speed},{rangeM:15,bearingDeg:.5,rangeRateMps:-next.speed}]};
 const r=advance(a,next,stopped);assert.equal(r.status,'tracked');assert(r.lead.rangeM<20);
 const b=make();advance(b,first);
 const missing=advance(b,next,{...next.packet,returns:[]});assert.equal(missing.status,'caution');assert.equal(missing.lead,undefined);
 const old=b.update(next.packet,next.evidence,{time:next.evidence.sourceTime,frames:[empty]},next.speed,next.now+1);
 assert.notEqual(old.status,'tracked');assert.notEqual(old.reason,'Fresh moving radar continuity · lane uncertain');
});
