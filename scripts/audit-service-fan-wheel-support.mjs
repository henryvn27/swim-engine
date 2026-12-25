// CPU-only simulation proof. Replays the recorded final throttle positions
// from actual browser manual-drive tests, using the real Rapier car.
// Long rays are diagnostic after each physics step and never control inputs.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import RAPIER from '@dimforge/rapier3d-compat';import {AtlantaTileStore,visualBuildings} from '../src/atlanta-tile-store.js';import {createAtlantaPilot} from '../src/atlanta-world-runtime.js';import {meshHeightNear,prepareGroundIndex} from '../src/atlanta-physical-region.js';
const output=process.env.SWIM_AUDIT_OUT??path.join(os.tmpdir(),'swim-service-fan-wheel-support');fs.mkdirSync(output,{recursive:true});
const root='public/',terrain=JSON.parse(fs.readFileSync(root+'atlanta-data/terrain.json'));terrain.hillGrid=JSON.parse(fs.readFileSync(root+'atlanta-data/hill-lidar-ground-v1.json'));const open=base=>AtlantaTileStore.open('unused',{fetchBytes:p=>fs.readFileSync(root+base+'/'+p)}),atlas=await open('atlanta-world-v2'),ss=await open('atlanta-scenery-v1');
const rotate=(q,v)=>{const a={x:q.y*v.z-q.z*v.y,y:q.z*v.x-q.x*v.z,z:q.x*v.y-q.y*v.x};return {x:v.x+2*q.w*a.x+2*(q.y*a.z-q.z*a.y),y:v.y+2*q.w*a.y+2*(q.z*a.x-q.x*a.z),z:v.z+2*q.w*a.z+2*(q.x*a.y-q.y*a.x)};};
const configs=[{name:'fan-matched',x:635.7,z:-73.772,yaw:-1.5335,way:'561181208',axis:'x',limit:644.1806030273438,parked:false},{name:'pcm-matched',x:1995.3,z:-2518.38,yaw:0,way:'334574750',axis:'z',limit:-2560.912841796875,parked:true}];
for(const cfg of configs){
 const {x,z,yaw,way,parked}=cfg,world=await atlas.around(x,z,1050),s=await ss.around(x,z,1050),sim=await createAtlantaPilot({...world,parking:s.parking,buildings:visualBuildings(world.buildings),terrain,way,spawn:{x,z,yaw},radius:720,parked});const {car}=sim,dc=sim.colliderGround.map(m=>m.sampleIndex?m:prepareGroundIndex(m));
 try{for(let i=0;i<36;i++)sim.step({throttle:0,brake:0,steer:0},1/120);const start=sim.pose(),trace=[];let done=false,maxImpact=0;
 for(let i=0;i<1800;i++){
  const b=sim.pose();if(cfg.axis==='x'?b.x>=cfg.limit:b.z<=cfg.limit)done=true;sim.step({throttle:done?0:1,brake:done?1:0,steer:0},1/120);const p=sim.pose(),rays=[];
  for(let w=0;w<4;w++){
   const h=car.vehicle.wheelHardPoint(w),dir=rotate(b.q,{x:0,y:-1,z:0}),hit=car.world.castRayAndGetNormal(new RAPIER.Ray(h,dir),2,true,RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC,undefined,undefined,undefined,c=>car.groundHandles.has(c.handle));
   const pt=hit?{x:h.x+dir.x*hit.timeOfImpact,y:h.y+dir.y*hit.timeOfImpact,z:h.z+dir.z*hit.timeOfImpact}:null,visual=pt?meshHeightNear(sim.ground,pt.x,pt.z,pt.y,.5):null,physical=pt?meshHeightNear(dc,pt.x,pt.z,pt.y,.5):null;
   const grade=pt?{road:meshHeightNear([sim.roadGround],pt.x,pt.z,pt.y,1),lot:meshHeightNear([sim.lots],pt.x,pt.z,pt.y,1),land:meshHeightNear([sim.land],pt.x,pt.z,pt.y,1)}:null;
   rays.push({w,contact:p.wheels[w].contact,suspension:p.wheels[w].suspension,force:car.vehicle.wheelSuspensionForce(w),hard:h,rayDist:hit?.timeOfImpact??null,pt,visual,physical,grade,normal:hit?.normal??null});
  }
  trace.push({i,x:p.x,z:p.z,y:p.y,speed:p.speed,vy:p.vy,q:p.q,done,rays,impact:p.impactSeverity});maxImpact=Math.max(maxImpact,p.impactSeverity);if(done&&p.speed<.1)break;
 }
 const stop=sim.pose(),miss=trace.flatMap(t=>t.rays.filter(w=>!w.contact).map(w=>({i:t.i,x:t.x,z:t.z,y:t.y,speed:t.speed,vy:t.vy,...w}))),all=trace.filter(t=>t.rays.every(w=>w.contact)).length;
 const mismatches=trace.flatMap(t=>t.rays).filter(w=>!w.pt||!Number.isFinite(w.visual)||!Number.isFinite(w.physical)||Math.abs(w.visual-w.physical)>.001||Math.abs(w.visual-w.pt.y)>.002);
 const report={name:cfg.name,start:[start.x,start.z],stop:[stop.x,stop.z],dist:Math.hypot(stop.x-start.x,stop.z-start.z),frames:trace.length,all,missRays:miss.length,missNoGround:miss.filter(w=>!w.pt).length,missWithinRestRay:miss.filter(w=>w.rayDist!=null&&w.rayDist<.705).length,missRayRange:[Math.min(...miss.map(w=>w.rayDist??Infinity)),Math.max(...miss.map(w=>w.rayDist??-Infinity))],mismatches:mismatches.length,maxImpact};// Dense sweep between every actual ray intersection, at at most 2.5cm.
 const pave=[sim.roadGround,prepareGroundIndex(sim.lots)];let probes=0,holes=0,pavementHoles=0,maxStep=0,maxDelta=0;
 for(let w=0;w<4;w++){
  let previous=null,last=null;
  for(const frame of trace){const q=frame.rays[w].pt;if(!q)continue;const a=previous??q,len=Math.hypot(q.x-a.x,q.z-a.z),steps=Math.max(1,Math.ceil(len/.025));
   for(let j=1;j<=steps;j++){
    const t=j/steps,x=a.x+(q.x-a.x)*t,z=a.z+(q.z-a.z)*t,y=a.y+(q.y-a.y)*t,v=meshHeightNear(sim.ground,x,z,y,.5),h=meshHeightNear(dc,x,z,y,.5),pa=meshHeightNear(pave,x,z,y,.5);probes++;
    if(v==null||h==null){holes++;last=null;continue;}if(pa==null)pavementHoles++;maxDelta=Math.max(maxDelta,Math.abs(v-h));
    if(last&&Math.hypot(x-last.x,z-last.z)>.001)maxStep=Math.max(maxStep,Math.abs(v-last.v));last={x,z,v};
   }previous=q;
  }
 }
 report.dense={probes,holes,pavementHoles,maxStep,maxDelta};
 fs.writeFileSync(path.join(output,cfg.name+'.json'),JSON.stringify({report,trace,miss,mismatches}));console.log(JSON.stringify(report));
 }finally{sim.dispose();}
}
