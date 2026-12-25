import test from 'node:test';import assert from 'node:assert/strict';
import {buildReviewedCrosswalk}from '../src/atlanta-crosswalk-reach.js';
import {crosswalkStyle}from '../src/atlanta-crosswalk-style.js';
const x=1460.17,z=-625.84,control={id:'7693935595',point:[x,z],connected:true,tags:{highway:'crossing',crossing:'traffic_signals'}},style=crosswalkStyle(control);
const p=(a,b)=>[x+a,a*.07+b*.02,z+b];
const rectangle=(a,b,c,d)=>[...p(a,c),...p(b,c),...p(a,d),...p(a,d),...p(b,c),...p(b,d)];
const sample=s=>[p(s,-3.15),p(s,3.15)];
const request=over=>({control,junction:'69292799',roadWay:'44163840',layer:0,style,sample,vertices:rectangle(-3,3,-12,12),...over});
test('reviewed photographed endpoints limit widened paint, not the oversized fan; exact grade support',()=>{
 const result=buildReviewedCrosswalk(request({}));
 assert(result);assert.equal(result.spanSource,'fulton-2024-reviewed-corridor');assert(Math.abs(result.referenceWidth-10.70)<.002);
 assert(Math.abs(result.modelWidth-10)<.002);
 const values=result.vertices;let min=Infinity,max=-Infinity;
 for(let i=0;i<values.length;i+=3){const v=values.slice(i,i+3),a=v[0]-x,b=v[2]-z;min=Math.min(min,b);max=Math.max(max,b);assert(Math.abs(a)<=1.261);assert(Math.abs(v[1]-(a*.07+b*.02+.026))<1e-7);}
 assert(max-min>9&&max-min<10.01);assert(min>-5.82&&max<4.88);
});
test('incomplete corridor or tiny interior gap must preserve legacy width instead of clipped partial crosswalk',()=>{
 assert.equal(buildReviewedCrosswalk(request({vertices:rectangle(-2,2,-3.5,3.5)})),null);
 // All outer corners are supported, but an internal strip of missing road
 // intersects each border; convex intersection-area certification rejects.
 assert.equal(buildReviewedCrosswalk(request({vertices:[...rectangle(-2,2,-7,-.04),...rectangle(-2,2,.04,7)]})),null);
});
test('no arbitrary extrapolation across other roads, moved nodes or grade separated geometry',()=>{
 for(const over of [{roadWay:'other'},{junction:'other'},{layer:1},{elevated:true},{control:{...control,point:[x+2,z]}},{control:{...control,id:'7693935591'}},{style:{kind:'lines'}},{sample:s=>[p(-3.15,s),p(3.15,s)]}])assert.equal(buildReviewedCrosswalk(request(over)),null);
});
