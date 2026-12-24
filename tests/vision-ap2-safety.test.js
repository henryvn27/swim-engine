import {test} from 'node:test';import assert from 'node:assert/strict';
import {createAP2Safety} from '../src/vision-ap2-safety.js';
const control={throttle:.8,brake:0,steer:.1};
const tracked=(time,rangeM,rangeRateMps)=>({status:'tracked',time,lead:{rangeM,rangeRateMps,returnCount:3}});
const evidence=(time,offset)=>({status:'visible',sourceTime:time,lane:{confidence:.8,offsetNormalized:offset}});
test('simulated emergency braking independently overrides throttle only for a confirmed imminent in-path target',()=>{
 const s=createAP2Safety();
 for(const a of [undefined,{status:'clear',time:1},tracked(.5,8,-15),tracked(1,80,-3),tracked(1,10,1)]){const r=s.update({association:a,speed:20,now:1,control});assert.equal(r.control,control);assert(!r.emergency);}
 const r=s.update({association:tracked(1,12,-16),speed:20,now:1,control});
 assert(r.emergency);assert.equal(r.control.throttle,0);assert.equal(r.control.brake,1);assert.equal(r.control.steer,control.steer);
});
test('lane departure warning requires fresh widening offset, and does not steer or warn on an intentional lane change',()=>{
 const s=createAP2Safety();
 let r=s.update({evidence:evidence(1,.45),speed:20,now:1,control});assert(!r.departure);
 r=s.update({evidence:evidence(1.1,.74),speed:20,now:1.1,control});assert(r.departure);assert.equal(r.control,control);
 r=s.update({evidence:evidence(1.2,.8),speed:20,now:1.2,control,laneChangeRequested:true});assert(!r.departure);
 r=s.update({evidence:evidence(1.2,.8),speed:20,now:1.8,control});assert(!r.departure);
});

test('an emergency intervention does not chatter across adjacent fresh risk measurements',()=>{
 const s=createAP2Safety();
 assert(s.update({association:tracked(1,15,-12),speed:20,now:1,control}).emergency);
 assert(s.update({association:tracked(1.1,14,-6),speed:15,now:1.1,control}).emergency,'continue braking while range is short and still closing');
 assert(s.update({association:{status:'unresolved'},speed:15,now:1.2,control}).emergency,'brief missing observation does not abruptly reapply gas');
 assert(!s.update({association:tracked(1.3,13,-.3),speed:9,now:1.3,control}).emergency,'release once fresh relative speed is matched');
 assert(!s.update({association:{status:'unresolved'},speed:9,now:1.7,control}).emergency);
});

test('rapidly widening measured offset warns before the marking exits the image',()=>{
 const s=createAP2Safety();s.update({evidence:evidence(1,-.31),speed:14,now:1,control});
 const r=s.update({evidence:evidence(1.08,-.44),speed:14,now:1.08,control});assert(r.departure);assert.equal(r.control,control);
 assert(s.update({evidence:{status:'unavailable'},speed:14,now:1.15,control}).departure);
 assert(!s.update({evidence:{status:'unavailable'},speed:14,now:1.5,control}).departure);
});

test('game AEB holds an existing intervention through a short observation gap but not indefinitely',()=>{
 const s=createAP2Safety();
 assert(s.update({association:tracked(1,15,-12),speed:20,now:1,control}).emergency);
 assert(s.update({association:{status:'unresolved'},speed:15,now:1.30,control}).emergency);
 assert(!s.update({association:{status:'unresolved'},speed:15,now:1.40,control}).emergency);
 s.reset();
 assert(!s.update({association:tracked(1,15,-12),speed:20,now:1.30,control}).emergency,'stale input must never initiate braking');
 assert(s.update({association:tracked(2,15,-12),speed:20,now:2,control}).emergency);
 assert(!s.update({association:{status:'clear',time:2.1},speed:15,now:2.1,control}).emergency,'fresh clear path ends intervention');
});

test('real dashed-marking departure trace warns on successive fresh full detections despite moderate confidence',()=>{
 const samples=[[2.5166,-.242203663,.423900813],[2.5832,-.404749229,.317588894],[2.6499,-.585590661,.342572355]];
 const sample=([sourceTime,offsetNormalized,confidence],extra={})=>({status:'visible',sourceTime,lane:{offsetNormalized,confidence,...extra}});
 const run=(values,opts={})=>{const s=createAP2Safety();return values.map(v=>s.update({evidence:sample(v,opts.lane),speed:13.4,now:v[0],control,...opts.input}).departure);};
 assert(run(samples).some(Boolean),'the actual widening full boundary evidence should warn before any marking is lost');
 assert.deepEqual(run(samples,{lane:{partial:true}}),[false,false,false]);
 assert.deepEqual(run(samples,{input:{laneChangeRequested:true}}),[false,false,false]);
 assert.deepEqual(run(samples,{input:{activeSteering:true}}),[false,false,false]);
 assert.deepEqual(run(samples.map(([t,o])=>[t,o,.29])),[false,false,false]);
 assert.deepEqual(run(samples.map(([t,o,c])=>[t,-.24,c])),[false,false,false]);
 assert.deepEqual(run(samples.map(([t,o,c],i)=>[t,i%2?Math.abs(o):o,c])),[false,false,false]);
});
