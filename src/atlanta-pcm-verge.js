// Bounded illustrative graded turf transitions at the two existing public
// PCM driveway edges. Stored 2018 class-2 grades and 2024 public overhead
// support the same-level approach/planted divider, not surveyed curb detail.
import {pcmPublicApproachGround} from './atlanta-pcm-site.js';
const ways=new Set(['334574750','334574752']);
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function planPcmPublicVerge(pieces,groundAt,observation=pcmPublicApproachGround){
 const strips=[];
 for(const p of pieces){
  if(p.structure||p.tunnel||p.junction||p.layer!==0||!ways.has(String(p.way)))continue;
  const v=p.vertices;
  for(const [a,b] of [[v.slice(0,3),v.slice(6,9)],[v.slice(3,6),v.slice(15,18)]]){
   const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);if(length<.015)continue;
   let nx=-dz/length,nz=dx/length;if(nx*((a[0]+b[0])/2-p.centre[0])+nz*((a[2]+b[2])/2-p.centre[1])<0){nx*=-1;nz*=-1;}
   const row=edge=>{
    const [x,y,z]=edge,g=groundAt(x+.10*nx,z+.10*nz),measured=observation(x+.10*nx,z+.10*nz),rise=y-g;
    if(!Number.isFinite(g)||!measured||measured.w<.34||Math.abs(y-measured.h)>.36||rise<.08||rise>.5)return null;
    const width=clamp(rise*2.7,.35,1.05),tx=x+nx*width,tz=z+nz*width,toe=groundAt(tx,tz);
    if(!Number.isFinite(toe)||toe>y-.015||y-toe>width*.62)return null;
    return {edge,toe:[tx,toe+.008,tz]};
   };
   const n=Math.ceil(length/.45);
   for(let i=0;i<n;i++){
    const r=row(mix(a,b,i/n)),s=row(mix(a,b,(i+1)/n));if(!r||!s)continue;
    strips.push({way:String(p.way),a:r.edge,b:s.edge,c:r.toe,d:s.toe});
   }
  }
 }
 return strips;
}
