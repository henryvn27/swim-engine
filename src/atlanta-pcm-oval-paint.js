// Line fragments directly picked from visible white dividers in the
// aligned Fulton 2024 public aerial. Do not infer hidden stalls, spaces
// behind parked cars, number of bays, or current parking inventory.
import {prepareGroundIndex,meshHeightNear} from './atlanta-physical-region.js';
const world=([x,y])=>[1822.9895191483+x/3,-2813.6398837077+y/3];
const fragments=[
 // upper diagonal row
 [[590.5,793.2],[602.6,778.6]],
 [[599.8,793.5],[612.9,779.1]],
 [[609.5,794],[622.8,779.6]],
 [[619.6,794.4],[632.8,780.2]],
 [[630.2,794.8],[643.3,780.6]],
 [[640.5,795],[653.1,781.2]],
 // two uncovered lower diagonal divisions to the east of vehicles
 [[662.5,798.6],[648.8,814.7]],
 [[671.5,799.3],[658.1,815.7]],
 [[680.5,800.5],[667.4,816.5]],
 [[689.1,801.5],[676.3,817.2]],
 // lower row visible lines; no extrapolation through occluded vehicles
 [[599.2,832.5],[611.8,848.2]],
 [[612.3,832.8],[625.2,848.9]],
 [[627.2,833.6],[639.6,849.8]],
 [[640.5,834.8],[649.4,846.1]],
 // upper aisle marked pedestrian ladder (visible side bars)
 [[668.6,769.1],[668.6,780.7]],
 [[673.9,769.1],[673.9,780.7]]
];
export function pcmOvalParkingPaint(lot,landscape,elev,pieces=[]){
 const vertices=[];let rendered=0,skipped=0,fragmentsRendered=0;
 if(!lot?.indices?.length)return {vertices,rendered,skipped,fragmentsRendered};
 const indexed=lot.sampleIndex?lot:prepareGroundIndex(lot),islands=[landscape?.plant,landscape?.curb].filter(m=>m?.indices.length).map(m=>m.sampleIndex?m:prepareGroundIndex(m,4));
 const roadValues=pieces.filter(p=>!p.structure&&!p.tunnel&&p.layer===0&&p.centre[0]>2000&&p.centre[0]<2070&&p.centre[1]>-2567&&p.centre[1]<-2524).flatMap(p=>p.vertices),road=prepareGroundIndex({vertices:new Float32Array(roadValues),indices:Uint32Array.from({length:roadValues.length/3},(_,i)=>i)},6);
 const fit=([x,z])=>{const y=meshHeightNear([indexed],x,z,elev(x,z),2);if(y==null||meshHeightNear(islands,x,z,y,.22)!=null||meshHeightNear([road],x,z,y,2)!=null)return null;return [x,y+.022,z];};
 const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 for(const [A,B] of fragments){const a=world(A),b=world(B),dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),nx=-dz/l*.055,nz=dx/l*.055,n=Math.ceil(l/.24);let count=0,active=false;
  for(let i=0;i<n;i++){const p=lerp(a,b,i/n),q=lerp(a,b,(i+1)/n),corners=[[p[0]-nx,p[1]-nz],[p[0]+nx,p[1]+nz],[q[0]-nx,q[1]-nz],[q[0]+nx,q[1]+nz]].map(fit);
   if(corners.some(x=>!x)){skipped++;active=false;continue;}
   if(!active){rendered++;active=true;}count++;vertices.push(...corners[0],...corners[1],...corners[2],...corners[2],...corners[1],...corners[3]);
  }
  if(count)fragmentsRendered++;
 }
 return {vertices,rendered,skipped,fragmentsRendered};
}
