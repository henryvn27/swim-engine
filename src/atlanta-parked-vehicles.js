// Local cinematic population for the independently mapped PCM PUBLIC surface
// parking lot. Fictional deterministic vehicles, not reports of actual cars.
// Render and virtual colliders use the same pose list. Never controller input.
import {pcmParkingSlots} from './atlanta-pcm-parking-paint.js';
import {prepareGroundIndex,meshHeightNear} from './atlanta-physical-region.js';
import {ambientBodyOverlapsObstacles,indexAmbientObstacles} from './atlanta-ambient-obstacle.js';
export const PARKED_TYPES=Object.freeze({
 sedan:{width:1.85,length:4.695,height:1.445,modelWidth:2.088,yaw:Math.PI},
 suv:{width:1.86,length:4.8,height:1.68,modelWidth:2.04,yaw:Math.PI},
 van:{width:1.99,length:4.9,height:1.75,modelWidth:2.04,yaw:Math.PI},
 prius:{width:1.76,length:4.514,height:1.525,modelWidth:2.007,yaw:Math.PI/2},
 impala:{width:1.90,length:5.357,height:1.411,modelWidth:2.033,yaw:Math.PI/2},
});
const types=Object.keys(PARKED_TYPES),colors=[0xd6d6d3,0x313638,0xa2a8ac,0x253e58,0x665e54,0x773e38,0xf1f0e9];
const hash=s=>{let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}h^=h>>>16;h=Math.imul(h,0x45d9f3b);return (h^(h>>>16))>>>0;};
const transform=(x,z,yaw,a,b)=>[x+Math.cos(yaw)*a+Math.sin(yaw)*b,z-Math.sin(yaw)*a+Math.cos(yaw)*b];
// Reserve the already verified public test approach aisle/space; no moving
// cars into a user's chosen parking maneuver to fabricate occupancy.
const inRing=(x,z,ring)=>{let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[j],b=ring[i];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;};
const reserved=s=>s.x>=1980&&s.x<=2001&&s.z>=-2583&&s.z<=-2563;
export function buildPCMParkedPopulation({parking=[],lots,roadGround,obstacles=[],elev,cx,cz,radius=720,seed=3142}={}){
 const publicLot=parking.find(f=>f.id==='w334574756'&&!['no','private'].includes(f.tags?.access)&&!['no','private'].includes(f.tags?.motor_vehicle)&&!['no','private'].includes(f.tags?.motorcar)&&!['multi-storey','underground'].includes(f.tags?.parking));
 if(!publicLot||!lots?.indices?.length||typeof elev!=='function')return [];
 // Generate the whole bounded lot population consistently whenever it is
 // well inside the physical district. No partially loaded rows beside hero.
 if(Math.hypot(cx-1960,cz+2570)>radius-150)return [];
 const lot=lots.sampleIndex?lots:prepareGroundIndex(lots),road=roadGround?.indices?.length?(roadGround.sampleIndex?roadGround:prepareGroundIndex(roadGround)):null;
 const walls=indexAmbientObstacles(obstacles),occupied=[];
 for(const slot of pcmParkingSlots()){
  const h=hash(seed+':'+slot.id);
  if(h%100>=39||reserved(slot))continue;
  const type=types[(h>>>9)%types.length],spec=PARKED_TYPES[type];
  if(spec.modelWidth+.36>slot.width||spec.length+.55>slot.length)continue;
  const yaw=slot.yaw+(h&4?Math.PI:0),samples=[];
  // Check the full footprint incl bumpers, plus actual virtual wheel
  // contact positions on the lot mesh. No assumed horizontal floor.
  for(const a of [-spec.modelWidth/2,0,spec.modelWidth/2])for(const b of [-spec.length/2,0,spec.length/2])samples.push(transform(slot.x,slot.z,yaw,a,b));
  for(const a of [-spec.width*.41,spec.width*.41])for(const b of [-spec.length*.29,spec.length*.29])samples.push(transform(slot.x,slot.z,yaw,a,b));
  if(samples.some(([x,z])=>!(publicLot.polygons??[]).some(p=>inRing(x,z,p.outer)&&!(p.holes??[]).some(h=>inRing(x,z,h)))))continue;
  const heights=samples.map(([x,z])=>meshHeightNear([lot],x,z,elev(x,z),1.4));
  if(heights.some(v=>v==null)||Math.max(...heights)-Math.min(...heights)>.12)continue;
  if(road&&samples.some(([x,z],i)=>meshHeightNear([road],x,z,heights[i],.25)!=null))continue;
  // Fit a plane through the four wheel points to avoid floating on a slope.
  const [lf,lr,rf,rr]=heights.slice(-4),y=(lf+lr+rf+rr)/4,pitch=Math.atan2((lf+rf-lr-rr)/2,spec.length*.58),roll=Math.atan2((rf+rr-lf-lr)/2,spec.width*.82);
  if(Math.abs((lf+rr)-(lr+rf))>.055||Math.abs(pitch)>.045||Math.abs(roll)>.045)continue;
  const p={id:slot.id,type,x:slot.x,y,z:slot.z,yaw,pitch,roll,width:spec.width,length:spec.length,height:spec.height,color:colors[(h>>>17)%colors.length]};
  if(ambientBodyOverlapsObstacles(p,walls))continue;
  occupied.push(p);
 }
 return occupied;
}
// Closed stationary body volume, not a collision-less decoration. Dimensions
// are the same catalog dimensions used for visual normalization. Physics
// considers only this geometry, perception sees the rendered mesh.
export function parkedVehicleObstacleMesh(poses){
 const vertices=[],indices=[];
 for(const p of poses){
  const sy=Math.sin(p.yaw),cy=Math.cos(p.yaw),sp=Math.sin(p.pitch??0),cp=Math.cos(p.pitch??0),sr=Math.sin(p.roll??0),cr=Math.cos(p.roll??0),i=vertices.length/3;
  for(const [x,y,z] of [[-p.width/2,0,-p.length/2],[p.width/2,0,-p.length/2],[p.width/2,0,p.length/2],[-p.width/2,0,p.length/2],[-p.width/2,p.height,-p.length/2],[p.width/2,p.height,-p.length/2],[p.width/2,p.height,p.length/2],[-p.width/2,p.height,p.length/2]]){
   const rx=cr*x-sr*y,ry=sr*x+cr*y,py=cp*ry-sp*z,pz=sp*ry+cp*z;vertices.push(p.x+cy*rx+sy*pz,p.y+py,p.z-sy*rx+cy*pz);
  }
  for(const j of [0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7])indices.push(i+j);
 }
 return {vertices:new Float32Array(vertices),indices:new Uint32Array(indices)};
}
