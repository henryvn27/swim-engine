import test from 'node:test';
import assert from 'node:assert/strict';
import {createParkingRowRefinement} from '../src/vision-ap2-parking-row-refinement.js';
// Real Chromium seed43 short-skew baseline snapshot at t2.833s.
// Two actual rendered camera paint orientations exposed the false row
// reference. Controller-local pose heading was +.006rad despite actual
// gyro orientation corresponding to +.109rad relative to row.
test('recorded dual-camera disagreement reorients the incorrectly locked row',()=>{
 const r=createParkingRowRefinement();
 const input={now:4.49,heading:-.040797,reference:-.046797,scanStartedAt:1.5,travel:3.797697,
  cameraEvidence:[{id:'left-pillar',time:4.3399,rowAngle:.11179352626927223,rowPaintCount:1},{id:'left-repeater',time:4.4733,rowAngle:.11111271061667313,rowPaintCount:2}]};
 const result=r.update(input);
 assert(result);assert.equal(result.source,'camera');assert(Math.abs(result.reference+.15225)<.003);assert(Math.abs(result.delta+.10545)<.003);
});
test('a transient misleading camera view, stale observations or duplicate timestamps cannot rotate the row',()=>{
 const r=createParkingRowRefinement(),base={now:3,heading:.12,reference:.12,scanStartedAt:1,travel:2};
 for(const t of [2.8,2.9,3])assert.equal(r.update({...base,cameraEvidence:[{id:'left-pillar',time:t,rowAngle:.26,rowPaintCount:2}]}),null);
 assert.equal(r.update({...base,cameraEvidence:[{id:'left-pillar',time:1.9,rowAngle:.1,rowPaintCount:3},{id:'left-repeater',time:2,rowAngle:.1,rowPaintCount:3}]}),null);
});
test('row correction needs repeated consistent actual echoes with fresh paint and changing ego position',()=>{
 const r=createParkingRowRefinement();
 const step=(now,travel,paint=true,angle=-.14)=>r.update({now,heading:-.26,reference:-.26,scanStartedAt:1,travel,sonarAngle:angle,sonarTime:now,
  cameraEvidence:paint?[{id:'left-pillar',time:now-.03,rowAngle:-.28,rowPaintCount:1}]:[]});
 assert.equal(step(2,3,false),null);assert.equal(step(2.15,3,false),null);
 assert.equal(step(2.30,3),null);assert.equal(step(2.45,3.10),null);
 const result=step(2.60,3.24);assert(result);assert.equal(result.source,'camera+sonar');assert(Math.abs(result.reference+.12)<.001);
});

// Actual rendered seed1 white-neighbor regression: the false reference
// remained +.123rad in local gyro coordinates, but successive independent
// painted-camera observations at t2.90–3.20s saw the true row +.236–.253rad.
// Require multiple independent fresh views before accepting this larger
// correction, rather than refusing a valid correction or chasing one frame.
test('large measured row correction needs repeated agreeing independent cameras',()=>{
 const r=createParkingRowRefinement(),base={reference:.1228,scanStartedAt:1.5,travel:3};
 const first=r.update({...base,now:3.76,heading:.0956,cameraEvidence:[
  {id:'left-pillar',time:3.6063,rowAngle:.2357,rowPaintCount:1},
  {id:'left-repeater',time:3.7397,rowAngle:.2446,rowPaintCount:3}
 ]});
 assert.equal(first,null);
 const result=r.update({...base,now:3.90,heading:.1005,cameraEvidence:[
  {id:'left-pillar',time:3.873,rowAngle:.2451,rowPaintCount:3},
  {id:'left-repeater',time:3.7397,rowAngle:.2446,rowPaintCount:3}
 ]});
 assert(result);assert.equal(result.source,'camera');assert(Math.abs(result.reference+.145)<.015);assert(Math.abs(result.delta+.268)<.015);
});
import {hasParkingRowSupport} from '../src/vision-ap2-parking-row-refinement.js';
test('actual late lost-row camera trace cannot grant continued scan authority',()=>{
 const evidence=[{id:'left-pillar',time:6.9,rowAngle:.576,rowPaintCount:1,rowParallel:false,rowDominant:false,lateralPaint:[]},{id:'left-repeater',time:7,rowAngle:-.628,rowPaintCount:1,rowParallel:false,rowDominant:false,lateralPaint:[]}];
 assert.equal(hasParkingRowSupport({now:7.1,cameraEvidence:evidence,sideDistance:null}),false);
 assert.equal(hasParkingRowSupport({now:7.1,cameraEvidence:evidence,sideDistance:3.2}),true);
 assert.equal(hasParkingRowSupport({now:7.1,cameraEvidence:[{time:7,rowPaintCount:2,rowParallel:true}]}),true);
 assert.equal(hasParkingRowSupport({now:7.1,cameraEvidence:[{time:6,rowPaintCount:2,rowParallel:true}]}),false);
});

// Actual seed1 second observation after an initial partial reframe:
// both real cameras see the residual misalignment while the local
// reference remains ~0.09rad rotated from the physical painted row.
test('a newer independently corroborated paint observation corrects a residual row-reference error',()=>{
 const r=createParkingRowRefinement();
 const result=r.update({now:5.15,heading:-.2022,reference:-.0599,scanStartedAt:1.5,travel:3.4,cameraEvidence:[
  {id:'left-pillar',time:5.0018,rowAngle:-.0638,rowPaintCount:3},{id:'left-repeater',time:5.1351,rowAngle:-.0554,rowPaintCount:3}
 ]});
 assert(result);assert.equal(result.source,'camera');assert(Math.abs(result.delta+.0827)<.008);
});
test('repeated side echoes cannot override an independently agreeing actual camera row',()=>{
 const r=createParkingRowRefinement(),step=(now,travel,cam=[])=>r.update({now,heading:0,reference:.10,scanStartedAt:1,travel,sonarAngle:-.10,sonarTime:now,cameraEvidence:cam});
 // A side vehicle's curved surfaces yield a repeatable but biased echo;
 // camera row candidates are deliberately too weak to choose yet.
 assert.equal(step(2,1,[{id:'left-pillar',time:1.99,rowAngle:-.02,rowPaintCount:1}]),null);
 assert.equal(step(2.15,1.12,[{id:'left-pillar',time:2.14,rowAngle:-.02,rowPaintCount:1}]),null);
 const result=step(2.3,1.25,[{id:'left-pillar',time:2.18,rowAngle:0,rowPaintCount:2},{id:'left-repeater',time:2.29,rowAngle:0,rowPaintCount:2}]);
 assert(result);assert.equal(result.source,'camera');assert(Math.abs(result.reference)<.001);
});
