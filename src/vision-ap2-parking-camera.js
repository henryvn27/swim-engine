// Actual RGB parking-marking detector for SWIM's simulated cameras.
// The only geometric input is the fixed virtual camera calibration; output
// points are estimates in ego-local coordinates, not map/parking-slot data.
const RAD=Math.PI/180;
export function parkingGroundPoint(x,y,width,height,config){
 const [ox,oy,oz]=config.position,p=config.pitch*RAD,a=config.yaw*RAD,f=width*.5/Math.tan(config.hfov*RAD*.5);
 const dx=(x-width*.5)/f,dy=(height*.5-y)/f,dz=-1;
 const rx=dx,ry=Math.cos(p)*dy-Math.sin(p)*dz,rz=Math.sin(p)*dy+Math.cos(p)*dz;
 const vx=Math.cos(a)*rx+Math.sin(a)*rz,vz=-Math.sin(a)*rx+Math.cos(a)*rz;
 if(ry>=-.03)return null;
 const t=-oy/ry;if(t<0||t>15)return null;
 return{x:ox+t*vx,z:-(oz+t*vz)};
}
const groundCache=new Map();
function groundTable(width,height,config,side){
 const key=[width,height,config.id,config.position.join(','),config.yaw,config.pitch,config.hfov,side].join(':');
 if(groundCache.has(key))return groundCache.get(key);
 const values=new Float32Array(width*height*2);values.fill(NaN);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const p=parkingGroundPoint(x+.5,y+.5,width,height,config);if(p&&p.x*side>=1.65&&p.x*side<=8.6&&Math.abs(p.z)<=9){const i=(y*width+x)*2;values[i]=p.x;values[i+1]=p.z;}}
 groundCache.set(key,values);return values;
}
export function detectParkingMarkings(frame,config,side){
 const {rgba,width,height,time,id}=frame||{};
 if(!rgba||rgba.length!==width*height*4||!config||![-1,1].includes(side))return null;
 const groups=new Map(),ground=groundTable(width,height,config,side);
 for(let y=0;y<height;y+=1)for(let x=0;x<width;x+=1){
  const i=(y*width+x)*4,r=rgba[i],g=rgba[i+1],b=rgba[i+2],hi=Math.max(r,g,b),lo=Math.min(r,g,b);
  if(lo<150||hi-lo>42)continue;
  const k=(y*width+x)*2,gx=ground[k],gz=ground[k+1];if(!Number.isFinite(gx))continue;
  const key=Math.round(gz/.22);let v=groups.get(key);if(!v){v=[];groups.set(key,v);}v.push({x:gx,z:gz,px:x,py:y});
 }
 const lines=[];
 for(const [key,points] of groups){
  if(points.length<10)continue;
  const xs=points.map(p=>p.x*side),span=Math.max(...xs)-Math.min(...xs);
  if(span<1.25)continue;
  const occupied=new Set(xs.map(x=>Math.round(x/.25)));if(occupied.size<6||occupied.size*.25<span*.45)continue;
  // Use only measured white pixels; farthest two in lateral direction draw
  // the actual image support, not a synthetic extrapolated line.
  const sorted=points.slice().sort((a,b)=>a.x-b.x),left=sorted[0],right=sorted.at(-1);
  const z=points.reduce((sum,p)=>sum+p.z,0)/points.length;
  lines.push({z,x:(left.x+right.x)/2,span,count:points.length,points:[{x:left.px,y:left.py},{x:right.px,y:right.py}]});
 }
 // Neighbor bins are the same observed stripe. Keep the strongest support.
 lines.sort((a,b)=>b.count*b.span-a.count*a.span||a.z-b.z);
 const merged=[];for(const line of lines){if(!merged.some(v=>Math.abs(v.z-line.z)<.34))merged.push(line);}
 const accepted=merged.slice(0,6);
 return{id,time,width,height,lines:accepted,displayLines:accepted.map(line=>parkingPaintSupport(frame,line)).filter(segments=>segments.length)};
}

// Visualization-only line support. A projected bright region is a candidate,
// not necessarily paint (white bodywork can also project onto the road).
// Show only contiguous, thin bright RGB runs with darker pixels on both sides.
// Do not change the parking controller's independent temporal observations.
export function parkingPaintSupport(frame,line){
 const {rgba,width,height}=frame||{},[a,b]=line?.points||[];
 if(!rgba||!a||!b||rgba.length!==width*height*4)return [];
 const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
 if(length<7)return [];
 const nx=-dy/length,ny=dx/length,n=Math.ceil(length),segments=[];
 const sample=(x,y)=>{x=Math.round(x);y=Math.round(y);if(x<0||x>=width||y<0||y>=height)return null;const i=(y*width+x)*4,r=rgba[i],g=rgba[i+1],b=rgba[i+2];return {lum:.2126*r+.7152*g+.0722*b,white:Math.min(r,g,b)>=145&&Math.max(r,g,b)-Math.min(r,g,b)<=45,chroma:Math.max(r,g,b)-Math.min(r,g,b)};};
 let run=[];
 const flush=()=>{if(run.length>=8){const start=run[0],end=run.at(-1);if(Math.hypot(end.x-start.x,end.y-start.y)>=6)segments.push([start,end]);}run=[];};
 for(let i=0;i<=n;i++){
  const x=a.x+dx*i/n,y=a.y+dy*i/n;let best=null;
  for(let shift=-2;shift<=2;shift++){
   const px=x+nx*shift,py=y+ny*shift,center=sample(px,py);
   if(!center?.white)continue;
   const left=sample(px-nx*4,py-ny*4),right=sample(px+nx*4,py+ny*4);
   if(!left||!right)continue;
   const farLeft=sample(px-nx*7,py-ny*7),farRight=sample(px+nx*7,py+ny*7);
   // Require asphalt-like, mutually consistent background on both sides.
   // An exposed body-panel edge commonly has bright paint on one side.
   const ground=p=>p&&p.lum>=20&&p.lum<=160&&p.chroma<=35;
   if(!ground(left)||!ground(right)||!ground(farLeft)||!ground(farRight)||Math.abs(left.lum-right.lum)>45||Math.abs(farLeft.lum-farRight.lum)>45)continue;
   const contrast=center.lum-Math.max(left.lum,right.lum);
   if(contrast>=26&&(!best||contrast>best.contrast))best={x:px,y:py,contrast};
  }
  if(best)run.push(best);else flush();
 }
 flush();return segments;
}
