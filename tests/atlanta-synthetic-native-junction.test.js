import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {PhysicalRegion,meshHeightNear} from '../src/atlanta-physical-region.js';
import {makeSyntheticNativeSources,makeSyntheticOrdinaryComponent,fitSyntheticOrdinaryComponent,syntheticRegionView} from '../scripts/atlanta/prototype-native-junction.mjs';

const near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<=t,`${a} != ${b}`);

test('fully supported synthetic native field fits entire four-arm junction, preserving exact quad/plan and all shared mouth/curb edges',()=>{
 const component=makeSyntheticOrdinaryComponent(),source=makeSyntheticNativeSources(),before=JSON.stringify(component),fit=fitSyntheticOrdinaryComponent(component,source);
 assert.equal(fit.eligible,true);assert.equal(JSON.stringify(component),before,'no mutation of prior geometry');
 assert.equal(fit.arms.length,4);
 for(const arm of fit.arms){assert.equal(arm.pieces.length,8);assert.ok(arm.pieces.every(p=>p.vertices.length===18));}
 assert.equal(fit.sharedMouths,4);assert.equal(fit.unmatchedCurbEdges,0);
 assert.ok(fit.oldRoadMeanError>.2);assert.ok(fit.maxTargetError<1e-6);
 assert.equal(fit.planUnchanged,true);near(fit.topResults.road.totalArea,265.6);near(fit.topResults.walk.totalArea,166.4);near(fit.topResults.land.totalArea,44);
});
test('missing native source cell prevents complete junction support',()=>{
 const fit=fitSyntheticOrdinaryComponent(makeSyntheticOrdinaryComponent(),makeSyntheticNativeSources({hole:true}));
 assert.equal(fit.eligible,false);assert.equal(fit.reason,'source-or-terminal-gate');assert.ok(fit.gates.road.unsupportedParts.includes('junction'));
});
test('incompatible unchanged outer cross-section rejects the entire patch',()=>{
 const fit=fitSyntheticOrdinaryComponent(makeSyntheticOrdinaryComponent({terminalError:.25}),makeSyntheticNativeSources());
 assert.equal(fit.eligible,false);assert.ok(fit.gates.road.incompatibleTerminals.length>0);
});
test('compatible small terminal difference retains unchanged outer cross-section exactly',()=>{
 const old=makeSyntheticOrdinaryComponent({terminalError:.03}),fit=fitSyntheticOrdinaryComponent(old,makeSyntheticNativeSources());
 assert.equal(fit.eligible,true);near(fit.maxTargetError,.03);
 const oldArm=old.arms[3],newArm=fit.arms[3],oldV=oldArm.pieces.at(-1).vertices,newV=newArm.pieces.at(-1).vertices;
 assert.deepEqual(newV.slice(6,9),oldV.slice(6,9));assert.deepEqual(newV.slice(15,18),oldV.slice(15,18));
});
test('nonrepresentable supported transverse variation cannot be hidden by changing the road strip contract',()=>{
 const fit=fitSyntheticOrdinaryComponent(makeSyntheticOrdinaryComponent(),makeSyntheticNativeSources({interiorRipple:true}));
 assert.equal(fit.eligible,false);assert.equal(fit.reason,'resolved-geometry-residual');
});
test('unreviewed other-layer member cannot enter ordinary same-level patch',()=>{
 const fit=fitSyntheticOrdinaryComponent(makeSyntheticOrdinaryComponent({protectedArm:true}),makeSyntheticNativeSources());
 assert.equal(fit.eligible,false);assert.equal(fit.reason,'protected-layer');
});
test('two independent region clipping windows retain exact source height and actual Rapier collision across shared handoff',async()=>{
 const a=syntheticRegionView(fitSyntheticOrdinaryComponent(makeSyntheticOrdinaryComponent(),makeSyntheticNativeSources()),[-8,0],15);
 const b=syntheticRegionView(fitSyntheticOrdinaryComponent(makeSyntheticOrdinaryComponent(),makeSyntheticNativeSources()),[8,0],15);
 assert.notDeepEqual(a.bounds,b.bounds);assert.equal(a.patchHash,b.patchHash);assert.notDeepEqual(a.ground[0].vertices,b.ground[0].vertices);
 const worlds=[],visuals=[];await RAPIER.init();
 try{
  for(const region of [a,b]){
   const world=new RAPIER.World({x:0,y:0,z:0});worlds.push(world);
   for(const m of region.colliderGround)world.createCollider(RAPIER.ColliderDesc.trimesh(m.vertices,m.indices));
   world.step();
   assert.equal(region.visualHash,region.collisionHash);
   const visible=new THREE.Group();
   for(const m of region.ground){const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(m.vertices,3));geometry.setIndex(new THREE.BufferAttribute(m.indices,1));visible.add(new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide})));}visible.updateMatrixWorld(true);visuals.push(visible);

  }
  for(const [x,z,offset] of [[-5,0,0],[0,0,0],[5,0,0],[0,5,0],[-5,4.1,.12],[5,4.1,.12],[6.5,6.5,.12],[0,-5,0]]){
   const target=.02*x+.012*z+offset;
   for(let i=0;i<2;i++){
    const r=[a,b][i],cpu=meshHeightNear(r.ground,x,z,target,1);near(cpu,target,2e-5);
    const hit=worlds[i].castRay(new RAPIER.Ray({x,y:4,z},{x:0,y:-1,z:0}),8,true);
    assert.ok(hit);near(4-hit.timeOfImpact,cpu,2e-5);
   }
  }
  let rays=0,maxRayDelta=0,maxSourceDelta=0,handoffMax=0;
  for(let x=-6.75;x<=6.75;x+=1)for(let z=-11.75;z<=11.75;z+=1){
   const X=Math.abs(x),Z=Math.abs(z),road=X<=4&&Z<=4||X<=3.15&&Z<=12||Z<=3.15&&X<=12,
    walk=!road&&(X>=3.15&&X<=6&&Z>=4||X>=6&&X<=12&&Z>=3.15&&Z<=6||X>=4&&X<=6&&Z>=3.15&&Z<=4),
    land=!road&&!walk&&(X>=6&&X<=7&&Z>=6||X>=7&&X<=12&&Z>=6&&Z<=7);
   if(!road&&!walk&&!land)continue;
   const target=.02*x+.012*z+(road?0:.12),origin=new THREE.Vector3(x,4,z),direction=new THREE.Vector3(0,-1,0);
   for(let i=0;i<2;i++){
    const visible=new THREE.Raycaster(origin,direction,0,8).intersectObject(visuals[i],true)[0];
    const hit=worlds[i].castRay(new RAPIER.Ray(origin,direction),8,true);
    assert.ok(visible&&hit);near(4-visible.distance,target,2e-5);near(hit.timeOfImpact,visible.distance,2e-5);maxRayDelta=Math.max(maxRayDelta,Math.abs(hit.timeOfImpact-visible.distance));maxSourceDelta=Math.max(maxSourceDelta,Math.abs(4-visible.distance-target));rays++;
   }
  }
  assert.ok(rays>400);
  // The vertical synthetic curb faces also have identical visible/contact
  // geometry, not a painted curb with missing collision.
  for(const z of [-5,5]){
   const y=.02*3.15+.012*z+.06,origin=new THREE.Vector3(2.5,y,z),direction=new THREE.Vector3(1,0,0);
   for(let i=0;i<2;i++){
    const visible=new THREE.Raycaster(origin,direction,0,1).intersectObject(visuals[i],true)[0],hit=worlds[i].castRay(new RAPIER.Ray(origin,direction),1,true);
    assert.ok(visible&&hit);near(visible.distance,.65,2e-5);near(hit.timeOfImpact,visible.distance,2e-5);
   }
  }
  for(const x of [-4,-2,0,2,4]){
   const car={pose:()=>({x,y:.02*x+.69,z:0,yaw:0}),wheels:[[-.8,-1],[.8,-1],[-.8,1],[.8,1]]};
   const result=PhysicalRegion.prototype.verify.call({car,current:a},b);
   assert.equal(result.ok,true);assert.ok(result.maxDelta<1e-5);handoffMax=Math.max(handoffMax,result.maxDelta);
  }
  console.log(JSON.stringify({syntheticOnly:true,rayComparisons:rays,lateralCurbRays:4,maxRayDelta,maxSourceDelta,wheelHandoffChecks:5,handoffMax}));
 }finally{for(const w of worlds)w.free();for(const g of visuals)g.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});}
});
test('synthetic road, walk and land tops partition without positive area overlap and share exact outer walk/land vertices',()=>{
 const fit=fitSyntheticOrdinaryComponent(makeSyntheticOrdinaryComponent(),makeSyntheticNativeSources());
 const faces=v=>Array.from({length:v.length/9},(_,i)=>[v.slice(i*9,i*9+3),v.slice(i*9+3,i*9+6),v.slice(i*9+6,i*9+9)]);
 const all=[...faces(fit.junction),...fit.arms.flatMap(a=>a.pieces.flatMap(p=>faces(p.vertices))),...faces(fit.walk),...faces(fit.land)];
 const cross=(a,b,c)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
 const bounds=t=>[Math.min(...t.map(p=>p[0])),Math.min(...t.map(p=>p[2])),Math.max(...t.map(p=>p[0])),Math.max(...t.map(p=>p[2]))];
 const box=all.map(bounds);
 function overlap(a,b){
  let poly=a,w=Math.sign(cross(...b));
  for(let k=0;k<3;k++){const old=poly;poly=[];for(let i=0;i<old.length;i++){
   const p=old[i],q=old[(i+1)%old.length],d=w*cross(b[k],b[(k+1)%3],p),e=w*cross(b[k],b[(k+1)%3],q),inside=d>=-1e-10,next=e>=-1e-10;
   if(inside)poly.push(p);if(inside!==next){const t=d/(d-e);poly.push(p.map((v,j)=>v+(q[j]-v)*t));}
  }}
  let area=0;for(let i=1;i<poly.length-1;i++)area+=cross(poly[0],poly[i],poly[i+1]);return Math.abs(area)/2;
 }
 for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){
  const a=box[i],b=box[j];if(a[0]>=b[2]||b[0]>=a[2]||a[1]>=b[3]||b[1]>=a[3])continue;
  assert.ok(overlap(all[i],all[j])<1e-8,'positive projected area duplicate');
 }
 const verts=v=>Array.from({length:v.length/3},(_,i)=>v.slice(i*3,i*3+3));
 const walk=new Set(verts(fit.walk).map(JSON.stringify)),shared=verts(fit.land).filter(([x,y,z])=>Math.abs(x)===6||Math.abs(z)===6);
 assert.ok(shared.length>30);assert.ok(shared.every(p=>walk.has(JSON.stringify(p))));
});
