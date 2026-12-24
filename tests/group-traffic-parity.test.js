import assert from 'node:assert/strict';
import test from 'node:test';
import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
import {installGroupPocketAI} from '../src/group-pocket-ai.js';

test('Group Swim preserves the complete Endless civilian population on both routes',async()=>{
 await initRigidPhysics();
 for(const route of ['connector','rural'])for(const seed of [43,68,103,167,7,59,114,214]){
  const endless=new RigidSimulation(seed), group=new RigidSimulation(seed);
  try{
   endless.setRoute(route);group.setRoute(route);group.setMode('group');
   assert(installGroupPocketAI(group,{paceLeader:true}));
   const civilians=group.traffic.filter(c=>!c.crew);
   assert.deepEqual(civilians,endless.traffic,`${route} #${seed} changes the initial civilian population`);
   assert.equal(group.route,endless.route);
   assert.equal(Boolean(group.ambient),Boolean(endless.ambient));
   assert.equal(group.traffic.length,civilians.length+4);
   for(const member of group.traffic.filter(c=>c.crew))
    for(const other of group.traffic.filter(c=>c.id!==member.id))
     assert(Math.abs(member.x-other.x)>(member.width+other.width)/2||Math.abs(member.z-other.z)>(member.length+other.length)/2+1);
   // A far-ahead crew member must not suppress a lane’s future spawns.
   group.traffic.find(c=>c.crew).z=900;
   for(const z of [90,220,390]){
    endless.z=group.z=z;
    endless.extendRoadTraffic();group.extendRoadTraffic();
    assert.deepEqual(group.traffic.filter(c=>!c.crew),endless.traffic,`${route} next traffic at ${z}`);
   }
  }finally{endless.car.dispose();group.car.dispose();}
 }
});
