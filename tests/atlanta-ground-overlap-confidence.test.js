import test from 'node:test';
import assert from 'node:assert/strict';
import {auditGroundOverlap} from '../scripts/atlanta/audit-ground-overlap.mjs';
const rows=Array.from({length:9},(_,i)=>({x:2*(i%3),z:2*Math.floor(i/3),h:310,count:6,spread:.1}));
const grid={source:'same-public-B2',datum:'NAVD88',verticalOrigin:300,spacing:2,semantics:'bare-ground',allowance:0,observations:rows};
const run=opts=>auditGroundOverlap({first:grid,second:grid,screenBareLand:()=>true,publicBareLand:()=>true,emittedAt:()=>9,activeAt:()=>9,alternateAt:()=>10,...opts});

test('same-source public bare land and connected accurate alternative yields a diagnostic witness, not a grade change',()=>{
 const r=run();
 assert.equal(r.status,'public-overlap-witness');
 assert.equal(r.publicClusters.length,1);
 assert.equal(r.publicClusters[0].n,9);
 assert.equal(r.metrics.currentMedian,1);
 assert.equal(r.metrics.alternateMedian,0);
});
test('different source, datum, material semantics or intentional ground allowance preserve priority',()=>{
 for(const second of [{...grid,source:'different-lidar'},{...grid,datum:'ellipsoid'},{...grid,semantics:'lower-service-level'},{...grid,allowance:.15},{...grid,verticalOrigin:301}]){
  const r=run({second});assert.equal(r.status,'incompatible-source-semantics');assert.equal(r.publicClusters.length,0);
 }
});
test('unproven public context is exploratory only, never a public witness',()=>{
 const r=run({publicBareLand:()=>false});
 assert.equal(r.status,'public-context-unverified');
 assert.equal(r.publicClusters.length,0);
 assert.equal(r.exploratoryClusters[0].n,9);
});
test('non-bare land including pavement and building masks cannot admit overlap candidates',()=>{
 const r=run({screenBareLand:()=>false});
 assert.equal(r.status,'insufficient-support');
 assert.equal(r.rejected.geometry,9);
});
test('raw source disagreement, missing samples and low classified support are not averaged or extrapolated',()=>{
 const second={...grid,observations:rows.map((p,i)=>i===0?{...p,h:310.2}:i===1?{...p,h:null}:i===2?{...p,count:2}:i===3?{...p,spread:.8}:p)};
 const r=run({second});
 assert.equal(r.rejected.disagreement,1);
 assert.equal(r.rejected.invalid,1);
 assert.equal(r.rejected.sourceQuality,2);
 assert.equal(r.rejected.missing,3);
});
test('independently emitted geometry must match actual active field',()=>{
 const r=run({activeAt:()=>9.5});
 assert.equal(r.status,'insufficient-support');
 assert.equal(r.rejected.activeMismatch,9);
});
test('intentional equal allowance is included in both source target errors',()=>{
 const g={...grid,allowance:.15};
 const r=run({first:g,second:g,emittedAt:()=>8.85,activeAt:()=>8.85,alternateAt:()=>9.85});
 assert.ok(Math.abs(r.metrics.currentMedian-1)<1e-8);
 assert.ok(r.metrics.alternateMedian<1e-8);
});
test('one-dimensional improvement is not a coherent two-axis witness',()=>{
 const one={...grid,observations:rows.filter(p=>p.z===0)};
 const r=run({first:one,second:one});
 assert.equal(r.publicClusters.length,0);
});
test('report all eligible geometry predictions including worsening, no favorable-subset-only metric',()=>{
 const r=run({alternateAt:(x,z)=>x===4?7:10});
 assert.equal(r.metrics.n,9);
 assert.equal(r.metrics.worsened,3);
 assert.equal(r.metrics.alternateP90,3);
 assert.equal(r.publicClusters[0].n,6);
});
test('conflicting duplicate direct-cell observations are excluded',()=>{
 const r=run({second:{...grid,observations:[...rows,{...rows[0],h:311}]}});
 assert.equal(r.rejected.conflict,1);
 assert.equal(r.rejected.missing,1);
 assert.equal(r.metrics.n,8);
});
test('missing source count metadata and omitted public mask cannot create a positive',()=>{
 const unknown={...grid,observations:rows.map(({count,...p})=>p)};
 assert.equal(run({second:unknown}).rejected.sourceQuality,9);
 assert.equal(run({publicBareLand:undefined}).status,'public-context-unverified');
});
