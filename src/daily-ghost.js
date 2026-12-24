import {Box3,GreaterDepth,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import ghostURL from './assets/daily-ghost-porsche.glb?url';

// A 56 KiB derivative of the licensed 911 traffic model. No wheels, radio,
// shadow, traffic, collisions, or scoring objects are registered in the sim.
const styles={
 Body:{color:0x68b4d5,emissive:0x285a73,roughness:.40,opacity:.55},
 Glass:{color:0x182939,emissive:0x203e55,roughness:.30,opacity:.64},
 Rubber:{color:0x121d28,emissive:0x1a3447,roughness:.84,opacity:.57},
 Trim:{color:0x426980,emissive:0x25445e,roughness:.56,opacity:.62},
 Lamps:{color:0xbce9ff,emissive:0x70bfdc,roughness:.32,opacity:.72},
};
export function createDailyGhost(scene){
 const group=new Group(),occluded=new Group();
 // The detached shell duplicates no geometry; it is only drawn at a true
 // player/ghost overlap, and only for pixels already hidden in scene depth.
 const accent=new MeshBasicMaterial({color:0x91e4ff,transparent:true,depthWrite:false,depthFunc:GreaterDepth,opacity:0,toneMapped:false,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
 occluded.visible=false;group.add(occluded);
 const materials=new Map();
 let pending=null,loaded=false;
 group.visible=false;scene.add(group);
 return {
  group,occluded,get loaded(){return loaded;},
  prepare(){
   if(loaded||pending)return pending;
   pending=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(ghostURL).then(({scene:model})=>{
    model.updateMatrixWorld(true);
    const bounds=new Box3().setFromObject(model),size=bounds.getSize(new Vector3()),center=bounds.getCenter(new Vector3());
    if(size.x<=0||size.y<=0||size.z<=0)throw new Error('Invalid ghost model');
    const normalized=new Group(),scale=normalized.scale.set(1.93/size.x,1.30/size.y,4.4/size.z);
    normalized.position.set(-center.x*scale.x,-bounds.min.y*scale.y,-center.z*scale.z);
    const accentShell=new Group();accentShell.position.copy(normalized.position);accentShell.scale.copy(normalized.scale);
    model.traverse(part=>{
     if(!part.isMesh)return;
     if(!part.geometry.hasAttribute('normal'))part.geometry.computeVertexNormals();
     if(part.material.name==='Body'){
      const shell=new Mesh(part.geometry,accent);
      shell.matrix.copy(part.matrixWorld);shell.matrixAutoUpdate=false;shell.renderOrder=25;
      accentShell.add(shell);
     }
     const replace=src=>{
      const key=styles[src.name]?src.name:'Body',style=styles[key];
      if(!materials.has(key)){
       const material=new MeshStandardMaterial({...style,emissiveIntensity:.6,transparent:true,depthWrite:false,envMapIntensity:.35});
       materials.set(key,{material,opacity:style.opacity});
      }
      return materials.get(key).material;
     };
     part.material=Array.isArray(part.material)?part.material.map(replace):replace(part.material);
     part.castShadow=false;part.receiveShadow=false;
    });
    normalized.add(model);group.add(normalized);occluded.add(accentShell);loaded=true;
    return true;
   }).catch(()=>false).finally(()=>{pending=null;});
   return pending;
  },
  frame(pose,route,opacity,overlap=0){
   group.visible=loaded&&!!pose&&opacity>.025;
   occluded.visible=group.visible&&overlap>.015;
   accent.opacity=.25*overlap;
   if(!group.visible)return;
   group.position.set(route.center(pose.z)+pose.x,.045,-pose.z);
   group.rotation.y=-route.heading(pose.z)-pose.yaw;
   for(const {material,opacity:base} of materials.values())material.opacity=base*opacity;
  },
 };
}
