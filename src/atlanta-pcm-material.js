import * as THREE from 'three';
// Original approximate fine surface treatment for the modeled PCM
// landscape. No photographic texture or claimed exact paving material.
const hash=(x,z,k=0)=>{let n=Math.imul(x+1,0x1f123bb5)^Math.imul(z+1,0x5f356495)^Math.imul(k+1,0x27d4eb2d);n=Math.imul(n^(n>>>16),0x45d9f3b);return ((n^(n>>>16))>>>0)/4294967296;};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
export function pcmSurfacePixels(kind,n=256){
 const a=new Uint8Array(n*n*4),mulch=kind==='mulch';
 for(let z=0;z<n;z++)for(let x=0;x<n;x++){
  const u=x/n,v=z/n,fx=x/5,fz=z/5,ix=Math.floor(fx),iz=Math.floor(fz),tx=fx-ix,tz=fz-iz;
  const smooth=t=>t*t*(3-2*t),coarse=mix(mix(hash(ix,iz),hash(ix+1,iz),smooth(tx)),mix(hash(ix,iz+1),hash(ix+1,iz+1),smooth(tx)),smooth(tz));
  let c=mulch?214+(coarse-.5)*26+(hash(x,z,1)-.5)*17:242+(coarse-.5)*12+(hash(x,z,2)-.5)*9;
  if(mulch){
   // Short irregular chip-like facets; subtle rather than speckled gravel.
   const k=hash(ix,iz,3),t=k*Math.PI*2,dx=tx-.5,dz=tz-.5,p=dx*Math.cos(t)+dz*Math.sin(t),q=-dx*Math.sin(t)+dz*Math.cos(t);
   if(Math.abs(p)<.42&&Math.abs(q)<.12)c+=hash(ix,iz,4)<.52?-25:17;
  }
  const i=(z*n+x)*4;a[i]=clamp(Math.round(c),155,255);a[i+1]=a[i+2]=a[i];a[i+3]=255;
 }
 return a;
}
const cache=new Map();
export function applyPcmSurfaceMaterial(material,color,anisotropy){
 const kind=color==='#93816b'?'mulch':color==='#b2a18a'?'warm':null;if(!kind)return material;
 if(!cache.has(kind)){const n=256,t=new THREE.DataTexture(pcmSurfacePixels(kind,n),n,n);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=Math.min(8,anisotropy??4);t.repeat.set(kind==='mulch'?3:2,kind==='mulch'?3:2);t.needsUpdate=true;cache.set(kind,t);}
 material.map=cache.get(kind);material.needsUpdate=true;return material;
}
