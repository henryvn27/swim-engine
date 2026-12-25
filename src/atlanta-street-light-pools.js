// Bounded actual rendering lights for the already-rendered OSM lamp heads.
// Photometry, color and cone are illustrative, not measured luminaire data.
// Four reusable non-shadowed spotlights illuminate the closest rendered
// surfaces directly; no flat decal, extra mapped locations or physics input.
import * as THREE from 'three';
export function makeAtlantaStreetLightPools(scene){
 const lights=Array.from({length:4},()=>{
  const l=new THREE.SpotLight(0xffe4c2,0,26,.96,.92,2);
  l.name='Atlanta illustrative mapped-lamp light pool';l.castShadow=false;
  return l;
 });
 let positions=[],amount=0,attached=false;
 function set(group,strength){
  amount=Math.max(0,Math.min(1,strength));positions=[];
  if(!amount){if(attached)for(const l of lights){scene.remove(l,l.target);l.intensity=0;}attached=false;return;}
  group.updateMatrixWorld(true);const instance=new THREE.Matrix4(),head=new THREE.Vector3();
  group.traverse(o=>{
   if(!o.isInstancedMesh||!o.userData.atlantaLampHead)return;
   for(let i=0;i<o.count;i++){o.getMatrixAt(i,instance);head.setFromMatrixPosition(instance).applyMatrix4(o.matrixWorld);if([head.x,head.y,head.z].every(Number.isFinite))positions.push({p:head.clone(),intensity:o.geometry.type==='CylinderGeometry'?120:300});}
  });
  if(!attached){for(const l of lights)scene.add(l,l.target);attached=true;}
  for(const l of lights)l.intensity=0;
 }
 function position(camera){
  if(!attached)return;
  const near=positions.map(q=>({...q,d:q.p.distanceToSquared(camera.position)})).filter(q=>q.d<=64*64).sort((a,b)=>a.d-b.d).slice(0,lights.length);
  for(let i=0;i<lights.length;i++){
   const l=lights[i],site=near[i],p=site?.p;
   l.intensity=p?amount*site.intensity:0;
   if(p){l.position.set(p.x,p.y-.05,p.z);l.target.position.set(p.x,p.y-9,p.z);l.target.updateMatrixWorld(true);}
  }
 }
 return {set,position};
}
