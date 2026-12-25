import test from 'node:test';
import assert from 'node:assert/strict';
import {createDirectSourceTriangles,auditSourceTriangleCoverage,auditTerminalSection,auditMeasuredJunctionComponent} from '../scripts/atlanta/audit-junction-source-area.mjs';

const square=(h=0,x0=0,x1=2,z0=0,z1=2)=>[x0,h,z0,x1,h,z0,x0,h,z1,x1,h,z0,x1,h,z1,x0,h,z1];
const source=(rows=[[0,0,0],[2,0,0],[0,2,0],[2,2,0]])=>createDirectSourceTriangles({observations:rows,x0:0,z0:0,spacing:2});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);

test('exact supported area, affine error and observed slope on a complete source cell',()=>{
 const r=auditSourceTriangleCoverage(square(.6),source());
 near(r.totalArea,4);near(r.supportedArea,4);near(r.meanSignedError,.6);near(r.maxAbsoluteError,.6);assert.equal(r.fullSupport,true);
});
test('missing one corner excludes exactly one source triangle, not the whole cell or an extrapolated cell',()=>{
 const r=auditSourceTriangleCoverage(square(),source([[0,0,0],[2,0,0],[0,2,0]]));
 near(r.supportedArea,2);near(r.unsupportedArea,2);assert.equal(r.fullSupport,false);
});
test('geometry spanning unsupported adjacent cells cannot claim support',()=>{
 const r=auditSourceTriangleCoverage(square(0,0,4),source());
 near(r.totalArea,8);near(r.supportedArea,4);assert.equal(r.fullSupport,false);
});
test('a steep source triangle and conflicting duplicate source levels are not support',()=>{
 const steep=source([[0,0,0],[2,0,4],[0,2,0],[2,2,4]]);
 near(auditSourceTriangleCoverage(square(),steep).supportedArea,0);
 const conflict=source([[0,0,0],[0,0,8],[2,0,0],[0,2,0],[2,2,0]]);
 near(auditSourceTriangleCoverage(square(),conflict).supportedArea,2);
});
test('terminal through a missing source triangle is not eligible even when another part is fully covered',()=>{
 const s=source([[0,0,0],[2,0,0],[0,2,0]]);
 const t=auditTerminalSection([[0,0,0],[2,0,2]],s);
 near(t.supportedLength,Math.sqrt(2));assert.equal(t.fullSupport,false);assert.equal(t.compatible,false);
});
test('fully measured but high unchanged terminal is incompatible',()=>{
 const t=auditTerminalSection([[0,.3,0],[2,.3,2]],source());
 near(t.supportedLength,Math.sqrt(8));near(t.maxAbsoluteError,.3);assert.equal(t.fullSupport,true);assert.equal(t.compatible,false);
});
test('diagonal shared source triangle boundary does not double count terminal coverage',()=>{
 const t=auditTerminalSection([[0,0,2],[2,0,0]],source());
 near(t.supportedLength,Math.sqrt(8));assert.equal(t.compatible,true);
});
test('whole-junction admission requires every requested component and terminal',()=>{
 const src=source();
 const good=auditMeasuredJunctionComponent({source:src,parts:{junction:square(),west:square()},terminals:{west:[[0,0,0],[2,0,0]]}});
 assert.equal(good.eligible,true);
 const bad=auditMeasuredJunctionComponent({source:src,parts:{junction:square(),east:square(0,2,4)},terminals:{west:[[0,.4,0],[2,.4,0]]}});
 assert.equal(bad.eligible,false);assert.deepEqual(bad.unsupportedParts,['east']);assert.deepEqual(bad.incompatibleTerminals,['west']);
 assert.equal(auditMeasuredJunctionComponent({source:src,parts:{junction:square()},terminals:{}}).eligible,false);
});
test('required inventories cannot silently omit an unobserved approach or terminal',()=>{
 const r=auditMeasuredJunctionComponent({source:source(),parts:{junction:square()},terminals:{west:[[0,0,0],[2,0,0]]},requiredParts:['junction','east'],requiredTerminals:['west','east']});
 assert.equal(r.eligible,false);assert.deepEqual(r.unsupportedParts,['east']);assert.deepEqual(r.incompatibleTerminals,['east']);
});
