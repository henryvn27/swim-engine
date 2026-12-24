import * as THREE from 'three';
const hash=(x,z)=>{const n=Math.imul(x|0,0x1f123bb5)^Math.imul(z|0,0x5f356495);const v=Math.imul(n^(n>>>16),0x45d9f3b);return ((v^(v>>>16))>>>0)/4294967295;};
const smooth=t=>t*t*(3-2*t);
function noise(x,z){const a=Math.floor(x),b=Math.floor(z),u=smooth(x-a),v=smooth(z-b),mix=(p,q,t)=>p+(q-p)*t;return mix(mix(hash(a,b),hash(a+1,b),u),mix(hash(a,b+1),hash(a+1,b+1),u),v);}
export const turfColors=new Set(['#869578','#879877','#82946a','#80916a','#768c5e','#7c9365','#647e55','#6d805b','#849469','#64835c','#657747']);
export function atlantaTurfTexture(anisotropy=4){
 const n=256,data=new Uint8Array(n*n*4);for(let z=0;z<n;z++)for(let x=0;x<n;x++){
  const i=(z*n+x)*4,grain=hash(x,z),blades=(hash(x+913,z+113)-.5)*28;
  const value=Math.round(THREE.MathUtils.clamp(224+(grain-.5)*26+blades-(hash(x-731,z+771)<.05?24:0),175,253));
  data[i]=data[i+1]=data[i+2]=value;data[i+3]=255;
 }
 const t=new THREE.DataTexture(data,n,n);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=Math.min(8,anisotropy);t.needsUpdate=true;return t;
}
export function shadeTurf(geometry){
 const a=geometry.attributes.position,colors=new Float32Array(a.count*3);
 for(let i=0;i<a.count;i++){const x=a.getX(i),z=a.getZ(i),broad=noise(x/33,z/33),detail=noise(x/9.8+13,z/9.8-63),damp=noise(x/58-11,z/58+23);const f=.88+.16*broad+.08*detail;colors[i*3]=f*(.98+.035*damp);colors[i*3+1]=f;colors[i*3+2]=f*(.96+.065*damp);}
 geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));return geometry;
}
