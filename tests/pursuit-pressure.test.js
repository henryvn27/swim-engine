import test from 'node:test';
import assert from 'node:assert/strict';
import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
import {PursuitDirector} from '../src/pursuit.js';
await initRigidPhysics();

test('max throttle with no lane changes is not a reliable escape on real traffic seeds',()=>{
 let caught=0;
 for(const seed of [4,8,17,83,99]){
  const sim=new RigidSimulation(seed);sim.setMode('pursuit');
  try{
   let peak=0,proximity=0;
   for(let i=0;i<45*60&&!sim.pursuit.result;i++){
    sim.step({throttle:1,steer:Math.max(-.5,Math.min(.5,-sim.x*.08-sim.yaw*.9))});
    const p=sim.snapshot();peak=Math.max(peak,p.pursuit.captureProgress);
    proximity+=Number(p.pursuit.nearest<48);
   }
   caught+=Number(sim.pursuit.result==='Caught');
   assert(proximity>=3*60,`seed ${seed}: no sustained physical proximity`);
   console.log({seed,result:sim.pursuit.result,proximitySeconds:Math.floor(proximity/60),peak:+peak.toFixed(2),impacts:sim.impacts});
  }finally{sim.car.dispose();}
 }
 assert(caught>=3,`plain cruise caught only ${caught}/5 times`);
});

test('an intact rival left well behind does not create a replacement',()=>{
 const p=new PursuitDirector(31);
 p.phase='chase';p.chaseTime=13;p.initialSupport=true;p.nextSpawn=1000;
 const target={x:0,z:1000,speed:86};
 const cars=[p.spawn(500,2,22)];
 for(let i=0;i<28*60&&!p.result;i++){target.z+=target.speed/60;p.step(cars,target,1/60);}
 assert.equal(p.result,'Escaped');assert.equal(cars.length,1);assert.equal(p.reliefCount,0);
});

test('high-pace aid replaces one impaired unit only after persistent loss',()=>{
 function fixture(recover){
  const p=new PursuitDirector(72);p.phase='chase';p.chaseTime=14;p.initialSupport=true;p.nextSpawn=1000;p.driverPace=1;
  const player={x:0,z:700,speed:78};
  const healthy=p.spawn(679,2,78),retired=p.spawn(665,0,0),cars=[healthy,retired];
  retired.hazards=true;
  for(let i=0;i<6*60;i++){
   player.z+=player.speed/60;
   if(recover&&i===30){retired.hazards=false;retired.speed=78;retired.z=player.z-44;}
   p.step(cars,player,1/60);
   if(i<120)assert.equal(p.reliefCount,0,'brief impairment cannot trigger relief');
  }
  return [p.reliefCount,cars.length];
 }
 assert.deepEqual(fixture(true),[0,2]);
 assert.deepEqual(fixture(false),[1,3]);
});
