import test from 'node:test';import assert from 'node:assert/strict';
import {siteAdjustedElevation,foundationVertices,varsityRetainingWall,landmarkBaseHeight} from '../src/atlanta-site-grades.js';
test('Varsity apron is supported without raising the adjacent freeway or unrelated terrain',()=>{
 const raw=(x,z)=>x<-225?-5:0,e=siteAdjustedElevation(raw);
 assert.equal(e(-240,-2500),-5);assert.equal(e(-190,-2450),0);
 assert.ok(e(-230,-2500)>-1.1);assert.ok(Math.abs(e(-190,-2477)+.3)<.1);
 assert.ok(varsityRetainingWall(raw,e).length>0);
});
test('foundation follows irregular terrain below a level building floor, not floating panels',()=>{
 const ring=[[0,0],[12,0],[12,12],[0,12],[0,0]],e=x=>x/4;
 const v=foundationVertices(ring,3,e);assert.ok(v.length>100);
 for(let i=0;i<v.length;i+=3)assert.ok(v[i+1]<=3);
 assert.ok(v.some((n,i)=>i%3===1&&n<0));
});
test('Varsity main floor samples public front entrance, not centroid on slope',()=>{const e=(x,z)=>z;assert.equal(landmarkBaseHeight('38977297',{x:-190,z:-2520},e),-2479);});
test('lilli Midtown floor samples the reference public west grade rather than the slope at its footprint centroid',()=>{
 const e=(x,z)=>x*.03+z*.02;
 assert.equal(landmarkBaseHeight('886041059',{x:261,z:-2725},e),e(238,-2724));
});
test('Crest base anchors to the measured public east street approach, not a lower footprint center',()=>{
 const e=(x,z)=>x*.025+z*.012;
 assert.equal(landmarkBaseHeight('234938416',{x:169,z:-2788},e),e(217,-2775));
});
test('Circa terrace base uses the coarse elevation calibrated to measured public approach',()=>{
 const e=(x,z)=>x*.025+z*.012;
 assert.equal(landmarkBaseHeight('234938418',{x:183,z:-2918},e),e(232,-2915));
 assert.equal(landmarkBaseHeight('1300601309',{x:165,z:-2864},e),e(234,-2857));
 assert.equal(landmarkBaseHeight('234938413',{x:173,z:-2833},e),e(234,-2833));
});
