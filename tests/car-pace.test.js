import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PLAYER_CARS} from '../src/player-cars.js';
import {initRigidPhysics,RigidCar} from '../src/rigid-vehicle.js';

await initRigidPhysics();
const mph=.44704;
// Baseline Rapier speeds after a 6 s pull from 50 mph, on dry flat ground.
const previous={i3:78.1,mustang:105,concept:138.5,tesla:88.2,crv:71.7,odyssey:71.1,prius:67.9,
 impala:80,defender:84.8,armada:74.1,lincoln:82,truck:62.2,hgv:58.3,ambulance:66.9,police:91.1};
function rolling(id){
 const c=new RigidCar({carId:id,speed:50*mph});
 try{
  for(let i=0;i<360;i++)c.step({throttle:1});
  const p=c.pose();
  assert(p.wheels.every(w=>w.contact),id+' stays grounded');
  return p.speed/mph;
 }finally{c.dispose();}
}
test('every non-911 garage vehicle has a stronger highway pull; 911 pace stays stock',()=>{
 assert.deepEqual(Object.keys(previous),Object.keys(PLAYER_CARS).filter(id=>id!=='porsche'));
 for(const [id,baseline] of Object.entries(previous)){
  const speed=rolling(id);
  assert(speed>baseline+4,id+' should gain more than 4 mph (got '+speed.toFixed(1)+')');
 }
 assert(Math.abs(rolling('porsche')-137.5)<.07);
});
test('faster profiles retain separate road-car, performance-car, and truck pace',()=>{
 assert(rolling('police')>rolling('crv')+15);
 assert(rolling('tesla')>rolling('i3')+7);
 assert(rolling('concept')>rolling('mustang')+18);
 assert(rolling('crv')>rolling('hgv')+14);
});
