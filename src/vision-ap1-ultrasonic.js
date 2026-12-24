// Approximate AP1 ultrasonic proximity sensors for this browser simulation only.
// Tesla's 2015 Form 10-K documents twelve long-range ultrasonic sensors; the
// 2016 software 7.1 Model S manual pp.65,77,83 places them near the bumpers and
// describes their near-side obstacle/side-warning use. The mount coordinates,
// fan width, range and quantization below are simulator assumptions, NOT Tesla
// calibration or a model of wave propagation, reflectivity, or blind-spot safety.
import RAPIER from '@dimforge/rapier3d-compat';

const RAD=Math.PI/180;
const QUANTUM=.05;
const FAN=[0,-12,12,-24,24,-36,36];
const layout=[];
for(const end of ['front','rear']){
 const front=end==='front';
 for(const side of [-1,1]){
  const name=side<0?'left':'right';
  const rearSign=front?-1:1;
  const points=[
   {suffix:'outer',x:.94,z:1.88,bearing:90},
   {suffix:'corner',x:.68,z:2.17,bearing:front?27:153},
   {suffix:'inner',x:.23,z:2.24,bearing:front?7:173}
  ];
  for(const p of points)layout.push({id:`${end}-${name}-${p.suffix}`,mount:{x:side*p.x,y:0,z:rearSign*p.z},bearingDeg:side*p.bearing});
 }
}
function rotate(v,q){
 const tx=2*(q.y*v.z-q.z*v.y),ty=2*(q.z*v.x-q.x*v.z),tz=2*(q.x*v.y-q.y*v.x);
 return {x:v.x+q.w*tx+q.y*tz-q.z*ty,y:v.y+q.w*ty+q.z*tx-q.x*tz,z:v.z+q.w*tz+q.x*ty-q.y*tx};
}
const finite=(v,...keys)=>keys.every(k=>Number.isFinite(v?.[k]));
const normalize=a=>((a+180)%360+360)%360-180;
const qrange=r=>Math.round(r/QUANTUM)*QUANTUM;

// Each station reports its nearest geometric echo, not collider identifiers,
// velocities, classifications or world positions. Null is measured no-return.
// Caller must update Rapier's query pipeline before sampling, as with radar.
export function sampleUltrasonic(world,ego,{time=0,range=4.5}={}){
 if(!world||!ego||!Number.isFinite(time)||!Number.isFinite(range)||range<=0)return {time,sensors:[]};
 const p=ego.translation(),q=ego.rotation();
 if(!finite(p,'x','y','z')||!finite(q,'x','y','z','w'))return {time,sensors:[]};
 const sensors=layout.map(({id,mount,bearingDeg})=>{
  const offset=rotate(mount,q);
  const origin={x:p.x+offset.x,y:p.y+offset.y,z:p.z+offset.z};
  let nearest=Infinity,echoBearingDeg=null;
  for(const angle of FAN){
   const b=normalize(bearingDeg+angle),a=b*RAD;
   const dir=rotate({x:Math.sin(a),y:0,z:-Math.cos(a)},q);
   const hit=world.castRay(new RAPIER.Ray(origin,dir),range,true,undefined,undefined,undefined,ego);
   if(hit&&Number.isFinite(hit.timeOfImpact)&&hit.timeOfImpact>=0&&hit.timeOfImpact<nearest){
    nearest=hit.timeOfImpact;echoBearingDeg=b;
   }
  }
  return {id,mount:{...mount},bearingDeg,rangeM:Number.isFinite(nearest)?qrange(nearest):null,echoBearingDeg};
 });
 return {time,sensors};
}

function unknown(){return {status:'unknown',left:{state:'unknown',rangeM:null},right:{state:'unknown',rangeM:null}};}

// Near-side warning only. "no-return" means this packet contains no relevant
// echo in the approximated near-side zone; it NEVER certifies an adjacent lane
// safe or clear, and cannot see fast traffic approaching from farther behind.
export function deriveSideOccupancy(packet,{now=packet?.time,maxAge=.3}={}){
 if(!Number.isFinite(now)||!Number.isFinite(packet?.time)||!Number.isFinite(maxAge)||maxAge<0||
    packet.time>now||now-packet.time>maxAge||!Array.isArray(packet.sensors)||packet.sensors.length!==layout.length)return unknown();
 const seen=new Set(),closest={left:Infinity,right:Infinity};
 for(const sensor of packet.sensors){
  if(!sensor||seen.has(sensor.id))return unknown();
  const known=layout.find(s=>s.id===sensor.id);
  if(!known||!finite(sensor.mount,'x','y','z')||!Number.isFinite(sensor.bearingDeg)||
     sensor.mount.x!==known.mount.x||sensor.mount.y!==known.mount.y||sensor.mount.z!==known.mount.z||
     sensor.bearingDeg!==known.bearingDeg)return unknown();
  seen.add(sensor.id);
  if(sensor.rangeM===null&&sensor.echoBearingDeg===null)continue;
  if(!Number.isFinite(sensor.rangeM)||sensor.rangeM<0||!Number.isFinite(sensor.echoBearingDeg)||
     Math.abs(normalize(sensor.echoBearingDeg-sensor.bearingDeg))>36.001)return unknown();
  // Estimate the reflection point in ego coordinates from station + returned
  // ray. Discard purely longitudinal bumper echoes and returns two lanes away.
  const a=sensor.echoBearingDeg*RAD;
  const x=sensor.mount.x+Math.sin(a)*sensor.rangeM;
  const z=sensor.mount.z-Math.cos(a)*sensor.rangeM;
  const beside=Math.abs(x)>=1.05&&Math.abs(x)<=4.1&&z>=-3.3&&z<=3.8;
  const contactAtOuterStation=sensor.rangeM<=.15&&known.id.endsWith('-outer');
  if(beside||contactAtOuterStation){
   const side=x<0?'left':'right';
   closest[side]=Math.min(closest[side],sensor.rangeM);
  }
 }
 const side=key=>Number.isFinite(closest[key])?{state:'occupied',rangeM:closest[key]}:{state:'no-return',rangeM:null};
 return {status:'valid',left:side('left'),right:side('right')};
}
