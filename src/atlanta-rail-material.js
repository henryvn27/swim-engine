// Original procedural art for the DEV scenic rail pilot. The repeated pattern
// suggests coarse aggregate and weathered cross-ties; it is not mapped local
// material, surveyed hardware, railway engineering or operational data.
import * as THREE from 'three';
const BED_WIDTH=3.6,REPEAT=2.4,W=512,H=256;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const hash=(x,y,s=0)=>{let n=Math.imul(x+197,0x45d9f3b)^Math.imul(y+389,0x119de1f3)^Math.imul(s+11,0x27d4eb2d);n=Math.imul(n^n>>>16,0x45d9f3b);return ((n^n>>>16)>>>0)/4294967296;};
const wrap=(x,n)=>((x%n)+n)%n;
function bedPixels(){
 const bytes=new Uint8Array(W*H*4),nx=90,nz=60;
 // Periodic jittered stone cells, softly shaded facets and restrained shades
 // of gray/brown. All pixels are generated here, not sourced photographs.
 const cells=Array.from({length:nx*nz},(_,i)=>{const x=i%nx,z=Math.floor(i/nx);return {x:.12+.76*hash(x,z,1),z:.12+.76*hash(x,z,2),value:92+61*hash(x,z,3),warmth:hash(x,z,4),a:hash(x,z,5)-.5};});
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const gx=(i+.5)/W*nx,gz=(j+.5)/H*nz,bx=Math.floor(gx),bz=Math.floor(gz);let first=Infinity,second=Infinity,near=null,dx=0,dz=0;
  for(let oz=-1;oz<=1;oz++)for(let ox=-1;ox<=1;ox++){
   const x=bx+ox,z=bz+oz,p=cells[wrap(z,nz)*nx+wrap(x,nx)],u=gx-x-p.x,v=gz-z-p.z,d=u*u+v*v;
   if(d<first){second=first;first=d;near=p;dx=u;dz=v;}else if(d<second)second=d;
  }
  const edge=clamp((second-first)*5,0,1),facet=Math.round((dx+dz*.7+near.a)*3)*3;
  const value=near.value*(.71+.29*edge)+facet+(hash(i,j,8)-.5)*4;
  const warm=near.warmth*10-3;let r=value+warm,g=value+warm*.25,b=value-warm*.65;
  // Four approximate illustrative tie silhouettes per art tile. Short of
  // the real emitted bed edges, with modest bevel/shadow and subtle grain.
  // These dimensions/spacing are an art decision, not measured local track.
  const x=(i+.5)/W*BED_WIDTH,z=(j+.5)/H*REPEAT,row=Math.floor(z/.6);
  const edgeX=1.25-Math.abs(x-BED_WIDTH/2),edgeZ=.10-Math.abs(z-row*.6-.30),inside=Math.min(edgeX,edgeZ);
  if(edgeX>-.018&&edgeZ>-.022&&inside<0){const t=clamp(1+inside/.022,0,1)*.20;r*=1-t;g*=1-t;b*=1-t;}
  if(inside>=0){
   const tone=77+Math.round((hash(row,3,9)-.5)*18);
   const grain=(hash(Math.floor(x*6),Math.floor((z-row*.6)*145),11)-.5)*9+(hash(Math.floor(x*39),Math.floor((z-row*.6)*40),12)-.5)*3;
   const bevel=inside<.012?(edgeZ<edgeX&&z-row*.6<.30?12:-15)*(1-inside/.012):0;
   const t=clamp(inside/.005,0,1),v=tone+grain+bevel;
   r=r+(v+5-r)*t;g=g+(v+1-g)*t;b=b+(v-5-b)*t;
  }
  const k=(j*W+i)*4;bytes[k]=clamp(Math.round(r),0,255);bytes[k+1]=clamp(Math.round(g),0,255);bytes[k+2]=clamp(Math.round(b),0,255);bytes[k+3]=255;
 }
 return bytes;
}
function steelPixels(){
 const bytes=new Uint8Array(32*4);
 for(let x=0;x<32;x++){
  const u=(x+.5)/32,edge=clamp(Math.min(u,1-u)*5.5,0,1),value=55+61*edge+5*Math.sin(Math.PI*u),i=x*4;
  bytes[i]=Math.round(value+1);bytes[i+1]=Math.round(value+4);bytes[i+2]=Math.round(value+6);bytes[i+3]=255;
 }
 return bytes;
}
function texture(data,w,h){
 const t=new THREE.DataTexture(data,w,h);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.ClampToEdgeWrapping;t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=4;t.needsUpdate=true;return t;
}
// Two bounded page-lifetime shared maps. Existing district disposal cleans
// transient materials/geometries; shared maps stay reusable across reloads.
let maps;
export function scenicRailMaterial(kind){
 maps??={bed:texture(bedPixels(),W,H),steel:texture(steelPixels(),32,1)};
 return new THREE.MeshLambertMaterial({map:maps[kind],side:THREE.DoubleSide});
}
export function appendScenicRailUV(dst,s0,s1){
 const a=s0/REPEAT,b=s1/REPEAT;dst.push(0,a,0,b,1,b,0,a,1,b,1,a);
}
