import * as THREE from 'three';
import {facadeUV} from './atlanta-facade-material.js';
// First real-time lighting upgrade, shared by both Atlanta views. The
// geometry, colliders and sensor/traffic state are deliberately untouched.
export function atlantaRenderedLighting(requested){return requested==='rendered'||requested==='materials';}
export function configureAtlantaRenderer(renderer,sun,hemi,{enabled=false,drive=false,mobile=false}={}){
 if(!enabled)return;
 renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.14;
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 hemi.color.set(0xe7f0ff);hemi.groundColor.set(0x79866d);hemi.intensity=1.30;
 sun.color.set(0xffedcc);sun.intensity=2.85;sun.castShadow=true;
 const size=mobile?1024:drive?2048:4096,extent=drive?90:470;
 sun.shadow.mapSize.set(size,size);
 Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,near:1,far:drive?360:1800});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=drive?.12:.35;sun.shadow.bias=-.0003;sun.shadow.radius=2;
 // Neighborhood geometry and sun are static within a district; orbit cameras
 // don't trigger re-rendering the world's shadow maps.
 renderer.shadowMap.autoUpdate=drive;
 renderer.shadowMap.needsUpdate=true;
}
export function aimAtlantaSun(sun,x,y,z,{drive=false}={}){
 sun.target.position.set(x,y,z);
 sun.position.set(x-(drive?96:440),y+(drive?145:640),z-(drive?65:310));sun.target.updateMatrixWorld();
}
// Receivers are existing geometry. Only known opaque buildings, trees
// and structure meshes cast; never the road paint or the LED ad face.
export function atlantaApplyStaticShadows(group,{enabled=false}={}){
 if(!enabled)return;
 group.traverse(o=>{
  if(!o.isMesh)return;
  o.receiveShadow=true;
  if(o.userData.atlantaBuilding||o.userData.atlantaStructure||o.name.startsWith('tree-trunks-')||o.name.startsWith('tree-branches-')||o.name.startsWith('tree-crowns-'))o.castShadow=!o.userData.billboardSurface;
  // Model batches may be descendants of a named landmark; this includes
  // building wall meshes but excludes transparent and emissive artwork.
  for(let p=o.parent;p&&p!==group;p=p.parent)if(p.userData.landmark){if(!o.userData.billboardSurface&&o.material?.transparent!==true)o.castShadow=true;break;}
  if(o.castShadow&&!o.name.startsWith('tree-')&&o.material&&!Array.isArray(o.material))o.material.shadowSide=THREE.BackSide;
 });
}

// Low-resolution analytic sky radiance for physically based reflections.
// Generated once per renderer; no external environment assets or per-frame
// cubemap renders. Contrast intentionally remains dominated by sunlight.
export function atlantaEnvironment(renderer,scene){
 const width=256,height=128,data=new Float32Array(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const v=(y+.5)/height,u=(x+.5)/width,theta=v*Math.PI,phi=(u-.5)*Math.PI*2;
  const up=-Math.cos(theta),e=Math.max(0,up),az=Math.cos(phi+1.1),glow=Math.pow(Math.max(0,az*Math.sqrt(Math.max(0,1-up*up))+up*.45),12);
  const i=(y*width+x)*4;data[i]=up<0?.20:.67-.32*e+.4*glow;data[i+1]=up<0?.23:.76-.25*e+.28*glow;data[i+2]=up<0?.20:.86-.08*e+.14*glow;data[i+3]=1;
 }
 const t=new THREE.DataTexture(data,width,height,THREE.RGBAFormat,THREE.FloatType);t.mapping=THREE.EquirectangularReflectionMapping;t.needsUpdate=true;
 const pmrem=new THREE.PMREMGenerator(renderer),result=pmrem.fromEquirectangular(t);t.dispose();pmrem.dispose();
 scene.environment=result.texture;scene.environmentIntensity=.22;return result;
}
// Explicit finish palettes for individually reference-reviewed exterior models.
const landmarkFinishes=Object.freeze({chapin:{0x98604d:'chapin-brick',0xa47057:'chapin-brick'},foxMarqueeClub:{0xbc9c72:'brick',0xd6bc90:'stone',0x9b9689:'roof',0xada99e:'roof',0x354344:'glass'},fox:{0xbc9c72:'brick',0xd6bc90:'stone',0x77746c:'roof',0xb9b5a8:'roof',0xaeab9c:'roof',0x354344:'glass',0x293c40:'glass'},techCorner754:{0xd7cbbb:"stone",0xe5d8c4:"stone",0x4f8492:"glass",0x40636b:"glass",0xada79b:"roof"},ramblerAtlanta:{0xe6e0d2:'stone',0xb0a99d:'stone',0x6c625b:'brick',0x667b83:'glass',0x77746e:'roof'},circa730:{0xd7d9d5:'stone',0x668b90:'glass',0x9f9a8e:'roof'},crestPeachtree:{0xb57d67:'brick',0xddd9d1:'stone',0x687b83:'glass',0xa6a093:'roof',0x71bcbf:'brick',0xd95f77:'brick',0xe1b84d:'brick',0x466fae:'brick',0x75a96b:'brick',0xaa8fc5:'brick',0x2f8fbc:'brick',0x6eaa75:'brick',0xe09a5c:'brick',0xb18ac9:'brick'},peachtree715:{0x506b78:'glass',0x918b7c:'roof',0xd9d7d0:'stone'},lilliMidtown:{0x7897a8:'glass',0x304b5d:'glass',0xa1b5c2:'glass',0x777b7d:'roof'},hotelIndigo:{0x866357:'brick',0xc4bdb0:'stone',0x81807b:'roof',0x536e79:'glass'},georgianTerrace:{0xa79a81:'brick',0xc7bca5:'stone',0x88877e:'roof',0x49667a:'glass'},northAvenueNorth:{0x95513e:'brick',0x77736c:'roof',0xd4c1a6:'stone'},northAvenueEast:{0x95513e:'brick',0x77736c:'roof',0xd4c1a6:'stone'}});
export function upgradeAtlantaLandmarkMaterials(group,facadeMaterial=null){
 group.traverse(o=>{if(!o.isMesh||!o.material?.isMeshLambertMaterial||o.userData.billboardSurface)return;
  let landmark=null;for(let p=o.parent;p&&p!==group;p=p.parent)if(p.userData.landmark){landmark=p.userData;break;}if(!landmark)return;
  const material=o.material,finish=landmarkFinishes[landmark.model]?.[material.color.getHex()];
  if(facadeMaterial&&finish){facadeUV(o.geometry,finish);o.material=facadeMaterial(material.color.getHex(),finish);material.dispose();return;}
  // Preserve only the reviewed Commercial Row material's original
  // procedural brick map and authored metric UVs in optional rendered
  // quality. Other Lambert upgrades retain their previous behavior.
  const authoredMap=landmark.model==='commercialRowPublicExterior'&&material.userData.atlantaCommercialRowAuthoredMap===true&&o.geometry.attributes.uv?material.map:null;
  const m=new THREE.MeshStandardMaterial({color:material.color,roughness:.82,metalness:0,emissive:material.emissive,emissiveIntensity:material.emissiveIntensity,side:material.side,transparent:material.transparent,opacity:material.opacity,map:authoredMap});
  o.material=m;material.dispose();
 });
}
