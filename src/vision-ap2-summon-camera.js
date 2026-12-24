// Simulated low-speed front/rear RGB corroboration of actual ultrasonic
// returns. No vehicle IDs or actual actor positions are used. The original
// USS stop remains independent; camera confirmation can stop the game car
// earlier when a compact visible obstacle corroborates the bumper echoes.
const RAD=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function project(x,y,z,c,w,h){
 const [ox,oy,oz]=c.position,p=c.pitch*RAD,a=c.yaw*RAD,f=w*.5/Math.tan(c.hfov*.5*RAD),dx=x-ox,dy=y-oy,dz=-z-oz,cx=Math.cos(a)*dx-Math.sin(a)*dz,z1=Math.sin(a)*dx+Math.cos(a)*dz;
 const cy=Math.cos(p)*dy+Math.sin(p)*z1,cz=-Math.sin(p)*dy+Math.cos(p)*z1;
 return cz<-.05?{x:w*.5+f*cx/-cz,y:h*.5-f*cy/-cz}:null;
}
function median(a){const b=a.slice().sort((x,y)=>x-y);return b[Math.floor(b.length/2)];}
export function observeSummonObstacle(frame,config,packet,now,direction){
 if(!frame||!config||!packet||!['forward','reverse'].includes(direction)||!Number.isFinite(frame.time)||!Number.isFinite(packet.time)||Math.abs(frame.time-packet.time)>.28||now-frame.time>.4||now-packet.time>.24)return null;
 const {width:w,height:h,rgba}=frame,back=direction==='reverse',prefix=back?'rear-':'front-';if(!rgba||rgba.length!==w*h*4)return null;
 const echoes=(packet.sensors||[]).filter(s=>s.id.startsWith(prefix)&&Number.isFinite(s.rangeM)&&Number.isFinite(s.echoBearingDeg)&&Math.abs(((s.echoBearingDeg-(back?180:0)+540)%360)-180)<45).map(s=>({range:s.rangeM,x:s.mount.x+Math.sin(s.echoBearingDeg*RAD)*s.rangeM,z:-s.mount.z+Math.cos(s.echoBearingDeg*RAD)*s.rangeM}));
 if(echoes.length<2)return null;
 const nearest=Math.min(...echoes.map(s=>s.range)),support=echoes.filter(s=>s.range<=nearest+.55);if(support.length<2)return null;
 const x=median(support.map(s=>s.x)),z=median(support.map(s=>s.z));
 if(Math.abs(x)>1.25)return null;
 const q0=project(x-.95,0,z,config,w,h),q1=project(x+.95,1.55,z,config,w,h);if(!q0||!q1)return null;
 const left=Math.min(q0.x,q1.x),right=Math.max(q0.x,q1.x),top=Math.min(q0.y,q1.y),bottom=Math.max(q0.y,q1.y);
 const boxW=right-left,boxH=bottom-top;if(boxW<9||boxH<7||boxW>w*1.7)return null;
 const lum=(x0,y0)=>{const i=(clamp(y0,0,h-1)*w+clamp(x0,0,w-1))*4;return rgba[i]*.2126+rgba[i+1]*.7152+rgba[i+2]*.0722;};
 let best=null;
 // A bumper echo measures the nearest surface, not the roof. Search a
 // bounded image region for the visible silhouette, including the recessed roof.
 // At short range, an ultrasound echo can be from the bumper well ahead
 // of the roof and wheels. Search only inside that projected envelope,
 // retaining image-edge corroboration rather than assuming a visible car.
 const near=nearest<2.65;
 const shifts=near?[-.15,-.075,0,.075,.15]:[-.15,0,.15],scales=near?[.54,.65,.76,.88]:[.60,.72,.84,.95];
 for(const shift of shifts)for(const scale of scales)for(const roofInset of near?[.18,.30,.40,.50]:[0,.18,.30])for(const baseInset of near?[0,.12,.22]:[0]){
  const center=(left+right)/2+shift*boxW,x0=Math.round(center-boxW*.5*scale),x1=Math.round(center+boxW*.5*scale),y0=Math.max(2,Math.round(top+roofInset*boxH)),y1=Math.min(h-3,Math.round(bottom-baseInset*boxH));
  if(x0<2||x1>w-3||y1-y0<7)continue;
  const stride=Math.max(1,Math.round((y1-y0)/18));let l=0,r=0,n=0,t=0,tn=0;
  for(let y=y0+Math.max(2,Math.round((y1-y0)*.22));y<y1-1;y+=stride){l+=Math.max(Math.abs(lum(x0+1,y)-lum(x0-1,y)),Math.abs(lum(x0+2,y)-lum(x0-2,y)));r+=Math.max(Math.abs(lum(x1+1,y)-lum(x1-1,y)),Math.abs(lum(x1+2,y)-lum(x1-2,y)));n++;}
  for(let px=x0+Math.max(2,Math.round((x1-x0)*.18));px<x1-Math.round((x1-x0)*.18);px+=Math.max(1,Math.round((x1-x0)/18))){t+=Math.max(Math.abs(lum(px,y0+1)-lum(px,y0-1)),Math.abs(lum(px,y0+2)-lum(px,y0-2)));tn++;}
  if(!n||!tn)continue;const sideEdge=Math.min(l,r)/n,topEdge=t/tn,score=sideEdge*.6+topEdge*.4;
  if(sideEdge>=3&&topEdge>=4&&score>=6&&(!best||score>best.score))best={x0,y0,x1,y1,score};
 }
 return best?{...best,time:frame.time,rangeM:nearest,direction,camera:frame.id}:null;
}
