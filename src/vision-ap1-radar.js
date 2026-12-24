// An approximate AP1-style forward radar for the simulation laboratory.
// This models angular samples, occlusion and quantized Doppler/range. It is
// not an RF simulation or a claimed Tesla calibration. The driver receives
// only returns, never collider handles, car IDs or world coordinates.
import RAPIER from '@dimforge/rapier3d-compat';
const RAD=Math.PI/180;
const ZERO={x:0,y:0,z:0};
const quantize=(value,step)=>Math.round(value/step)*step;
function rotate(v,q){
 const tx=2*(q.y*v.z-q.z*v.y),ty=2*(q.z*v.x-q.x*v.z),tz=2*(q.x*v.y-q.y*v.x);
 return {x:v.x+q.w*tx+q.y*tz-q.z*ty,y:v.y+q.w*ty+q.z*tx-q.x*tz,z:v.z+q.w*tz+q.x*ty-q.y*tx};
}
export function sampleForwardRadar(world,ego,{time=0,range=120,halfAngle=20,angularStep=1,mount={x:0,y:0,z:-2.28},rangeResolution=.25,rateResolution=.25}={}){
 const q=ego.rotation(),p=ego.translation(),egoV=ego.linvel(),offset=rotate(mount,q);
 const origin={x:p.x+offset.x,y:p.y+offset.y,z:p.z+offset.z};
 const returns=[];
 for(let bearing=-halfAngle;bearing<=halfAngle+1e-8;bearing+=angularStep){
  const a=bearing*RAD,dir=rotate({x:Math.sin(a),y:0,z:-Math.cos(a)},q);
  const hit=world.castRay(new RAPIER.Ray(origin,dir),range,true,undefined,undefined,undefined,ego);
  if(!hit||hit.timeOfImpact<.1)continue;
  const velocity=hit.collider.parent()?.linvel()??ZERO;
  const rate=(velocity.x-egoV.x)*dir.x+(velocity.y-egoV.y)*dir.y+(velocity.z-egoV.z)*dir.z;
  returns.push({bearingDeg:bearing,rangeM:quantize(hit.timeOfImpact,rangeResolution),rangeRateMps:quantize(rate,rateResolution)});
 }
 return {time,returns};
}
