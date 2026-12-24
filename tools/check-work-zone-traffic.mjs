import assert from 'node:assert/strict';
import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
import {workZoneAhead} from '../src/work-zone.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
await initRigidPhysics();
const total=[{walls:0,closed:0,signals:0,unique:0,frames:0,standstill:0},{walls:0,closed:0,signals:0,unique:0,frames:0,standstill:0}];
for(const seed of [116,194,241,318,412,527,611,733]){
 const measure=[];
 for(const workZones of [false,true]){
  const sim=new RigidSimulation(seed,'porsche',null,{workZones,hideRetiredTraffic:true});
  sim.trafficRelief=true;sim.lightTraffic=true;
  const {warn,taper,close,end}=workZoneAhead(seed,0),base=warn-10;
  sim.car.syncTraffic([],sim.route.center,sim.route.heading);
  for(const c of sim.traffic)c.z+=base-95;
  sim.car.chassis.setTranslation({x:sim.route.center(base),y:sim.baseHeight,z:-base},true);
  sim.car.setSpeed(28);sim.z=base;sim.speed=28;sim.x=0;sim.p=sim.car.pose();sim.state='running';
  const contactIDs=new Set(),crossing=new Set(),closedCars=new Set(),mergeSignals=new Set();
  let walls=0,samples=0,standstill=0,far=sim.z;
  for(let i=0;i<1800&&sim.z<end+20;i++){
   sim.step({throttle:clamp(.20+(27-sim.speed)*.12,0,1),brake:clamp((sim.speed-28)*.08,0,.38),steer:clamp(-sim.x*.12-sim.yaw*1.21,-.36,.36)});
   far=Math.max(far,sim.z);for(const id of sim.car.frameHits||[])contactIDs.add(id);
   for(const c of sim.traffic){
    if(c.z>=warn&&c.z<taper&&c.turnSignal===-1&&c.lane===4)mergeSignals.add(c.id);
    if(c.z>=close-3&&c.z<=end)crossing.add(c.id);
    if(c.z>=close+12&&c.z<=end-2&&c.x>5.72)closedCars.add(c.id);
   }
   if(i%12===0&&sim.z>taper-70&&sim.z<end){
    samples++;if(sim.speed<2)standstill++;
    if([0,1,2,3].every(l=>sim.traffic.some(c=>Math.abs(c.x-(l-2)*3.7)<1.2&&c.z>sim.z+12&&c.z<sim.z+27)))walls++;
   }
  }
  measure.push({workZones,walls,samples,closed:closedCars.size,crossing:crossing.size,mergeSignals:mergeSignals.size,standstill,far:Math.round(far),uniqueContacts:contactIDs.size,impacts:sim.impacts});sim.car.dispose();
 }
 for(const [index,entry] of measure.entries()){
  total[index].walls+=entry.walls;total[index].closed+=entry.closed;
  total[index].signals+=entry.mergeSignals;total[index].unique+=entry.uniqueContacts;
  total[index].frames+=entry.impacts;total[index].standstill+=entry.standstill;
 }
 assert.equal(measure[1].uniqueContacts,measure[0].uniqueContacts,`extra contacted body on seed ${seed}`);
 console.log(seed,JSON.stringify(measure));
}

const [standard,construction]=total;
assert.ok(construction.walls<=standard.walls,'Work zones should not add four-lane walls');
assert.equal(construction.standstill,0);
assert.ok(construction.closed<standard.closed*.45&&construction.signals>standard.signals);
console.log({standard,construction});
