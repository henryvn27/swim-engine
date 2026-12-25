import {landmarkFrame} from './atlanta-landmarks.js';
import {landmarkBaseHeight} from './atlanta-site-grades.js';

// Source-confirmed paired Gothic projecting public west bay windows in the
// authored D.M. Smith model. These are the portions projecting beyond the
// mapped wall's existing 45cm crown margin, not a larger building bbox.
// Bounds in actual model local frame, metres; see exterior audit.
export const DM_SMITH_BAYS=Object.freeze([
 Object.freeze({x0:-16.335,x1:-15.52,z0:-12.18,z1:-8.32,lo:2.47,hi:12.58}),
 Object.freeze({x0:-16.335,x1:-15.52,z0:8.32,z1:12.18,lo:2.47,hi:12.58}),
]);

// Same authored frame and approach datum as the actual rendered building.
// Only the two projecting public bays become 3D crown obstacles; existing
// mapped footprint, source tree position/height and road/walk index stay intact.
export function dmSmithBayIndex(buildings,ground){
 const b=buildings.find(b=>String(b.id).replace(/^w/,'')==='42830677');
 const ring=b?.polygons?.[0]?.outer;
 if(!ring?.length)return null;
 const f=landmarkFrame(ring),y=landmarkBaseHeight('42830677',f,ground);
 if(!Number.isFinite(y))return null;
 const c=Math.cos(f.angle),s=Math.sin(f.angle);
 return (x,z,radius)=>{
  if(Math.abs(x-f.x)>30+radius||Math.abs(z-f.z)>30+radius)return [];
  const px=c*(x-f.x)+s*(z-f.z),pz=-s*(x-f.x)+c*(z-f.z),out=[];
  for(const b of DM_SMITH_BAYS){
   const distance=Math.hypot(Math.max(b.x0-px,0,px-b.x1),Math.max(b.z0-pz,0,pz-b.z1));
   if(distance<radius+.05)out.push({distance,lo:y+b.lo,hi:y+b.hi,kind:'dm-smith-public-bay'});
  }
  return out;
 };
}
