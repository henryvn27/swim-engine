import assert from 'node:assert/strict';
import test from 'node:test';
import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
import {PursuitDirector} from '../src/pursuit.js';
import {RURAL_ROUTE} from '../src/rural-route.js';
await initRigidPhysics();
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));

test('Pine County keeps its traffic, three pursuit lanes and a working live speed trap',()=>{
 const s=new RigidSimulation(43);s.setRoute('rural');const civilians=s.traffic.length;s.setMode('pursuit');
 try{
  assert.equal(s.route,RURAL_ROUTE);
  assert.equal(s.traffic.filter(v=>!v.police).length,civilians);
  assert.equal(s.pursuit.trapOffset,3.7);
  let support=false,maxX=0;
  for(let i=0;i<19*60&&!s.pursuit.result;i++){
   const steer=clamp(-s.x*.115-s.yaw*1.20+(RURAL_ROUTE.heading(s.z+14)-RURAL_ROUTE.heading(s.z))*.65,-.7,.7);
   s.step({throttle:s.speed<29?.75:0,brake:s.speed>33?.25:0,steer});
   support||=s.pursuit.initialSupport;
   for(const v of s.traffic.filter(c=>c.police)){
    assert(v.lane>=1&&v.lane<=3);
    if(Number.isFinite(v.pullOver))continue;
    maxX=Math.max(maxX,Math.abs(v.x));
   }
  }
  assert.equal(s.pursuit.phase,'chase');assert(support);
  assert(s.z>220);assert(maxX<5.7,'cruiser body center exceeds route envelope: '+maxX);
 }finally{s.car.dispose();}
});

test('Pine County retains pursuit catch and never dispatches a cruiser in fictitious lanes',()=>{
 const d=new PursuitDirector(7,RURAL_ROUTE);d.phase='chase';d.chaseTime=11;d.initialSupport=true;d.nextSpawn=999;
 const cars=[d.spawn(88,2,7)];d.noteImpact();
 for(let i=0;i<2.4*60&&!d.result;i++)d.step(cars,{z:100,x:0,speed:0},1/60);
 assert.equal(d.result,'Caught');
 assert(d.rollingEntry(cars,{x:8,z:200,speed:28}));
 assert(cars.every(v=>v.lane>=1&&v.lane<=3));
});
