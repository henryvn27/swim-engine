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
