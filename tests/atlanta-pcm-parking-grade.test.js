import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createAtlantaPilot} from '../src/atlanta-world-runtime.js';
import {meshHeightNear} from '../src/atlanta-physical-region.js';
import {pcmGradeObservation} from '../src/atlanta-pcm-site.js';
import {isPcmMeasuredParkingLot} from '../src/atlanta-pcm-parking-grade.js';

const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const fixture=read('./fixtures/atlanta-pcm-site.json');
const terrain=read('../public/atlanta-data/terrain.json');
const x=1995.3,z=-2518.38;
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
   const dt=1/60;
   for(let i=0;i<60;i++)sim.step({throttle:0,brake:1,steer:0},dt);
   const start=sim.pose();let contact=0,frames=0,impact=0;
   for(let i=0;i<600;i++){
     const throttle=i<216;
     sim.step({throttle:throttle?1:0,brake:throttle?0:1,steer:0},dt);
     const p=sim.pose();frames++;if(p.wheels.every(w=>w.contact))contact++;
     impact=Math.max(impact,p.impactSeverity||0);
     if(!throttle&&p.speed<.1)break;
   }
   const stop=sim.pose(),distance=Math.hypot(stop.x-start.x,stop.z-start.z);
   console.log({distance,frames,contact,impact});
   assert.ok(distance>=65);
   assert.equal(contact,frames);
   assert.equal(impact,0);
 }finally{sim.dispose();}
});
