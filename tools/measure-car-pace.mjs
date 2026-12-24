import {PLAYER_CARS} from '../src/player-cars.js';
import {initRigidPhysics,RigidCar} from '../src/rigid-vehicle.js';

await initRigidPhysics();
const mph=.44704;
function measure(id,startMph,seconds){
 const car=new RigidCar({carId:id,speed:startMph*mph});
 const start=car.pose();
 let p=start,sprint=null;
 try{
  for(let frame=1;frame<=seconds*60;frame++){
   p=car.step({throttle:1});
   if(startMph===0&&sprint===null&&p.speed>=60*mph)sprint=frame/60;
  }
  return {sprint,speed:p.speed/mph,distance:Math.hypot(p.x-start.x,p.z-start.z)};
 }finally{car.dispose();}
}

console.table(Object.keys(PLAYER_CARS).map(id=>{
 const launch=measure(id,0,20),rolling=measure(id,50,6);
 return {id,'0–60 s':launch.sprint?.toFixed(2)??'—','20s distance m':launch.distance.toFixed(1),'20s mph':launch.speed.toFixed(1),'50mph +6s distance m':rolling.distance.toFixed(1),'50mph +6s mph':rolling.speed.toFixed(1)};
}));
