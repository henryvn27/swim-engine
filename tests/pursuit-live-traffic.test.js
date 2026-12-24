import test from 'node:test';
import assert from 'node:assert/strict';
import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
await initRigidPhysics();

const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
test('pursuit support stays in range and a late slowdown is punishable in live traffic',()=>{
 const runs=[];
 for(const route of ['connector','rural'])for(const seed of [23,57,136]){
  const s=new RigidSimulation(seed);s.setRoute(route);s.setMode('pursuit');
  let closeTime=0,peak=0,nearest=Infinity,carCount=0,peakCruiser=0;
  try{
   for(let i=0;i<35*60&&!s.pursuit.result;i++){
    let chase=s.pursuit.chaseTime;
    const steer=clamp(-s.x*.115-s.yaw*1.2+(s.route.heading(s.z+14)-s.route.heading(s.z))*.65,-.7,.7);
    const brake=chase>12&&chase<14&&s.speed>15;
    s.step({throttle:brake?0:1,brake:brake?1:0,steer},1/60);
    if(chase>3){
     const snap=s.snapshot();
     nearest=Math.min(nearest,snap.pursuit.nearest);
     peak=Math.max(peak,s.speed);carCount=Math.max(carCount,snap.traffic.filter(c=>!c.police).length);
     peakCruiser=Math.max(peakCruiser,...snap.traffic.filter(c=>c.police).map(c=>c.speed));
     if(snap.pursuit.nearest<51)closeTime+=1/60;
    }
   }
   runs.push({route,seed,result:s.pursuit.result,closeTime:+closeTime.toFixed(2),peak:Math.round(peak*2.237),peakCruiser:Math.round(peakCruiser*2.237),nearest:+nearest.toFixed(1),carCount,impacts:s.impacts});
  }finally{s.car.dispose();}
 }
 console.log('Pursuit live traffic',JSON.stringify(runs));
 assert(runs.every(r=>r.carCount>=8));
 assert(runs.every(r=>r.closeTime>2.5&&r.result!=='Escaped'),'sustain physical presence and deny easy escape in traffic');
 assert(runs.filter(r=>r.peakCruiser>=152).length>=4,'cruisers must build pace on live roads');
 assert(runs.filter(r=>r.result==='Caught').length>=4);
});

test('only a hard hit followed by sustained actual cruiser proximity widens the capture window',async()=>{
 const {PursuitDirector}=await import('../src/pursuit.js');
 const outcomes=[];
 for(const [impact,range] of [[.1,17],[.75,95],[.75,17]]){
  const d=new PursuitDirector(9);d.phase='chase';d.chaseTime=12;d.initialSupport=true;d.nextSpawn=1000;
  const player={x:0,z:650,speed:31.5};
  const crew=[d.spawn(player.z-range,2,player.speed)];
  d.noteImpact(impact);
  for(let i=0;i<85&&!d.result;i++){player.z+=player.speed/60;d.step(crew,player,1/60);}
  outcomes.push(d.result);
 }
 assert.deepEqual(outcomes,[null,null,'Caught']);
});
