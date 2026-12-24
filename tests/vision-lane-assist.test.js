import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {createVisionAssist} from '../src/vision-lane-assist.js';
const rgba=fs.readFileSync(new URL('./fixtures/tesla-camera/front-main-stationary.rgba',import.meta.url));
const bundle=(t,speed=3)=>({time:t,egoSpeed:speed,frames:[{id:'front-main',width:320,height:180,rgba}]});
function armed(){const d=createVisionAssist();d.update(bundle(1),1,{});assert(!d.engage());d.update(bundle(1.2),1.2,{});assert(d.engage());return d;}
test('lane assist never adds throttle or brake; driver pedals remain in control',()=>{
 const d=armed();
 const idle=d.update(bundle(1.2),1.25,{throttle:0,brake:0});assert.equal(idle.throttle,0);assert.equal(idle.brake,0);assert(Math.abs(idle.steer)<.08);
 const gas=d.update(bundle(1.2),1.3,{throttle:.7,brake:0});assert.equal(gas.throttle,.7);assert.equal(gas.brake,0);assert(d.active);
 const brake=d.update(bundle(1.2),1.35,{throttle:0,brake:.8});assert.equal(brake.brake,.8);assert(d.active);
});
test('stale evidence disengages steering and never overrides the driver pedals or silently rearms',()=>{
 const d=armed(),manual={throttle:.2,brake:0,steer:0};
 assert.equal(d.update(bundle(1.2),1.8,manual),manual);assert(!d.active);
 d.update(bundle(2.1),2.1,{});d.update(bundle(2.3),2.3,{});assert(!d.active);
});
test('manual steering overrides without disarming and automatic steering resumes on release',()=>{
 const d=armed(),manual={steer:.2,throttle:.3};
 assert.equal(d.update(bundle(1.2),1.25,manual),manual);assert(d.active);
 assert.equal(d.status,'Driver steering · assist armed');
 const released=d.update(bundle(1.2),1.3,{steer:0,throttle:.3});
 assert(d.active);assert(Math.abs(released.steer)<.08);assert.equal(released.throttle,.3);
});
test('manual steering still disengages if fresh lane evidence is lost; handbrake is explicit takeover',()=>{
 const d=armed(),manual={steer:.2};
 assert.equal(d.update(bundle(1.2),1.9,manual),manual);assert(!d.active);
 const second=armed();assert.equal(second.update(bundle(1.2),1.25,{handbrake:1}).handbrake,1);assert(!second.active);
});
test('fresh but inconsistent lane fit gets one bounded reacquisition, not blind steering',()=>{
 const d=armed(),shifted=fs.readFileSync(new URL('./fixtures/tesla-camera/departing-0-0.75-0.12.rgba',import.meta.url));
 const f=t=>({time:t,egoSpeed:7,frames:[{id:'front-main',width:320,height:180,rgba:shifted}]});
 const manual={steer:0,throttle:.2};
 const out=d.update(f(1.4),1.4,manual);
 assert.equal(d.evidence.status,'acquiring');
 assert(d.active);assert.equal(out,manual);
 assert.equal(d.status,'Reacquiring lanes');
 d.update(f(1.6),1.6,manual);assert(d.active);assert.equal(d.evidence.status,'visible');
});

test('reacquisition times out instead of driving from stale evidence',()=>{
 const d=armed(),rgba=fs.readFileSync(new URL('./fixtures/tesla-camera/departing-0-0.75-0.12.rgba',import.meta.url));
 const f={time:1.4,egoSpeed:7,frames:[{id:'front-main',width:320,height:180,rgba}]};
 d.update(f,1.4,{});assert(d.active);
 d.update(f,1.8,{});assert(!d.active);
});

test('one fresh missing-marking frame briefly yields manual input and reacquires; sustained loss disengages',()=>{
 const d=armed(),blank=Buffer.alloc(rgba.length),miss={time:1.3,egoSpeed:8,frames:[{id:'front-main',width:320,height:180,rgba:blank}]},manual={steer:0,throttle:.2};
 assert.equal(d.update(miss,1.3,manual),manual);assert(d.active);assert.equal(d.status,'Reacquiring lanes');d.update(bundle(1.4),1.4,manual);d.update(bundle(1.5),1.5,manual);assert(d.active);assert.equal(d.evidence.status,'visible');
 const d2=armed();d2.update(miss,1.3,manual);const later={...miss,time:1.7};d2.update(later,1.7,manual);assert(!d2.active);
});

test('deliberate lane-crossing handoff resets the old lane fit and requires fresh confirmation',()=>{
 const d=armed(),manual={steer:0,throttle:.2};
 d.finishLaneChange(1.3);
 assert(d.active);
 assert.equal(d.update(bundle(1.3),1.3,manual),manual);
 assert(d.active);assert.equal(d.status,'Reacquiring lanes');
 d.update(bundle(1.4),1.4,manual);assert(d.active);assert.equal(d.evidence.status,'visible');
});
test('deliberate lane-crossing handoff does not permit blind steering or stale camera continuation',()=>{
 const d=armed();d.finishLaneChange(1.3);const manual={steer:0,throttle:0};
 assert.equal(d.update(bundle(1.3),1.3,manual),manual);
 assert.equal(d.update(bundle(1.3),1.85,manual),manual);assert(!d.active);
});

test('AP2 brief fresh camera disagreement yields manual steering and never indefinitely hides disagreement',()=>{
 const lane={valid:true,confidence:.5,crossTrackNormalized:.02,headingNormalized:0,farLeft:{x:130,y:83},farRight:{x:190,y:83}};
 const make=()=>createVisionAssist({detector:(b)=>b.conflict?{valid:false,reason:'Forward cameras disagree'}:lane,reacquireConflict:true});
 const d=make(),manual={steer:0,throttle:.2};d.update({time:1},1,manual);d.update({time:1.1},1.1,manual);assert(d.engage());
 assert.equal(d.update({time:1.15,conflict:true},1.15,manual),manual);assert(d.active);
 assert.equal(d.update({time:1.2},1.2,manual),manual);assert(d.active);
 d.update({time:1.25},1.25,manual);assert(d.active);assert.equal(d.evidence.status,'visible');
 const e=make();e.update({time:1},1,manual);e.update({time:1.1},1.1,manual);assert(e.engage());e.update({time:1.15,conflict:true},1.15,manual);
 assert.equal(e.update({time:1.55,conflict:true},1.55,manual),manual);assert(!e.active);
});

test('partial lane evidence may sustain an engaged assist briefly but cannot engage from manual',()=>{
 const lane={valid:true,confidence:.6,crossTrackNormalized:0,headingNormalized:0,farLeft:{x:130,y:83},farRight:{x:190,y:83}};
 const d=createVisionAssist({detector:b=>({...lane,partial:b.partial})});
 d.update({time:1,partial:true},1,{});d.update({time:1.1,partial:true},1.1,{});assert(!d.engage());
 d.update({time:1.2},1.2,{});d.update({time:1.3},1.3,{});assert(d.engage());
 d.update({time:1.4,partial:true},1.4,{});assert(d.active);
});

test('AP2 mid-speed lookahead responds to measured upcoming curvature before lateral departure',async()=>{
 const {visionSteeringRequest}=await import('../src/vision-lane-assist.js');
 // Actual Q12 rain-night RGB lane fit on approach to the bend at 38 mph,
 // before tracking loss. These are measured image endpoints only.
 const lane={farLeft:{x:154.36068507157464,y:83},farRight:{x:200.79128851692843,y:83},left:{x:33.28536128152692,y:175},right:{x:299.75591000489106,y:175},crossTrackNormalized:-.10048494728604483,headingNormalized:.12442984477552717};
 const speed=16.97423386884158,legacy=visionSteeringRequest(lane,speed);
 const candidate=visionSteeringRequest(lane,speed,{ap2Lookahead:true});
 assert(Math.abs(legacy-.06442997198998096)<1e-9);
 assert(candidate>legacy+.035&&candidate<.35,'measured forward curvature must influence AP2 steering at medium speed');
});

test('optional AP2 steering corrects measured yaw-rate error only within fresh camera path authority',async()=>{
 const {visionSteeringRequest}=await import('../src/vision-lane-assist.js');
 const lane={valid:true,confidence:.65,farLeft:{x:154,y:83},farRight:{x:200,y:83},crossTrackNormalized:-.10,headingNormalized:.124};
 const speed=17,base=visionSteeringRequest(lane,speed,{ap2Lookahead:true});
 const under=visionSteeringRequest(lane,speed,{ap2Lookahead:true,yawRate:0});
 const over=visionSteeringRequest(lane,speed,{ap2Lookahead:true,yawRate:.25});
 assert(under>base);assert(over<base);assert(under-base<=.18);assert(base-over<=.18);
 assert.equal(visionSteeringRequest(lane,speed,{ap2Lookahead:true,yawRate:NaN}),base);
});
