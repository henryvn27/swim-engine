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

// Independent reference to the exact pre-filter sample and existing coarse
// bucket semantics. Include skew/end-point/short/overlapping ribbons and
// touches: naive four-corner bounding-box rejection is not sufficient.
const ribbon=(a,b,c,d)=>({highway:'service',layer:0,vertices:[...a,...b,...c,...c,...b,...d]});
function referenceGrade(pieces,elev,x,z){
 const ramp=2.1,cell=32,lerp=(a,b,t)=>a+(b-a)*t;let best=null;
 for(const p of pieces){
  const a=p.vertices.slice(0,3),b=p.vertices.slice(3,6),c=p.vertices.slice(6,9),d=p.vertices.slice(15,18);
  const xs=[a[0],b[0],c[0],d[0]],zs=[a[2],b[2],c[2],d[2]],cx=Math.floor(x/cell),cz=Math.floor(z/cell);
  if(cx<Math.floor((Math.min(...xs)-ramp)/cell)||cx>Math.floor((Math.max(...xs)+ramp)/cell)||cz<Math.floor((Math.min(...zs)-ramp)/cell)||cz>Math.floor((Math.max(...zs)+ramp)/cell))continue;
  const u=a.map((n,i)=>(n+b[i])/2),v=c.map((n,i)=>(n+d[i])/2),dx=v[0]-u[0],dz=v[2]-u[2],ll=dx*dx+dz*dz;if(ll<1e-6)continue;
  const t=Math.max(0,Math.min(1,((x-u[0])*dx+(z-u[2])*dz)/ll)),X=lerp(u[0],v[0],t),Z=lerp(u[2],v[2],t),left=[lerp(a[0],c[0],t),lerp(a[2],c[2],t)],right=[lerp(b[0],d[0],t),lerp(b[2],d[2],t)],half=Math.hypot(right[0]-left[0],right[1]-left[1])/2;
  const lateral=Math.abs((x-X)*dz-(z-Z)*dx)/Math.sqrt(ll),along=Math.abs((x-X)*dx+(z-Z)*dz)/Math.sqrt(ll),dist=Math.hypot(Math.max(0,lateral-half),along);
  if(dist>ramp)continue;const s={dist,centerDistance:Math.hypot(x-X,z-Z),y:lerp(u[1],v[1],t)};
  if(!best||s.dist<best.dist-.0001||Math.abs(s.dist-best.dist)<.0001&&s.centerDistance<best.centerDistance)best=s;
 }
 const base=(elev(x,z)??0)-.2;if(!best)return{height:base,onRoad:false};
 const t=Math.max(0,Math.min(1,best.dist/ramp)),weight=1-t*t*(3-2*t);
 return{height:lerp(base,best.y-.006,weight),onRoad:best.dist<.001};
}
test('parking nearest broad phase preserves exact prior samples and order at skewed ribbon boundaries',()=>{
 const e=(x,z)=>Math.sin(x*.02)+Math.cos(z*.03),sets=[
  [ribbon([0,2,-2],[0,2,2],[20,4,-2],[20,4,2])],
  [ribbon([-5,1,-3],[2,2,2],[19,4,-1],[25,4,4]),ribbon([19,4,-1],[25,4,4],[30,6,8],[36,6,10])],
  [ribbon([-30,2,-4],[-25,2,6],[12,2,-4],[18,2,6]),ribbon([-30,6,-4],[-25,6,6],[12,6,-4],[18,6,6])],
  [ribbon([-31.9999,3,-33],[-32.0001,3,-27],[-12.0001,4,-33],[-11.9999,4,-27])],
  [ribbon([-4,2,0],[4,2,0],[-4,3,1],[4,3,1]),ribbon([-1,5,-5],[2,5,-4],[-1,4,7],[3,4,7])]
 ];
 for(const pieces of sets){
  const grade=mappedParkingGrade(pieces,e);
  for(let x=-52;x<52;x+=.5)for(let z=-40;z<40;z+=.5){const expected=referenceGrade(pieces,e,x,z);assert.equal(grade(x,z),expected.height);assert.equal(grade.onRoad(x,z),expected.onRoad);}
  for(const x of [-32,-31.99999,-2.1,-2.100000000001,0,2.1,31.99999999,32])for(const z of [-32,-6.1,-2.1,0,2.1,6.1,32]){const expected=referenceGrade(pieces,e,x,z);assert.equal(grade(x,z),expected.height);assert.equal(grade.onRoad(x,z),expected.onRoad);}
 }
});
