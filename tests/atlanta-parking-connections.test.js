import test from 'node:test';import assert from 'node:assert/strict';
import {mappedParkingGrade} from '../src/atlanta-parking-connections.js';
import {parkingGroundMesh} from '../src/atlanta-parking-surface.js';
import {meshHeightNear} from '../src/atlanta-physical-region.js';
const service={highway:'service',layer:0,vertices:[-2,1,0,2,1,0,-2,2,12,-2,2,12,2,1,0,2,2,12]};
test('surface parking grade anchors to real service ribbon then blends back to terrain',()=>{
 const grade=mappedParkingGrade([service,{...service,layer:1,vertices:service.vertices.map((v,i)=>i%3===1?v+5:v)}],()=>0);
 assert.ok(Math.abs(grade(0,6)-1.494)<1e-6);assert.equal(grade(6,6),-.2);assert.ok(grade(3,6)<1.494&&grade(3,6)>-.2);
 const f={tags:{parking:'surface'},polygons:[{outer:[[-9,-3],[9,-3],[9,15],[-9,15],[-9,-3]]}]};
 const mesh=parkingGroundMesh([f],()=>0,0,0,40,{lotGrade:()=>grade});
 assert.ok(Math.abs(meshHeightNear([mesh],0,6,1.5)-1.494)<.035);
});
