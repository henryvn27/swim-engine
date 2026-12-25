import * as THREE from 'three';
import {applyPcmSurfaceMaterial} from './atlanta-pcm-material.js';
// Original visual estimates, not surveyed defects. Physical pavement and
// paint geometry remain authoritative; no displacement, alpha holes or grip.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const wrap=(d,n)=>d-n*Math.round(d/n);
const hash=(x,y,s=1)=>{let n=Math.imul(x+1,0x45d9f3b)^Math.imul(y+1,0x119de1f3)^Math.imul(s,0x27d4eb2d);n=Math.imul(n^(n>>>16),0x45d9f3b);return ((n^(n>>>16))>>>0)/4294967296;};
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
// 32m tile at 6.25cm texels. Larger repairs are sparse, softly contrasting,
// geometrically irregular, and deliberately not represented as deep potholes.
export function streetWearPixels(size=512){
 const metres=32,asphalt=new Uint8Array(size*size*4),paint=new Uint8Array(size*size*4);
 const repairs=Array.from({length:8},(_,i)=>({x:hash(i,3)*metres,z:hash(i,4)*metres,w:.32+hash(i,5)*1.7,h:.35+hash(i,6)*2.3,angle:(hash(i,7)-.5)*1.2,shade:.07+hash(i,8)*.12}));
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x+.5)*metres/size,v=(y+.5)*metres/size,noise=hash(x,y),broad=Math.sin(u*Math.PI/8+.6*Math.sin(v*Math.PI/4))*Math.cos(v*Math.PI/8),fine=(noise-.5)*.035;
  let tone=.94+.035*broad+fine;
  for(const p of repairs){const dx=wrap(u-p.x,metres),dz=wrap(v-p.z,metres);if(Math.abs(dx)>4||Math.abs(dz)>4)continue;
   const c=Math.cos(p.angle),s=Math.sin(p.angle),a=dx*c-dz*s,b=dx*s+dz*c,jitter=.04*Math.sin(u*12+v*9)+.03*Math.sin(v*23-u*19),d=Math.max(Math.abs(a)/p.w,Math.abs(b)/p.h)+jitter;
   const cover=1-smooth(.86,1.04,d),edge=smooth(.89,.96,d)*(1-smooth(1.04,1.1,d));tone-=cover*p.shade+edge*.045;
  }
  // Narrow repaired longitudinal seams, varied in length, not black crevasses.
  for(let i=0;i<3;i++){const z=wrap(v-(4+i*10.8),metres),center=6+i*10.1+.12*Math.sin(v*1.1+i)+.037*Math.sin(v*5.7+i),d=Math.abs(wrap(u-center,metres));if(Math.abs(z)<3.5)tone-=.12*(1-smooth(.012,.07,d))*(1-smooth(2.6,3.5,Math.abs(z)));}
  const aggregate=.95+.035*broad+(noise-.5)*.05,wear=hash(x,y,11),fleck=wear<.085?.14+.08*hash(x,y,12):wear<.22?.07:0;
  const a8=Math.round(clamp(tone,.63,1)*255),p8=Math.round(clamp(aggregate-fleck,.70,1)*255),i=(y*size+x)*4;
  asphalt[i]=asphalt[i+1]=asphalt[i+2]=a8;asphalt[i+3]=255;
  paint[i]=paint[i+1]=paint[i+2]=p8;paint[i+3]=255;
 }
 return {size,metres,asphalt,paint};
}
const roadColors=new Set(['#42474a','#797a76','#636664','#737570']),paintColors=new Set(['#edede1','#dfbc51']);
function texture(data,size,anisotropy){const t=new THREE.DataTexture(data,size,size);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=Math.min(8,anisotropy);t.needsUpdate=true;return t;}
let maps=null;
function textures(anisotropy){if(!maps){const p=streetWearPixels();maps={asphalt:texture(p.asphalt,p.size,anisotropy),paint:texture(p.paint,p.size,anisotropy)};maps.paint.repeat.set(6/p.metres,6/p.metres);}return maps;}
// World road triangle UV = x/6,z/6; reuse it instead of new vertex attributes.
// Paint uses its own opaque mipmapped map. Asphalt pays exactly one extra
// filtered sample, retaining the existing fine detail/normal/roughness maps.
export function applyStreetWear(material,color,anisotropy=1){
 if(!roadColors.has(color)&&!paintColors.has(color))return applyPcmSurfaceMaterial(material,color,anisotropy);
 const t=textures(anisotropy);
 if(paintColors.has(color)){material.map=t.paint;material.needsUpdate=true;return material;}
 if(!material.map)return material;
 const before=material.onBeforeCompile,cacheKey=material.customProgramCacheKey();
 material.onBeforeCompile=function(shader,renderer){before.call(this,shader,renderer);shader.uniforms.atlantaWearMap={value:t.asphalt};shader.fragmentShader=shader.fragmentShader.replace('#include <map_pars_fragment>','#include <map_pars_fragment>\nuniform sampler2D atlantaWearMap;').replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb *= texture2D(atlantaWearMap, vMapUv * (6.0 / 32.0)).r;');};
 material.customProgramCacheKey=()=>cacheKey+'|atlanta-wear-v1';material.needsUpdate=true;return material;
}
