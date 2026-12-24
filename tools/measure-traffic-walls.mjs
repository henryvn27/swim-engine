import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
import {neighbors} from '../src/traffic.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
await initRigidPhysics();
const heldOut=process.argv.includes('--held-out');
const seeds=heldOut?[11,19,34,57,92,136,187,261]:[7,23,43,68,103,167,173,214];
for(const route of (heldOut?['connector']:['connector','rural']))for(const target of [27,40])for(const relief of [false,true]){
 let checks=0,walls=0,traffic=0,impacts=0,triggers=0,perSeed=[];
 for(const seed of seeds){
  const s=new RigidSimulation(seed);s.setRoute(route);s.trafficRelief=relief;
  try{
   let local=0,was=false;
   for(let i=0;i<30*60;i++){
    const {front}=neighbors(s.traffic,{id:-1,x:s.x,z:s.z,speed:s.speed,width:1.93,length:4.4},2,false);
    const aim=Math.min(target,front?front.speed+clamp((front.z-s.z-19)*.7,-18,21):target);
    const steer=clamp(-s.x*.27-s.yaw*3.7+(s.route.heading(s.z+14)-s.route.heading(s.z))*1.5,-.55,.55);
    s.step({throttle:i===0?.45:clamp((aim-s.speed)*.45,0,.95),brake:clamp((s.speed-aim-1)*.42,0,1),steer},1/60);
    if(i%12||i<120)continue;
    const rows=s.traffic.filter(c=>c.z>s.z+20&&c.z<s.z+142);
    const lanes=Array.from({length:s.route.maxLane-s.route.minLane+1},(_,j)=>s.route.minLane+j);
    const wall=rows.some(p=>lanes.every(l=>rows.some(c=>c.lane===l&&Math.abs(c.z-p.z)<10)));
    local+=Number(wall);walls+=Number(wall);traffic+=rows.length;checks++;
    const active=s.wallRelief.pace.size>0;triggers+=Number(active&&!was);was=active;
   }
   impacts+=s.impacts;perSeed.push(local);
  }finally{s.car.dispose();}
 }
 console.log(JSON.stringify({route,target,relief,checks,walls,avgCars:traffic/checks,impacts,triggers,perSeed}));
}
