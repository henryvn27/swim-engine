import {test} from 'node:test';
import assert from 'node:assert/strict';
import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics} from '../src/rigid-vehicle.js';

await initRigidPhysics();
const seeds=[11,57,92,261,19,34,136,187,7,23,43,68];
const civilians=s=>s.traffic.filter(c=>!c.crew);

test('casual Connector starts with the exact seeded grid and adds about 6% fewer future civilians',()=>{
 const count={normal:0,light:0};
 for(const seed of seeds){
  const normal=new RigidSimulation(seed),light=new RigidSimulation(seed),group=new RigidSimulation(seed);
  try{
   light.lightTraffic=group.lightTraffic=true;group.setMode('group');
   assert.deepEqual(light.traffic,normal.traffic);
   assert.deepEqual(civilians(group),light.traffic);
   const initial=normal.seq;
   for(let z=0;z<2000;z+=4){
    for(const s of [normal,light,group]){
     s.z=z;s.traffic=s.traffic.filter(c=>c.crew||c.z>=z-100);s.extendRoadTraffic();
    }
    assert.deepEqual(civilians(group),light.traffic);
   }
   count.normal+=normal.seq-initial;count.light+=light.seq-initial;
  }finally{for(const s of [normal,light,group])s.car.dispose();}
 }
 console.log(count);
 assert(count.light/count.normal>=.92&&count.light/count.normal<=.96);
});

test('Pine County and all other modes emit the identical traffic and PRNG sequence',()=>{
 for(const [route,mode] of [['rural','endless'],['rural','group'],['connector','pursuit'],['connector','patrol'],['connector','cruise']]){
  const a=new RigidSimulation(43),b=new RigidSimulation(43);
  try{
   for(const s of [a,b]){s.setRoute(route);s.setMode(mode);}
   a.lightTraffic=true;
   for(const z of [0,90,220,390]){
    for(const s of [a,b]){s.z=z;s.extendRoadTraffic();}
    assert.deepEqual(a.traffic,b.traffic);
   }
   assert.equal(a.random(),b.random());
  }finally{a.car.dispose();b.car.dispose();}
 }
});
