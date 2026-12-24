import {test} from 'node:test';import assert from 'node:assert/strict';
import {leadCruiseLimit} from '../src/vision-ap1-follow.js';import {createSpeedCruise} from '../src/vision-speed-cruise.js';
const tracked=(rangeM,rangeRateMps)=>({status:'tracked',time:3,lead:{rangeM,rangeRateMps}});
test('closed-course following cap drops below selected target and stale radar does not accelerate',()=>{
 const cruise=createSpeedCruise({initialMph:65});cruise.engage();
 const close=leadCruiseLimit(tracked(12,-4),15,3);
 assert(close.targetLimitMph<15*2.237);
 const cmd=cruise.update(15,{},1/60,close);assert.equal(cmd.throttle,0);assert(cmd.brake>0);assert.equal(cruise.targetMph,65);
 const stale=cruise.update(10,{},1/60,leadCruiseLimit(tracked(20,0),10,4));assert.equal(stale.throttle,0);assert(stale.brake>0);
});
test('manual gas overrides while armed; brake cancels',()=>{
 const cruise=createSpeedCruise();cruise.engage();
 const wait={waitingForLead:true};assert.equal(cruise.update(2,{throttle:.5},1/60,wait).throttle,.5);
 assert.equal(cruise.update(2,{brake:1},1/60,wait).brake,1);assert.equal(cruise.active,false);
});
test('tracked lead cap remains set-speed ceiling; small overspeed can coast on regen',()=>{
 const cruise=createSpeedCruise({initialMph:25});cruise.engage();
 const options=leadCruiseLimit(tracked(50,8),11.5,3,25);
 const cmd=cruise.update(11.5,{},1/60,options);assert.equal(cmd.throttle,0);assert.equal(cmd.brake,0);
 assert.equal(cruise.targetMph,25);
});

test('clear lane or distant lead permits the selected speed, uncertain tracking does not',()=>{
 const clear=leadCruiseLimit({status:'clear',time:3},15,3,65);assert(!clear.waitingForLead);assert.equal(clear.targetLimitMph,undefined);
 const distant=leadCruiseLimit(tracked(110,-1),25,3,65);assert.equal(distant.targetLimitMph,undefined);
 const unknown=leadCruiseLimit({status:'unresolved',time:3},15,3,65);assert.equal(unknown.waitingForLead,true);
});

test('AP1 following distance 1–7 changes the measured gap without changing the set speed',()=>{
 const lead=tracked(35,0),speed=22;
 const close=leadCruiseLimit(lead,speed,3,65,1),far=leadCruiseLimit(lead,speed,3,65,7);
 assert((close.targetLimitMph??65)>(far.targetLimitMph??65));
 assert.equal(leadCruiseLimit({status:'clear',time:3},speed,3,65,7).targetLimitMph,undefined);
});

test('a stationary, tracked lead closes into a standstill hold and releases when it moves',()=>{
 const c=createSpeedCruise({initialMph:45});c.engage();
 const stopped=leadCruiseLimit(tracked(10,-.6),.6,3,45,3);assert.equal(stopped.targetLimitMph,0);assert.equal(stopped.hold,true);
 const command=c.update(.6,{},1/60,stopped);assert.equal(command.throttle,0);assert(command.brake>=.12);
 assert(c.update(0,{},1/60,leadCruiseLimit(tracked(10,0),0,3,45,3)).brake>=.12);
 const moved=leadCruiseLimit(tracked(12,2),0,3,45,3);assert(!moved.hold);assert(moved.targetLimitMph>0);
});

test('brief clear or unresolved packets after a stopped lead do not release the hold',async()=>{
 const {createLeadCruiseGuard}=await import('../src/vision-ap1-follow.js');const guard=createLeadCruiseGuard();
 const lead={status:'tracked',time:3,lead:{rangeM:9,rangeRateMps:0}};assert(guard.update(lead,0,3,45,3).hold);
 assert(guard.update({status:'clear',time:3.1},0,3.1,45,3).hold);
 assert(guard.update({status:'unresolved',time:3.2},0,3.2,45,3).hold);
 assert(guard.update({status:'clear',time:3.3},0,3.3,45,3).hold);
 assert(guard.update({status:'clear',time:3.5},0,3.5,45,3).hold);
 const clear=guard.update({status:'clear',time:3.85},0,3.85,45,3);assert(!clear.hold&&!clear.waitingForLead);assert.equal(clear.targetLimitMph,undefined);
});
test('brief ambiguity after motion caps the old limit without adding acceleration',async()=>{
 const {createLeadCruiseGuard}=await import('../src/vision-ap1-follow.js');const guard=createLeadCruiseGuard();const lead={status:'tracked',time:3,lead:{rangeM:25,rangeRateMps:-2}};
 const old=guard.update(lead,20,3,65,3);const brief=guard.update({status:'unresolved',time:3.1},20,3.1,65,3);assert(brief.preventAcceleration);assert(brief.targetLimitMph<=old.targetLimitMph);assert.equal(guard.update({status:'unresolved',time:3.6},20,3.6,65,3).waitingForLead,true);
});

test('urgent closing on a measured stationary lead requests stronger immediate braking',()=>{
 const options=leadCruiseLimit(tracked(43,-22),22,3,65,3);assert(options.urgentBrake);const c=createSpeedCruise({initialMph:65});c.engage();const out=c.update(22,{},1/60,options);assert.equal(out.throttle,0);assert(out.brake>.75);
});
