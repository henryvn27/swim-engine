import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createAtlantaPilot} from '../src/atlanta-world-runtime.js';
import {meshHeightNear,prepareGroundIndex} from '../src/atlanta-physical-region.js';
import RAPIER from '@dimforge/rapier3d-compat';
import {pcmGradeObservation} from '../src/atlanta-pcm-site.js';
import {isPcmMeasuredParkingLot} from '../src/atlanta-pcm-parking-grade.js';

const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const fixture=read('./fixtures/atlanta-pcm-site.json');
const terrain=read('../public/atlanta-data/terrain.json');
const x=1995.3,z=-2518.38;
// Rotate the chassis-relative wheel ray using the pose at the start of the
// physics substep. Diagnostic rays never influence the simulated car.
const rayDirection=q=>({x:2*(q.w*q.z-q.x*q.y),y:-1+2*(q.x*q.x+q.z*q.z),z:-2*(q.w*q.x+q.y*q.z)});
test('named PCM upper paved lot follows actual upper source and retains wheel support on the existing driveway transition',async()=>{
 assert.ok(isPcmMeasuredParkingLot('w334574756'));
 assert.ok(!isPcmMeasuredParkingLot('w334574755'));
 const sim=await createAtlantaPilot({...fixture,buildings:[],terrain,way:'334574750',spawn:{x,z,yaw:0},parked:true,radius:220});
 try{
   const h=(mesh,z)=>meshHeightNear([mesh],x,z,sim.terrainAt(x,z),4);
   const edge=h(sim.roadGround,-2558);
   assert.ok(Number.isFinite(edge));
   for(let p=-2558.25;p>=-2563;p-=.25){
     const observation=pcmGradeObservation(x,p),lot=h(sim.lots,p),road=h(sim.roadGround,p),paved=road??lot;
     assert.equal(observation?.layer,'upper');
     assert.ok(observation.w>.99);
     assert.ok(Number.isFinite(paved));
     assert.ok(Math.abs(paved-observation.h)<.05,JSON.stringify({p,lot,observation}));
     assert.ok(paved>edge-.025,JSON.stringify({p,lot,edge}));
   }
   const dt=1/120,{car}=sim,colliderGround=sim.colliderGround.map(m=>m.sampleIndex?m:prepareGroundIndex(m)),pavement=[sim.roadGround,prepareGroundIndex(sim.lots)];
   for(let i=0;i<120;i++)sim.step({throttle:0,brake:1,steer:0},dt);
   const start=sim.pose(),previous=Array(4).fill(null);let unloaded=0,maxUnloadReach=0,frames=0,impact=0,denseProbes=0,maxDelta=0;
   for(let i=0;i<1200;i++){
     const throttle=i<432,before=sim.pose(),dir=rayDirection(before.q);
     sim.step({throttle:throttle?1:0,brake:throttle?0:1,steer:0},dt);
     const p=sim.pose();frames++;
     for(let w=0;w<4;w++){
       const hard=car.vehicle.wheelHardPoint(w),hit=car.world.castRayAndGetNormal(new RAPIER.Ray(hard,dir),2,true,RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC,undefined,undefined,undefined,c=>car.groundHandles.has(c.handle));
       assert.ok(hit,`physical ground missing at frame ${i}, wheel ${w}`);
       const pt={x:hard.x+dir.x*hit.timeOfImpact,y:hard.y+dir.y*hit.timeOfImpact,z:hard.z+dir.z*hit.timeOfImpact};
       const v=meshHeightNear(sim.ground,pt.x,pt.z,pt.y,.5),physical=meshHeightNear(colliderGround,pt.x,pt.z,pt.y,.5);
       assert.ok(Number.isFinite(v)&&Number.isFinite(physical)&&Math.abs(v-physical)<.001&&Math.abs(v-pt.y)<.002,JSON.stringify({i,w,pt,v,physical}));
       if(!p.wheels[w].contact){
         // A wheel with no weight on it must not be confused with a missing
         // road mesh. The normal ray has finite reach; require positive deep
         // ground evidence and an actually extended, unloaded suspension.
         const rest=car.vehicle.wheelSuspensionRestLength(w),reach=rest+car.vehicle.wheelRadius(w),force=car.vehicle.wheelSuspensionForce(w);
         assert.ok(hit.timeOfImpact>reach-1e-6&&hit.timeOfImpact<=reach+.01,JSON.stringify({i,w,reach,dist:hit.timeOfImpact}));
         assert.ok(Math.abs(p.wheels[w].suspension-rest)<.001&&Math.abs(force)<1e-6,JSON.stringify({i,w,rest,suspension:p.wheels[w].suspension,force}));
         unloaded++;maxUnloadReach=Math.max(maxUnloadReach,hit.timeOfImpact);
       }
       const a=previous[w]??pt,n=Math.max(1,Math.ceil(Math.hypot(pt.x-a.x,pt.z-a.z)/.025));
       for(let j=1;j<=n;j++){
         const t=j/n,x=a.x+(pt.x-a.x)*t,z=a.z+(pt.z-a.z)*t,y=a.y+(pt.y-a.y)*t;
         const v=meshHeightNear(sim.ground,x,z,y,.5),c=meshHeightNear(colliderGround,x,z,y,.5),road=meshHeightNear(pavement,x,z,y,.5);
         assert.ok(Number.isFinite(v)&&Number.isFinite(c)&&Number.isFinite(road)&&Math.abs(v-c)<.001,JSON.stringify({i,w,x,z,y,v,c,road}));
         denseProbes++;maxDelta=Math.max(maxDelta,Math.abs(v-c));
       }
       previous[w]=pt;
     }
     impact=Math.max(impact,p.impactSeverity||0);
     if(!throttle&&p.speed<.1)break;
   }
   const stop=sim.pose(),distance=Math.hypot(stop.x-start.x,stop.z-start.z);
   console.log({distance,frames,unloaded,maxUnloadReach,impact,denseProbes,maxDelta});
   assert.ok(distance>=65);
   assert.ok(denseProbes>=10000);
   assert.ok(unloaded<=3,`unexpected increase in unloaded wheel substeps: ${unloaded}`);
   assert.equal(impact,0);
 }finally{sim.dispose();}
});
