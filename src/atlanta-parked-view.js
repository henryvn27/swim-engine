// Instanced stationary exterior models shared by every Atlanta scene.
// Caller supplies already license-cleared GLTF scene objects per catalog.
import * as THREE from 'three';
import {PARKED_TYPES} from './atlanta-parked-vehicles.js';
const paintName=/carpaint|paintblue|^body$|^paint_carla-/i;
export function buildParkedFleetGroup(poses,sources){
 const group=new THREE.Group();group.name='Atlanta fictional parked cars';
 const matrix=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(0,0,0,'YXZ'),pos=new THREE.Vector3(),one=new THREE.Vector3(1,1,1),color=new THREE.Color();
 const templates=new Map();
 for(const [type,spec] of Object.entries(PARKED_TYPES)){
  const rows=poses.filter(p=>p.type===type);if(!rows.length)continue;
  const scene=sources[type];if(!scene)throw Error('Parked car model unavailable: '+type);
  // Existing traffic assets have distinct authored forward axes. Normalize
  // their actual aggregate bounds into meters, local front at negative Z.
  const root=new THREE.Group(),model=scene.clone(true);model.rotation.y+=spec.yaw;root.add(model);root.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(root),size=box.getSize(new THREE.Vector3()),centre=box.getCenter(new THREE.Vector3());
  if(![size.x,size.y,size.z].every(n=>Number.isFinite(n)&&n>.01))throw Error('Invalid parked model');
  const correction=new THREE.Matrix4().makeScale(spec.modelWidth/size.x,spec.height/size.y,spec.length/size.z).multiply(new THREE.Matrix4().makeTranslation(-centre.x,-box.min.y,-centre.z));
  root.traverse(o=>{
   if(!o.isMesh)return;
   if(Array.isArray(o.material))throw Error('Unexpected multi-material parked mesh');
   const geo=o.geometry.clone();geo.applyMatrix4(correction.clone().multiply(o.matrixWorld));
   const painted=paintName.test(o.material.name??''),material=o.material.clone();
   if(painted)material.color.set(0xffffff);
   // A stationary scene has no brake/indicator authority. No fake emergency
   // lights or signaling state on the parked population.
   const im=new THREE.InstancedMesh(geo,material,rows.length);im.castShadow=true;im.receiveShadow=true;
   for(const [i,p] of rows.entries()){
    e.set(p.pitch??0,p.yaw,p.roll??0,'YXZ');q.setFromEuler(e);pos.set(p.x,p.y+.008,p.z);matrix.compose(pos,q,one);im.setMatrixAt(i,matrix);if(painted)im.setColorAt(i,color.setHex(p.color));
   }
   im.computeBoundingSphere();im.computeBoundingBox();group.add(im);
  });
  templates.set(type,rows.length);
 }
 group.userData.parkedCounts=Object.fromEntries(templates);group.userData.parkedVehicles=poses.length;
 return group;
}
