import * as T from 'three';

export const PATROL_VARIANTS=Object.freeze(['police','police-suv','police-sedan']);
export function patrolVisual(v,seed=0){
 // The trap and first support unit are the recognizable state-patrol Charger.
 // Later reinforcements rotate through the municipal roster without consuming
 // simulation randomness or altering Rapier's cruiser envelope.
 if(v.type!=='police'||!v.police||v.trapUnit||v.parkedTrap||v.id<=100002)return v.type;
 const wave=v.id-100003;
 const order=(seed>>>0)&1?['police-suv','police-sedan','police']:['police-sedan','police-suv','police'];
 return order[wave%order.length];
}

const bounds=part=>{part.geo.computeBoundingBox();return part.geo.boundingBox;};

const roofMountMaterials=/^(MI_ChargerCop_Props|Carla(?:Head|Tail)Lamps|CarlaChargerRearInner)$/i;
function dropOldChargerBar(parts,stock){
 for(const part of parts){
  if(!roofMountMaterials.test(part.mat.name))continue;
  const index=part.geo.index,src=part.geo.getAttribute('position'),ids=[];
  for(let i=0,n=index?.count??src.count;i<n;i+=3){
   const f=[0,1,2].map(j=>index?index.getX(i+j):i+j);
   const old=f.every(j=>src.getY(j)>stock.min.y-.105&&Math.abs(src.getZ(j)-stock.getCenter(center).z)<.27&&Math.abs(src.getX(j))<.66);
   if(!old)ids.push(...f);
  }
  part.geo.setIndex(ids);part.geo.clearGroups();
 }
}
const center=new T.Vector3();
let doorDecal,plateDecal,chargerPlateDecal;
function neutralPatrolPlate(m,charger){
 let decal=charger?chargerPlateDecal:plateDecal;
 if(!decal){
  const c=document.createElement('canvas');c.width=128;c.height=64;
  const ctx=c.getContext('2d');ctx.fillStyle=charger?'#263039':'#d5dde2';ctx.fillRect(0,0,128,64);
  ctx.fillStyle='#626b70';if(charger)ctx.fillRect(9,7,110,50);
  ctx.strokeStyle=charger?'#46525b':'#85939d';ctx.lineWidth=3;ctx.strokeRect(3,3,122,58);
  // No identifiers or manufacturer art on the plates.
  decal=new T.CanvasTexture(c);decal.colorSpace=T.SRGBColorSpace;
  if(charger)chargerPlateDecal=decal;else plateDecal=decal;
 }
 m.map=decal;m.emissiveMap=null;m.color.setHex(0xffffff);
 if(charger){m.emissive?.setHex(0);m.emissiveIntensity=0;}
 m.metalness=.04;m.roughness=.63;m.needsUpdate=true;
}
function addPatrolDoorMark(m,light){
 if(!doorDecal){
  const c=document.createElement('canvas');c.width=512;c.height=128;
  const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.textBaseline='middle';ctx.textAlign='center';
  ctx.font='900 87px Arial';ctx.fillText('PATROL',256,55);
  ctx.fillRect(68,102,376,6);
  doorDecal=new T.CanvasTexture(c);
 }
 m.onBeforeCompile=shader=>{
  shader.uniforms.uPatrolMark={value:doorDecal};
  shader.vertexShader='varying vec3 vPatrolLocal;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPatrolLocal=position;');
  shader.fragmentShader='uniform sampler2D uPatrolMark; varying vec3 vPatrolLocal;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 patUv=vec2(-sign(vPatrolLocal.x)*(vPatrolLocal.z+.12)/1.63+.5,(vPatrolLocal.y-${light?'.60':'.67'})/.22+.5);
   float patMark=step(.78,abs(vPatrolLocal.x))*step(0.,patUv.x)*step(patUv.x,1.)*step(0.,patUv.y)*step(patUv.y,1.)*texture2D(uPatrolMark,patUv).a;
   diffuseColor.rgb=mix(diffuseColor.rgb,${light?'vec3(.61,.68,.76)':'vec3(.013,.031,.060)'},patMark);`);
 };
 m.customProgramCacheKey=()=> 'swim-patrol-door-'+light;
}

export function outfitPatrol(parts,type,width,length){
 const charger=type==='police';
 for(const p of parts)if(/LicensePlate/i.test(p.mat.name))neutralPatrolPlate(p.mat,charger);
 const deleted=parts.filter(p=>/Siren(?:Red|Blue|White)$/i.test(p.mat.name));
 const stock=new T.Box3();for(const p of deleted){stock.union(bounds(p));p.geo.dispose();}
 parts=parts.filter(p=>!deleted.includes(p));
 if(charger&&!stock.isEmpty()){
  dropOldChargerBar(parts,stock);
  for(const p of parts){
   if(/^PoliceGSP/.test(p.mat.name)){p.mat.side=T.DoubleSide;p.mat.roughness=.43;}
  }
 }
 if(!charger){
  for(const part of parts){
   const m=part.mat;
   if(/^Paint_carla-/i.test(m.name)){
    m.color.setHex(type==='police-suv'?0x213047:0xd7dce3);
    m.metalness=.29;m.roughness=.35;m.envMapIntensity=.76;
    addPatrolDoorMark(m,type==='police-suv');
   }
  }
 }

 // Mount into the actual roof surface. Charger dimensions are drawn from
 // its source lightbar's lens envelope; variants use their highest roof mesh.
 let z,y,barWidth;
 if(charger&&!stock.isEmpty()){
  const c=stock.getCenter(new T.Vector3());z=c.z;y=stock.min.y-.095;barWidth=stock.max.x-stock.min.x;
 }else{
  const roof=new T.Box3();
  for(const part of parts){
   if(!/^Paint_carla-/i.test(part.mat.name))continue;
   const p=part.geo.getAttribute('position');
   const top=bounds(part).max.y;
   for(let i=0;i<p.count;i++){
    if(p.getY(i)>top-.035&&Math.abs(p.getX(i))<.64&&Math.abs(p.getZ(i))<1.1)
     roof.expandByPoint(new T.Vector3().fromBufferAttribute(p,i));
   }
  }
  if(roof.isEmpty())throw new Error('Police roof attachment missing: '+type);
  z=roof.getCenter(new T.Vector3()).z;y=roof.max.y-.035;barWidth=type==='police-suv'?1.30:1.15;
 }
 const barDepth=type==='police-suv'?.28:.22;
 const add=(name,color,w,h,d,x,dy,metalness,roughness)=>{
  const geo=new T.BoxGeometry(w,h,d).translate(x,y+dy,z);
  const mat=new T.MeshStandardMaterial({name,color,metalness,roughness});
  parts.push({id:parts.length,geo,mat,pivot:null,radius:0,spin:false});
 };
 // Shallow black cradle, end caps, four actual optic housings, and a
 // center divider. No emissive geometry below the roof or behind the shell.
 add('PatrolLightbarMount',0x1b232b,barWidth*.70,.058,barDepth*.67,0,.024,.25,.54);
 add('PatrolLightbarHousing',0x181e25,barWidth,.031,barDepth,0,.066,.25,.42);
 add('PatrolLightbarDivider',0x222a33,barWidth*.052,.052,barDepth,0,.105,.12,.4);
 for(const side of [-1,1])for(const slot of [.136,.36]){
  // Charger retains the state's blue-only palette used by existing shaders.
  const name=side<0?'Red':'Blue';
  const tint=charger||side>0?0x475b83:0x792932;
  add('PatrolSiren'+name,tint,barWidth*.205,.054,barDepth*.92,side*barWidth*slot,.104,.20,.27);
 }
 if(!charger){
  const sx=2.097/width,sz=5.244/length;
  for(const part of parts){
   // Match shared cruiser footprint without stretching the rolling tire
   // into an ellipse. Only its location follows the scale of the body.
   if(!part.pivot){part.geo.scale(sx,1,sz);continue;}
   const {x,z}=part.pivot;
   part.geo.translate(-x,0,0).scale(sx,1,1).translate(x*sx,0,z*(sz-1));
   part.pivot=new T.Vector3(x*sx,part.pivot.y,z*sz);
  }
 }
 return parts;
}
