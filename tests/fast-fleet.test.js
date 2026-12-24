import test from 'node:test';import assert from 'node:assert/strict';
import {playerCar,PLAYER_CARS} from '../src/player-cars.js';import {freshProfile,purchaseCar,loadProfile,CAR_COSTS} from '../src/profile.js';import {initRigidPhysics,RigidCar} from '../src/rigid-vehicle.js';
await initRigidPhysics();
for(const id of ['mustang','concept']){
 test(`${id} gives a selectable fast performance car with a grounded drivetrain`,()=>{
  assert.ok(Object.hasOwn(PLAYER_CARS,id),`missing new fast car: ${id}`);
  const spec=playerCar(id);assert(spec.fleetType===id&&spec.topSpeed>68&&spec.maxPower>270000);
  const profile=freshProfile();profile.wallet=profile.lifetime=2000;assert(purchaseCar(profile,id));assert(profile.owned.includes(id));assert.equal(profile.wallet,2000-CAR_COSTS[id]);profile.selected=id;assert.equal(loadProfile({getItem:()=>JSON.stringify(profile)}).selected,id);
  const car=new RigidCar({carId:id});try{for(let i=0;i<360;i++)car.step({throttle:1});const p=car.pose();assert(p.speed>30,`6s speed ${p.speed}`);assert(p.wheels.every(w=>w.contact));const before=p.speed;for(let i=0;i<55;i++)car.step({brake:1});assert(car.pose().speed<before-8);}finally{car.dispose()}
 });
}

import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
for(const id of ['mustang','concept'])test(`${id} actual source-derived GLB has four bounded rolling parts and authored lamps`,async()=>{
 const root=(await io.read('src/assets/swim-'+id+'.glb')).getRoot(),spec=playerCar(id),nodes=root.listNodes(),chassis=nodes.find(n=>n.getName()==='Chassis');
 assert(chassis?.getMesh());const matNames=chassis.getMesh().listPrimitives().map(p=>p.getMaterial().getName());for(const m of ['SWIMCarPaint','HeadlightLens','RedLampTailLens'])assert(matNames.includes(m),`${id} ${m}`);
 for(const [i,corner] of ['FL','FR','RL','RR'].entries()){
  const w=nodes.find(n=>n.getName()==='Wheel_'+corner);assert(w?.getMesh());const pivot=w.getTranslation(),radius=spec.radii[i];assert(Math.abs(pivot[0]-spec.wheelPositions[i][0])<.001);assert(Math.abs(pivot[2]-spec.wheelPositions[i][1])<.001);
  let bottom=Infinity;for(const prim of w.getMesh().listPrimitives()){const a=prim.getAttribute('POSITION').getArray();for(let j=0;j<a.length;j+=3){assert(Math.abs(a[j])<.15);assert(Math.hypot(a[j+1],a[j+2])<radius*1.05);bottom=Math.min(bottom,a[j+1]);}}
  assert(Math.abs(pivot[1]+bottom)<.001,'tire reaches road');
 }
});
