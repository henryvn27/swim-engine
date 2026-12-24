import {test} from 'node:test';import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import fs from 'node:fs';
import {sampleForwardRadar} from '../src/vision-ap1-radar.js';
import {detectLanePair} from '../src/camera-lane-perception.js';
import {associateForwardLead,associateLaneChangeConflict,projectRadarFootprint} from '../src/vision-ap1-association.js';
await RAPIER.init();
const rgba=fs.readFileSync(new URL('./fixtures/tesla-camera/front-main-stationary.rgba',import.meta.url));
const lane=detectLanePair({rgba,width:320,height:180});
assert(lane.valid);
const ev={status:'visible',sourceTime:2,lane};
function setup(){const world=new RAPIER.World({x:0,y:0,z:0});const add=(x,z,speed=0)=>{const b=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x,.7,z));world.createCollider(RAPIER.ColliderDesc.cuboid(.95,.7,2.2),b);b.setLinvel({x:0,y:0,z:-speed},true);return b;};return {world,add};}
test('a real Rapier forward reflector within the camera-derived lane is associated',()=>{
 const {world,add}=setup();try{
  const ego=add(0,0,20);add(0,-23,10);add(3.7,-20,15);world.step();
  const packet=sampleForwardRadar(world,ego,{time:2}),r=associateForwardLead(packet,ev,2);
  assert.equal(r.status,'tracked',JSON.stringify({r,packet,lane:{farLeft:lane.farLeft,farRight:lane.farRight}}));assert(Math.abs(r.lead.rangeM-18.5)<2);assert(Math.abs(r.lead.rangeRateMps+10)<1);
 }finally{world.free();}
});
test('an adjacent-lane return alone does not become a false lead',()=>{
 const {world,add}=setup();try{
  const ego=add(0,0,20);add(3.7,-23,15);world.step();
  const r=associateForwardLead(sampleForwardRadar(world,ego,{time:2}),ev,2);assert.equal(r.status,'clear',JSON.stringify(r));
 }finally{world.free();}
});
test('stale or missing RGB evidence cannot assert a tracked lead',()=>{
 const packet={time:2,returns:[{rangeM:20,bearingDeg:0,rangeRateMps:-5}]};
 assert.equal(associateForwardLead(packet,ev,2.4).status,'unresolved');
 assert.equal(associateForwardLead(packet,{status:'unavailable'},2).status,'unresolved');
 assert.equal(projectRadarFootprint({rangeM:-1,bearingDeg:0}),null);
});

test('a single ambiguous in-lane echo is not falsely called a clear road',()=>{
 const r=associateForwardLead({time:2,returns:[{rangeM:20,bearingDeg:0,rangeRateMps:-2}]},ev,2);
 assert.equal(r.status,'unresolved');
});

test('lane-change conflict uses actual measured closing envelope without changing cruise ambiguity',()=>{
 const packet=returns=>({time:2,returns});const echo=(rangeM,rangeRateMps)=>({rangeM,rangeRateMps,bearingDeg:0});
 assert.equal(associateLaneChangeConflict(packet([echo(80,-2)]),ev,2,20).status,'clear');
 assert.equal(associateLaneChangeConflict(packet([echo(20,-2)]),ev,2,20).status,'unresolved');
 assert.equal(associateLaneChangeConflict(packet([echo(75,-15)]),ev,2,20).status,'unresolved');
 assert.equal(associateLaneChangeConflict(packet([echo(80,-2)]),ev,2.5,20).status,'unresolved');
 assert.equal(associateForwardLead(packet([echo(20,-2)]),ev,2).status,'unresolved');
});

test('a measured roomy moving target is followable, but a close or rapidly closing lead still blocks',()=>{
 const pixel=(x,z)=>{const f=160/Math.tan(Math.PI/6),p=-5*Math.PI/180,y=-1.45;const cy=y*Math.cos(p)-z*Math.sin(p),cz=-y*Math.sin(p)-z*Math.cos(p);return{x:160+f*x/-cz,y:90-f*cy/-cz}};
 const wide={status:'visible',sourceTime:2,lane:{farLeft:pixel(-1.85,80),farRight:pixel(1.85,80),left:pixel(-1.85,6),right:pixel(1.85,6),confidence:.9}};
 const packet=(range,rate)=>({time:2,returns:[{rangeM:range,bearingDeg:-.5,rangeRateMps:rate},{rangeM:range,bearingDeg:.5,rangeRateMps:rate}]});
 assert.equal(associateLaneChangeConflict(packet(62,-6.25),wide,2,24).status,'followable');
 assert.equal(associateLaneChangeConflict(packet(30,-6),wide,2,24).status,'occupied');
 assert.equal(associateLaneChangeConflict(packet(62,-16),wide,2,24).status,'occupied');
 assert.equal(associateLaneChangeConflict(packet(62,-6.25),wide,2,24,{followingSeconds:3}).status,'occupied');
});

test('actual distant edge-echo replay can cautiously finish an already-started lane change, not certify a clear gap',()=>{
 const d=JSON.parse(fs.readFileSync(new URL('./fixtures/tesla-camera/ap1-lane-wall-51.json',import.meta.url)));
 const result=associateLaneChangeConflict(d.radar,d.evidence,d.radar.time,d.speed);
 assert.equal(result.status,'caution');
 assert.equal(associateLaneChangeConflict({time:2,returns:[{rangeM:20,bearingDeg:0,rangeRateMps:-2}]},ev,2,20).status,'unresolved');
 assert.equal(associateLaneChangeConflict({time:2,returns:[{rangeM:75,bearingDeg:0,rangeRateMps:-15}]},ev,2,20).status,'unresolved');
});

test('remote exterior echo with no other uncertain return is caution, never a clear lane-change gap',()=>{
 const d=JSON.parse(fs.readFileSync(new URL('./fixtures/tesla-camera/ap1-remote-only-wall-43.json',import.meta.url)));
 assert.equal(associateLaneChangeConflict(d.radar,d.evidence,d.radar.time,d.speed).status,'caution');
 const close={bearingDeg:8,rangeM:20,rangeRateMps:-9};
 assert.equal(associateLaneChangeConflict({...d.radar,returns:[...d.radar.returns,close]},d.evidence,d.radar.time,d.speed).status,'unresolved');
 assert.equal(associateLaneChangeConflict(d.radar,d.evidence,d.radar.time+.3,d.speed).status,'unresolved');
});

test('mid-merge replay: coherent longitudinal stationary exterior returns permit caution, not gap certification',()=>{
 for(const seed of [13,93]){
  const d=JSON.parse(fs.readFileSync(new URL('./fixtures/tesla-camera/ap1-wall-midmerge-'+seed+'.json',import.meta.url)));
  assert.equal(associateLaneChangeConflict(d.radar,d.evidence,d.now,d.speed).status,'caution',String(seed));
  // A separate close in-lane stationary reflector remains unresolved/occupied.
  const l=d.evidence.lane,y=90,at=(a,b)=>a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y);
  const x=(at(l.farLeft,l.left)+at(l.farRight,l.right))/2;
  const bearing=Math.atan((x-160)/(160/Math.tan(Math.PI/6)))*180/Math.PI;
  const stop={bearingDeg:bearing,rangeM:14,rangeRateMps:-d.speed};
  const blocked=associateLaneChangeConflict({...d.radar,returns:[...d.radar.returns,stop]},d.evidence,d.now,d.speed);
  assert.ok(['unresolved','occupied'].includes(blocked.status),JSON.stringify(blocked));
  assert.equal(associateLaneChangeConflict(d.radar,d.evidence,d.now+.4,d.speed).status,'unresolved');
 }
});

test('far fast-closing ambiguous returns do not force mid-merge handoff but require stronger slowing',()=>{
 for(const seed of [7,13,93,'slow-93']){
  const d=JSON.parse(fs.readFileSync(new URL('./fixtures/tesla-camera/ap1-far-ambiguous-'+seed+'.json',import.meta.url)));
  const r=associateLaneChangeConflict(d.radar,d.evidence,d.now,d.speed);
  assert.equal(r.status,'caution',String(seed));assert.equal(r.reason,'Distant closing echo');
 }
 // An actual nearer ambiguous reflector does not become permissive.
 assert.equal(associateLaneChangeConflict({time:2,returns:[{rangeM:75,bearingDeg:0,rangeRateMps:-15}]},ev,2,20).status,'unresolved');
});

test('near-center finishing permits braking for remaining remote stationary uncertainty, not a new merge',()=>{
 const d=JSON.parse(fs.readFileSync(new URL('./fixtures/tesla-camera/ap1-far-ambiguous-center-93.json',import.meta.url)));
 assert.equal(associateLaneChangeConflict(d.radar,d.evidence,d.now,d.speed).status,'unresolved');
 assert.equal(associateLaneChangeConflict(d.radar,d.evidence,d.now,d.speed,{finishCentering:true}).reason,'Distant closing echo');
 const closer={bearingDeg:1,rangeM:20,rangeRateMps:-d.speed};
 const r=associateLaneChangeConflict({...d.radar,returns:[...d.radar.returns,closer]},d.evidence,d.now,d.speed,{finishCentering:true});
 assert.ok(['unresolved','occupied'].includes(r.status),JSON.stringify(r));
});

test('actual right-crossing replay with a coherent exterior surface and a distant moving boundary return slows without certifying a gap',()=>{
 const d=JSON.parse(fs.readFileSync(new URL('./fixtures/tesla-camera/ap1-right-boundary-93.json',import.meta.url)));
 const r=associateLaneChangeConflict(d.radar,d.evidence,d.now,d.speed);
 assert.equal(r.status,'caution');assert.equal(r.reason,'Distant closing echo');
 // A real close in-lane return still blocks; no stale packet can grant caution.
 const close={bearingDeg:0,rangeM:14,rangeRateMps:-d.speed};
 const blocked=associateLaneChangeConflict({...d.radar,returns:[...d.radar.returns,close]},d.evidence,d.now,d.speed);
 assert.ok(['unresolved','occupied'].includes(blocked.status),JSON.stringify(blocked));
 for(const changes of [{rangeM:32},{rangeRateMps:-12},{rangeRateMps:-d.speed}]){
  const radar={...d.radar,returns:d.radar.returns.map(r=>[2,3].includes(r.bearingDeg)?{...r,...changes}:r)};
  const denied=associateLaneChangeConflict(radar,d.evidence,d.now,d.speed);
  assert.ok(['unresolved','occupied'].includes(denied.status),JSON.stringify({changes,denied}));
 }
 assert.equal(associateLaneChangeConflict(d.radar,d.evidence,d.now+.3,d.speed).status,'unresolved');
});
