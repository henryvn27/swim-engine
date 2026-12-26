import * as T from 'three';
// A stationary incident reuses the exact existing licensed sedan shell.
// No fetch, traffic/physics changes, new mesh topology, or shared material
// mutation. The hood fire is an illustrative fictional exterior-only effect.
const PAINT=/carpaint/i;
export function incidentWreckTier(fleet,compact=false){
 for(const key of (compact?['sedan-mobile','sedan-low','sedan']:['sedan','sedan-low','sedan-mobile']))if(fleet?.get(key)?.length)return key;
 return null;
}
function scorchedMaterial(source,actor){
 const m=source.clone();
 // Do not inherit active brake/headlight/emergency shaders or instance
 // uniforms. Geometry is read-only and existing material textures reused.
 m.onBeforeCompile=()=>{};m.customProgramCacheKey=()=> 'incident-static-fleet-v1';
 m.emissive?.set(0);if('emissiveIntensity' in m)m.emissiveIntensity=0;
 if(!PAINT.test(m.name)||!m.isMeshStandardMaterial)return m;
 m.color.setHex(actor.color??0x59484a);
 m.roughness=Math.max(.66,m.roughness);m.metalness=Math.min(.22,m.metalness);
 // Soft, uneven soot localized to the measured forward body/hood.
 // No displacement, alpha holes, injuries, copied damage textures or
 // altered physical state. Back/sides retain recognizable base finish.
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 vWreckLocal;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWreckLocal=position;');
  shader.fragmentShader='varying vec3 vWreckLocal;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 float front=1.0-smoothstep(-1.90,-.65,vWreckLocal.z);
 float ashNoise=.53+.22*sin(vWreckLocal.x*23.0+vWreckLocal.z*11.0)*sin(vWreckLocal.z*17.0-vWreckLocal.y*13.0)+.12*sin(vWreckLocal.x*63.0+vWreckLocal.z*41.0);
 float wreckChar=clamp(front*(.48+.52*ashNoise)*smoothstep(.19,.64,vWreckLocal.y),0.0,1.0);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.022,.014,.010)*( .72+.56*ashNoise ),wreckChar);`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.98,wreckChar);');
  shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor*=1.0-.80*wreckChar;');
 };
 m.customProgramCacheKey=()=> 'incident-scorched-fleet-v1';m.needsUpdate=true;return m;
}
export function createFleetWreck(batches,actor){
 if(actor?.incidentRole!=='wreck'||actor?.type!=='sedan'||!Array.isArray(batches)||!batches.length||![actor.width,actor.height,actor.length].every(v=>Number.isFinite(v)&&v>0))return null;
 const group=new T.Group();group.name='RoadsideWreck';
 const model=new T.Group();model.name='IncidentFleetSedan';group.add(model);
 const owned=new Map();
 const dispose=()=>{for(const material of owned.values())material.dispose();group.removeFromParent();};
 for(const part of batches){
  const mesh=part?.mesh,source=mesh?.material,geometry=mesh?.geometry;
  if(!geometry?.attributes?.position?.count||!source){dispose();return null;}
  const clone=m=>{if(!owned.has(m))owned.set(m,scorchedMaterial(m,actor));return owned.get(m);};
  const material=Array.isArray(source)?source.map(clone):clone(source);
  const o=new T.Mesh(geometry,material);o.name=mesh.name||'FleetSedanPart';if(part.local?.isMatrix4)o.applyMatrix4(part.local);
  o.castShadow=true;o.receiveShadow=true;model.add(o);
 }
 group.updateMatrixWorld(true);
 const b=new T.Box3().setFromObject(model),s=b.getSize(new T.Vector3());
 if(!s.toArray().every(v=>Number.isFinite(v)&&v>.1)||!owned.size||![...owned.keys()].some(m=>PAINT.test(m.name))){dispose();return null;}
 // Never enlarge the recognizable source shell to fill the deliberately
 // broad safety cuboid. Only shrink dimensions that exceed its envelope.
 model.scale.set(Math.min(1,actor.width/s.x),Math.min(1,actor.height/s.y),Math.min(1,actor.length/s.z));
 const center=b.getCenter(new T.Vector3());model.position.set(-center.x*model.scale.x,-b.min.y*model.scale.y,-center.z*model.scale.z);
 group.updateMatrixWorld(true);
 // Scene geometry already normalized nose -Z. Derive the flame base from
 // actual body paint ahead of the windshield, not a guessed world offset.
 const r=new T.Raycaster(),hoodZ=-actor.length*.37;let anchor=null;
 hood:for(const x of [0,.12,-.12])for(const z of [hoodZ,hoodZ-.15,hoodZ+.15]){
  r.set(new T.Vector3(x,actor.height+.5,z),new T.Vector3(0,-1,0));
  const hit=r.intersectObject(model,true)[0];if(!hit)continue;
  const mat=Array.isArray(hit.object.material)?hit.object.material[hit.face.materialIndex]:hit.object.material;
  if(PAINT.test(mat?.name)&&hit.point.y>.30&&hit.point.y<actor.height){anchor=hit.point.clone().add(new T.Vector3(0,.035,0));break hood;}
 }
 if(!anchor){dispose();return null;}
 group.userData.fleetWreck=true;
 return {group,model,anchor,dispose};
}
export function fireParticleOrigin(car,anchor){car.updateWorldMatrix(true,false);return car.localToWorld(anchor.clone());}
