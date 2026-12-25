// Local DEV-only visual example, separate from normal simulation. No
// timetable, operator assignments or live data. Only a cleared public mapped
// surface metro line may host one bounded illustrative motion.
import * as THREE from 'three';
import {districtRailPilotClearance,verifyIllustrativeSweep} from './atlanta-transit-district-pilot.js';
import {createMappedRailScenery,illustrativeMetroPaths,placeIllustrativeFreight} from './atlanta-rail-scenery.js';
import {createCQ400Exterior,CQ400_EXTERIOR} from './atlanta-transit-train.js';
import {createLegacyMetroExterior,LEGACY_METRO_EXTERIOR} from './atlanta-legacy-metro.js';

export function selectIllustrativeMetroVariant(cx,cz){
 // Deterministic artwork variety by fictional scene cell, not time,
 // public service, vehicle identities or arrival predictions.
 const x=Math.floor(cx/512),z=Math.floor(cz/512);
 return ((x+z*3)&1)?'modern':'legacy';
}
function artwork(variant){
 const model=variant==='legacy'?createLegacyMetroExterior():createCQ400Exterior({line:'NEUTRAL'});
 const pitch=variant==='legacy'?LEGACY_METRO_EXTERIOR.carLength:CQ400_EXTERIOR.carPitch;
 return {...model,length:model.cars.length*pitch,units:model.cars.map((car,i)=>({model:car,length:pitch,offset:(i+.5)*pitch}))};
}
function dispose(model){model.root.traverse(o=>{if(o.isMesh)o.geometry.dispose();});Object.values(model.materials).forEach(m=>m.dispose());}
export function createDistrictMetroPilot(input,{variant='auto'}={}){
 const {cx,cz,groundAt,radius=700,scenery}=input;
 const clearance=districtRailPilotClearance(input);if(!clearance||typeof groundAt!=='function')return null;
 const {clear,cameraClear}=clearance,options={cx,cz,radius,groundAt,isVisualGroundClear:clear,limit:8,minLength:84};
 const paths=illustrativeMetroPaths(scenery.rail,options);if(!paths.length)return null;
 const preferred=variant==='auto'?selectIllustrativeMetroVariant(cx,cz):variant;
 if(!['legacy','modern'].includes(preferred))return null;
 const candidates=variant==='auto'?[preferred,preferred==='legacy'?'modern':'legacy']:[preferred];
 let run=null;
 for(const chosen of candidates){
  const consist=artwork(chosen);
  for(const path of paths){
   if(path.length<consist.length+44)continue;
   for(let start=consist.length+4;start+36<=path.length-2;start+=8){
    const end=start+36,proof=verifyIllustrativeSweep(consist,path,start,end,{groundAt,isClear:clear});
    if(proof.ok){run={consist,path,start,end,proof,chosen};break;}
   }
   if(run)break;
  }
  if(run)break;dispose(consist);
 }
 if(!run)return null;
 const {consist,path,start,end,proof,chosen}=run;
 // Display the exact checked line geometry, never tag a different category
 // as metro or join unrelated lines into an invented route.
 const feature={id:'local-illustrative-metro',geometryType:'line',points:path.samples.map(([x,,z])=>[x,z]),tags:{railway:'subway'}};
 const rail=createMappedRailScenery([feature],options);
 if(rail.stats.segments!==path.samples.length-1){rail.group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});dispose(consist);return null;}
 const group=new THREE.Group();group.name='Local dev illustrative metro exterior';group.add(rail.group,consist.root);consist.root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
 const duration=6;let currentDistance=start;
 function update(seconds){
  const t=Math.max(0,Math.min(duration,Number(seconds)||0)),distance=start+(end-start)*t/duration;
  placeIllustrativeFreight(consist,path,distance);currentDistance=distance;
  return{elapsed:t,travelled:distance-start,duration,units:consist.units.length,trainLength:consist.length,variant:chosen,delta:consist.units.map(u=>u.model.position.toArray())};
 }
 function frame(side=1){
  const a=consist.units[0].model.position,b=consist.units.at(-1).model.position,heading=consist.units[0].model.rotation.y,dx=Math.sin(heading),dz=Math.cos(heading),tx=(a.x+b.x)/2,tz=(a.z+b.z)/2;
  // A point outside a building is not necessarily an unobstructed camera.
  // Conservatively test public scenery footprint rays toward the swept train
  // rather than accepting a frustum that is geometrically framed but hidden.
  const fit=consist.length*.8+40,targets=[],point=new THREE.Vector3();
  for(const distance of [start,(start+end)/2,end]){
   placeIllustrativeFreight(consist,path,distance);
   for(const unit of consist.units){
    const n=Math.ceil(unit.length/5);
    for(let i=0;i<=n;i++){
     point.set(0,0,unit.length*(i/n-.5)).applyEuler(unit.model.rotation).add(unit.model.position);
     targets.push([point.x,point.z]);
    }
   }
  }
  placeIllustrativeFreight(consist,path,currentDistance);
  const visible=(x,z)=>cameraClear(x,z)&&targets.every(([tx,tz])=>{
   const n=Math.ceil(Math.hypot(tx-x,tz-z)/2);
   for(let i=1;i<=n;i++)if(!cameraClear(x+(tx-x)*i/n,z+(tz-z)*i/n))return false;
   return true;
  });
  for(const sideChoice of [side,-side])for(const width of [fit,fit+18,fit+36]){
   const x=tx+dz*width*sideChoice+dx*20,z=tz-dx*width*sideChoice+dz*20,h=groundAt(x,z);
   if(Number.isFinite(h)&&visible(x,z))return {position:[x,h+Math.max(12,consist.length*.16),z],target:[tx,(a.y+b.y)/2+1.5,tz],fov:65,visibility:'footprint-clear'};
  }
  // Explicit inspection only: overhead fallback along the checked corridor
  // if neither side permits an unobstructed public-scene sightline.
  const x=tx,z=tz+1;
  if(visible(x,z))return {position:[x,Math.max(a.y,b.y)+fit*1.3,z],target:[tx,(a.y+b.y)/2,tz],fov:65,visibility:'footprint-clear-overhead'};
  return null;
 }
 update(0);return{group,update,frame,stats:{...proof,candidates:paths.length,railSegments:rail.stats.segments,modelUnits:consist.units.length,trainLength:consist.length,variant:chosen,illustrative:true}};
}
