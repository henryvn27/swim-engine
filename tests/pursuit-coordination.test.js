import test from 'node:test';
import assert from 'node:assert/strict';
import {PursuitDirector} from '../src/pursuit.js';
import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics,physicalContact} from '../src/rigid-vehicle.js';
import {heading} from '../src/sim.js';
await initRigidPhysics();
test('a trailing cruiser brakes early for a slower partner in its current lane',()=>{
 const director=new PursuitDirector(4);director.phase='chase';director.chaseTime=5;director.initialSupport=true;director.nextSpawn=999;
 const lead=director.spawn(104,2,24),trail=director.spawn(69,2,51);
 director.step([lead,trail],{z:179,x:0,speed:48},1/60);
 assert(trail.accel<-3,'rear unit did not start braking for live partner');
});
test('real pursuit traffic clears the opening sequence without avoidable cruiser-on-cruiser body impacts',()=>{
 let contacts=[];
 for(const seed of [4,8,17,43,83,99]){
  const s=new RigidSimulation(seed);s.setMode('pursuit');
  try{
   for(let i=0;i<60*34;i++){
    const steer=Math.max(-.7,Math.min(.7,-s.x*.115-s.yaw*1.20+(heading(s.z+14)-heading(s.z))*.65));
    s.step({throttle:1,steer});
    const cruisers=s.traffic.filter(c=>c.police).map(v=>s.car.npcs.get(v.id)).filter(Boolean);
    for(let a=0;a<cruisers.length;a++)for(let b=a+1;b<cruisers.length;b++){
     const lhs=cruisers[a],rhs=cruisers[b];s.car.world.contactPair(lhs.collider,rhs.collider,m=>{
      const q=physicalContact(m);if(q.impact&&q.speedChange>.65)contacts.push({seed,t:+s.time.toFixed(2),units:[lhs.id,rhs.id],speedChange:q.speedChange});
     });
    }
    if(s.pursuit.result)break;
   }
  }finally{s.car.dispose();}
 }
 assert.deepEqual(contacts,[],'hard contacts between police cruisers in seeded runs');
});

test('a recovered cruiser restores its visible and audible pursuit state after hazards clear',()=>{
 const director=new PursuitDirector(19);
 director.phase='chase';director.chaseTime=8;director.initialSupport=true;director.nextSpawn=999;
 const cruiser=director.spawn(65,2,0);
 const player={z:96,x:0,speed:29};
 cruiser.hazards=true;
 director.step([cruiser],player,1/60);
 assert.equal(cruiser.sirenActive,false);
 assert.equal(cruiser.emergencyVehicle,false);
 cruiser.hazards=false;cruiser.speed=28;
 director.step([cruiser],player,1/60);
 assert.equal(cruiser.sirenActive,true);
 assert.equal(cruiser.emergencyVehicle,true);
});
