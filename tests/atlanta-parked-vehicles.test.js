import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {pcmParkingSlots} from '../src/atlanta-pcm-parking-paint.js';
import {PARKED_TYPES,buildPCMParkedPopulation,parkedVehicleObstacleMesh} from '../src/atlanta-parked-vehicles.js';
import {buildParkedFleetGroup} from '../src/atlanta-parked-view.js';
import {buildRoadSurfaces,buildGradeProfiles,mergeSurfaceTriangles} from '../src/atlanta-road-network.js';
import {elevationSampler} from '../src/atlanta-terrain.js';
import {siteAdjustedElevation} from '../src/atlanta-site-grades.js';
import {mappedParkingGrade} from '../src/atlanta-parking-connections.js';
import {prepareGroundIndex,meshHeightNear} from '../src/atlanta-physical-region.js';
import {parkingGroundMesh} from '../src/atlanta-parking-surface.js';
import {RigidCar,initRigidPhysics} from '../src/rigid-vehicle.js';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const {roads,paths,parking}=read('./fixtures/atlanta-pcm-site.json');
const e=siteAdjustedElevation(elevationSampler(read('../public/atlanta-data/terrain.json'),300));
const profiles=buildGradeProfiles(roads,{elevation:e,paths}),pieces=buildRoadSurfaces(roads,e,{profiles,step:5,paths}).nearby(1990,-2649,500),roadGround=prepareGroundIndex(mergeSurfaceTriangles(pieces)),grade=mappedParkingGrade(pieces,e),lot=parking.filter(f=>f.id==='w334574756');
const opts={parking:lot,lots:prepareGroundIndex(parkingGroundMesh(lot,e,1990,-2649,720,{lotGrade:()=>grade})),roadGround,elev:e,cx:1990,cz:-2649,radius:720};
const poses=buildPCMParkedPopulation(opts);
test('actual public PCM marked row fixture populates different parked vehicle classes and retains maneuver space',()=>{
 assert.equal(pcmParkingSlots().length,117);assert(poses.length>=18&&poses.length<=40);assert.equal(new Set(poses.map(p=>p.type)).size,5);
 assert.deepEqual(poses,buildPCMParkedPopulation({...opts,cx:2050,cz:-2520}));
 assert.equal(buildPCMParkedPopulation({...opts,parking:[]}).length,0);
 assert.equal(buildPCMParkedPopulation({...opts,parking:lot.map(f=>({...f,tags:{access:'private'}}))}).length,0);
 assert.equal(buildPCMParkedPopulation({...opts,cx:0,cz:0}).length,0);
 for(const p of poses){
  const slot=pcmParkingSlots().find(s=>s.id===p.id),spec=PARKED_TYPES[p.type];assert(spec.length+.55<=slot.length&&spec.modelWidth+.36<=slot.width);
  assert(!(p.x>=1980&&p.x<=2001&&p.z>=-2583&&p.z<=-2563));
  assert(meshHeightNear([opts.lots],p.x,p.z,p.y,.12)!=null);
  assert(meshHeightNear([roadGround],p.x,p.z,p.y,.25)==null);
  for(const q of poses.filter(q=>q!==p)){
   // Slots are nearly parallel; compare oriented axis distances and
   // conservative hull projections, not just center distance.
   const c=Math.cos(p.yaw),s=Math.sin(p.yaw),dx=q.x-p.x,dz=q.z-p.z,a=Math.abs(c*dx-s*dz),b=Math.abs(s*dx+c*dz),d=q.yaw-p.yaw,rx=Math.abs(Math.cos(d))*q.width/2+Math.abs(Math.sin(d))*q.length/2,rz=Math.abs(Math.sin(d))*q.width/2+Math.abs(Math.cos(d))*q.length/2;
   assert(a>p.width/2+rx+.1||b>p.length/2+rz+.1,JSON.stringify({p:p.id,q:q.id,a,b}));
  }
 }
});
test('parked instanced model poses have same centers and bounds as stationary physical bodies',()=>{
 const sources={};
 for(const [type,s] of Object.entries(PARKED_TYPES)){
  const material=new THREE.MeshBasicMaterial();material.name='CarPaint';const source=new THREE.Group();source.add(new THREE.Mesh(new THREE.BoxGeometry(2,1,4),material));sources[type]=source;
 }
 const group=buildParkedFleetGroup(poses,sources);assert.equal(group.userData.parkedVehicles,poses.length);
 assert.equal(group.children.reduce((n,v)=>n+v.count,0),poses.length);
 const mesh=parkedVehicleObstacleMesh(poses);assert.equal(mesh.indices.length,poses.length*36);assert.equal(mesh.vertices.length,poses.length*24);
 const matrix=new THREE.Matrix4(),point=new THREE.Vector3();
 for(const [type,n] of Object.entries(group.userData.parkedCounts)){
  assert.equal(n,poses.filter(p=>p.type===type).length);
  const m=group.children.find(c=>c.count===n);assert(m);m.getMatrixAt(0,matrix);point.setFromMatrixPosition(matrix);assert(poses.some(p=>Math.hypot(p.x-point.x,p.z-point.z)<.001));
 }
 group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
 assert.throws(()=>buildParkedFleetGroup(poses,{}),/model unavailable/);
});
test('Rapier sees actual stationary parked body, not an invisible nonphysical sprite',async()=>{
 await initRigidPhysics();const p=poses[0],mesh=parkedVehicleObstacleMesh([p]);
 const car=new RigidCar({x:p.x+10,z:p.z,y:p.y,yaw:0,carId:'tesla',groundMeshes:[opts.lots],obstacleMeshes:[mesh]});
 try {
 const r=car.world.castRay(new RAPIER.Ray({x:p.x,y:p.y+4,z:p.z},{x:0,y:-1,z:0}),5,true,undefined,undefined,undefined,car.chassis);
 assert(r&&r.timeOfImpact<3&&r.timeOfImpact>2,JSON.stringify({dist:r?.timeOfImpact,model:p.type}));
 assert(car.obstacleMeshHandles.has(r.collider.handle),'ray must hit actual parked obstacle, not ground');
 const empty=car.world.castRay(new RAPIER.Ray({x:p.x,y:p.y+4,z:p.z+3.2},{x:0,y:-1,z:0}),5,true,undefined,undefined,undefined,car.chassis);
 assert(!empty||!car.obstacleMeshHandles.has(empty.collider.handle),'adjacent clear pavement must not acquire a phantom car');
 }finally{car.dispose();}
});
