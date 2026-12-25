// Illustrative night-only glazing. A stable seed gives coherent floor/room
// groups; no observed occupants, activity, schedules or real building lights.
import * as THREE from 'three';
import {facadeWindowPixels} from './atlanta-facade-material.js';
const rand=s=>{let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);return ((h^(h>>>16))>>>0)/4294967296;};
export function windowGlowCode(id,type,w){
 if(!Number.isFinite(w.level)||!Number.isFinite(w.offset)||w.profile==='parking'||type==='parking'||w.profile==='clerestory')return 0;
 const building='illustrative:'+id,base=rand(building+':density'),office=type==='office'||type==='institutional',commercial=w.profile==='storefront',
  floor=building+':floor:'+w.level,zone=floor+':face:'+w.edge+':zone:'+Math.floor(w.offset/9);
 // Broad visual building-type differentiation only, not operating hours.
 // Larger commercial facades have coherent partially lit floors.
 const floorChance=commercial?.8:office?.30+base*.26:type==='hospitality'?.66:.34;
 if(rand(floor+':lit')>=floorChance||rand(zone+':lit')>=(commercial?.76:office?.69:.58))return 0;
 const cool=rand(building+':temperature')>.65||rand(zone+':temperature')>.82;
 return (cool?3:1)+(rand(zone+':brightness')>.55?1:0);
}
// The already-original daytime texture distinguishes its blue glass pixels
// from its neutral trim. Build an exact glass-only mask without changing
// the daytime source, keeping reveal/frame/mullions/kick panels dark.
export function windowGlowPixels(profile,size=64){
 const source=facadeWindowPixels(profile,size),color=new Uint8Array(source.color.length);
 for(let i=0;i<color.length;i+=4){
  const [r,g,b]=source.color.subarray(i,i+3),glass=profile!=='parking'&&b-r>=22&&g-r>=12;
  const v=Math.floor(i/4/size)/size,shade=Math.round(210+32*Math.sin(v*Math.PI));
  color[i]=color[i+1]=color[i+2]=shade;color[i+3]=glass?255:0;
 }
 return {color,size};
}
const masks=new Map();
function mask(profile){
 if(!masks.has(profile)){
  const p=windowGlowPixels(profile),t=new THREE.DataTexture(p.color,p.size,p.size,THREE.RGBAFormat);
  t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;masks.set(profile,t);
 }
 return masks.get(profile);
}
const tones=[0,0xad926d,0xc7b18b,0x8fa8b8,0xb0c0c5];
export function setAtlantaWindowGlow(group,amount){
 const windows=[];group.traverse(o=>{if(o.isInstancedMesh&&o.userData.atlantaWindowGlow)windows.push(o);});
 for(const o of windows){
  let overlay=o.userData.glowOverlay;
  if(!amount){if(overlay)overlay.visible=false;continue;}
  if(!overlay){
   const {profile,codes}=o.userData.atlantaWindowGlow,count=codes.reduce((n,c)=>n+(c>0?1:0),0);if(!count)continue;
   const material=new THREE.MeshBasicMaterial({map:mask(profile),alphaTest:.48,side:THREE.FrontSide});
   overlay=new THREE.InstancedMesh(o.geometry.clone(),material,count);
   overlay.name='Atlanta illustrative glazing illumination';const m=new THREE.Matrix4(),out=new THREE.Matrix4(),shift=new THREE.Matrix4().makeTranslation(0,0,.012),color=new THREE.Color();let j=0;
   for(let i=0;i<codes.length;i++)if(codes[i]){o.getMatrixAt(i,m);overlay.setMatrixAt(j,out.multiplyMatrices(m,shift));overlay.setColorAt(j,color.setHex(tones[codes[i]]));j++;}
   overlay.instanceMatrix.needsUpdate=true;overlay.instanceColor.needsUpdate=true;o.add(overlay);o.userData.glowOverlay=overlay;
  }
  overlay.material.color.setRGB(1,1,1).multiplyScalar(amount>.5?.78:.18);
  overlay.visible=amount>.15;
 }
}
