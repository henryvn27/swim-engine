import test from 'node:test';
import assert from 'node:assert/strict';
import {auditMeasuredPublicSurface} from '../scripts/atlanta/audit-public-surface.mjs';

function plane(x0,x1,z0,z1,h){
 return {vertices:Float32Array.from([x0,h,z0,x1,h,z0,x0,h,z1,x1,h,z1]),indices:Uint32Array.from([0,2,1,1,2,3])};
}
function observed(){
 const rows=[];
 for(let x=0;x<12;x+=2)for(let z=0;z<12;z+=2)rows.push([x,z,0]);
 return rows;
}
const run=(opts={})=>auditMeasuredPublicSurface({observations:observed(),road:plane(-1,15,-1,15,0),land:plane(-1,15,-1,15,0),...opts});

test('coherent flat geometry with uniform absolute offset is a finding, not a smoothness pass',()=>{
 const r=run({road:plane(-1,15,-1,15,.65)});
 assert.equal(r.status,'finding');
 assert.equal(r.road.n,36);
 assert.ok(Math.abs(r.road.medianSigned-.65)<1e-6);
 assert.ok(r.road.slopeResidualP90<1e-6);
 assert.equal(r.clusters.length,1);
 assert.equal(r.clusters[0].sign,'high');
});
test('correct directly observed road is within diagnostic tolerance, not surveyed compliance',()=>{
 const r=run();
 assert.equal(r.status,'screened-no-coherent-offset');
 assert.equal(r.road.n,36);
 assert.equal(r.clusters.length,0);
});
test('source nodata and missing pavement cannot pass as grounded',()=>{
 const r=run({road:null,observations:[[0,0,null],[2,0,NaN],[4,0,0]],expectedSurface:()=> 'walk'});
 assert.equal(r.status,'insufficient-support');
 assert.equal(r.sourceInvalid,2);
 assert.equal(r.expectedMissing,1);
 assert.equal(r.walk.n,0);
});
test('stacked competing road decks and ambiguous road/walk overlaps are excluded',()=>{
 const low=plane(-1,15,-1,15,0), high=plane(-1,15,-1,15,9);
 const stacked={vertices:Float32Array.from([...low.vertices,...high.vertices]),indices:Uint32Array.from([...low.indices,...high.indices.map(i=>i+4)])};
 assert.equal(run({road:stacked}).unsupported.ambiguous,36);
 assert.equal(run({walk:low}).unsupported.ambiguous,36);
});
test('unsupported one-dimensional source and source grade break cannot form a coherent cluster',()=>{
 assert.equal(run({observations:[[0,0,0],[2,0,0],[4,0,0],[6,0,0]]}).status,'insufficient-support');
 let r=run({observations:observed().map(([x,z,h])=>[x,z,x%4?3:h])});
 assert.equal(r.status,'insufficient-support');
 assert.equal(r.clusters.length,0);
});
test('source-coherent low sidewalk beside high road exposes the offset at the actual interface',()=>{
 const r=run({road:plane(-1,5.5,-1,15,.6),walk:plane(5.5,15,-1,15,0)});
 assert.equal(r.boundaryPairs.length,6);
 assert.equal(r.status,'finding');
 assert.ok(r.boundaryPairs.every(p=>Math.abs(p.stepResidual-.6)<1e-6));
});
test('visual top and independently emitted contact top mismatch is flagged',()=>{
 const r=run({physical:plane(-1,15,-1,15,.8)});
 assert.equal(r.status,'finding');
 assert.equal(r.physicalMismatch,36);
});
test('opposite-signed offset samples do not pool into a false coherent cluster',()=>{
 const a=plane(-1,5.5,-1,15,.65),b=plane(5.5,15,-1,15,-.65);
 const r=run({road:{vertices:Float32Array.from([...a.vertices,...b.vertices]),indices:Uint32Array.from([...a.indices,...b.indices.map(i=>i+4)])}});
 // Each actual connected sign has evidence rather than cancellation/false unity.
 assert.equal(r.clusters.length,2);
 assert.deepEqual(r.clusters.map(c=>c.sign).sort(),['high','low']);
});
test('unreviewed junction geometry masks an otherwise plausible road',()=>{
 const r=run({unreviewedRoad:plane(-1,15,-1,15,0)});
 assert.equal(r.unsupported.ambiguous,36);
 assert.equal(r.status,'insufficient-support');
});
test('conflicting source levels are excluded, not averaged',()=>{
 const r=run({observations:[[0,0,0],[0,0,9],[2,0,0],[4,0,0]]});
 assert.equal(r.unsupported.sourceConflict,1);
 assert.equal(r.status,'insufficient-support');
});
test('a handful of contiguous valid cells cannot clear a mostly unsupported pavement sample',()=>{
 const rows=[[0,0,0],[2,0,0],[4,0,0],[0,2,0],[2,2,0],[4,2,0]];
 for(let i=0;i<20;i++)rows.push([12+i*4,6,0]);
 const r=run({observations:rows,road:plane(-1,100,-1,15,0)});
 assert.equal(r.stable,6);
 assert.equal(r.status,'insufficient-support');
});
