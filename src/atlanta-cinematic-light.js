// Cinematic local review lighting for actual mapped geometry. Not a measured
// simulation of building lights or the meteorological state of Atlanta.
import * as THREE from 'three';
import {makeAtlantaStreetLightPools} from './atlanta-street-light-pools.js';
const palettes={
 day:{horizon:0xb4cada,zenith:0x487caf,fog:0xa9bed0,hemiSky:0xeaf2ff,hemiGround:0x65755c,hemi:2.35,sunColor:0xfff2df,sun:2.15,direction:[-.48,.83,-.28],glow:0xfff2d6,disk:.010,lights:0},
 sunset:{horizon:0xf7a477,zenith:0x526fa5,fog:0x9d8291,hemiSky:0xc4ccec,hemiGround:0x6c4439,hemi:1.22,sunColor:0xffbd7e,sun:2.9,direction:[-.91,.25,-.33],glow:0xffc58a,disk:.016,lights:.23},
 night:{horizon:0x304367,zenith:0x071225,fog:0x202d48,hemiSky:0x7b9bc9,hemiGround:0x515663,hemi:.85,sunColor:0xc1d5ff,sun:.55,direction:[.39,.81,-.42],glow:0xc4d6f6,disk:.010,lights:.95}
};
export function makeAtlantaCinematicLight(scene,hemi,sun){
 const uniform={horizon:{value:new THREE.Color()},zenith:{value:new THREE.Color()},glow:{value:new THREE.Color()},sunDirection:{value:new THREE.Vector3()},disk:{value:.01}};
 const sky=new THREE.Mesh(new THREE.SphereGeometry(6800,32,16),new THREE.ShaderMaterial({
  uniforms:uniform,side:THREE.BackSide,depthWrite:false,fog:false,
  vertexShader:'varying vec3 direction; void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'uniform vec3 horizon,zenith,glow,sunDirection;uniform float disk;varying vec3 direction;void main(){vec3 d=normalize(direction);float h=pow(clamp(d.y,0.0,1.0),0.48);vec3 c=mix(horizon,zenith,h);float sd=dot(d,sunDirection);float halo=pow(max(sd,0.0),28.0)*.18;float core=smoothstep(cos(disk*1.45),cos(disk),sd);c=mix(c,glow,min(1.0,halo+core));gl_FragColor=vec4(c,1.0); #include <colorspace_fragment> }'.replace(' #include','\n#include').replace('fragment> }','fragment>\n}')
 }));
 sky.frustumCulled=false;sky.renderOrder=-100;scene.add(sky);
 // Local practical light from the Fox canopy, not a citywide bloom effect.
 // Position is on the authored public facade; it follows the currently
 // loaded model and is disabled when the landmark is not present.
 const foxPractical=[new THREE.PointLight(0xffc680,0,13,2),new THREE.PointLight(0xffc680,0,13,2)];
 scene.add(...foxPractical);
 const streetLights=makeAtlantaStreetLightPools(scene);
 function lightFox(group,amount){
  let fox=null;group.traverse(o=>{if(o.userData.landmark&&o.userData.model==='fox')fox=o;});
  for(let i=0;i<foxPractical.length;i++){
   const l=foxPractical[i];l.intensity=fox?amount*60:0;
   if(fox){fox.updateMatrixWorld(true);l.position.copy(fox.localToWorld(new THREE.Vector3(55.1,4.5,-5.9+(i?2.4:-2.4))));}
  }
 }
 // Only the explicitly tagged, already-rendered generic window panes and
 // existing mapped lamp heads become emissive; no new fictitious buildings.
 function illuminate(group,amount){
  // Reuse the actual window transforms. A deterministic subset receives a
  // warm or cool light so nighttime footage doesn't make every office glow.
  const targets=[];group.traverse(o=>{if(o.isMesh&&(o.userData.atlantaWindow||o.userData.atlantaLampHead||o.userData.foxMarqueeLight))targets.push(o);});
  for(const o of targets){
   if(!o.userData.cinematicMaterial){const old=o.material;o.material=old.clone();o.userData.cinematicMaterial=true;}
   if(o.userData.foxMarqueeLight){if(o.material.emissive){o.material.emissive.set(o.material.color.getHex()===0xffdf9e?0xffbe62:0xf2c17a);o.material.emissiveIntensity=.55+amount*3.2;}continue;}
   if(o.material.emissive){o.material.emissive.set(o.userData.atlantaLampHead?0xffd398:0x8ca2be);o.material.emissiveIntensity=amount*(o.userData.atlantaLampHead?2.1:.08);}
   if(!o.userData.atlantaWindow||!o.isInstancedMesh)continue;
   if(!o.userData.filmPanes){
    const warm=[],cool=[],m=new THREE.Matrix4(),out=new THREE.Matrix4(),shift=new THREE.Matrix4().makeTranslation(0,0,.025);
    for(let i=0;i<o.count;i++){
     o.getMatrixAt(i,m);const e=m.elements,hash=(Math.floor(e[12]*79)^Math.floor(e[13]*193)^Math.floor(e[14]*157))>>>0;
     const rand=((Math.imul(hash,2654435761)>>>0)%100);
     if(rand<31)(rand<21?warm:cool).push(out.multiplyMatrices(m,shift).clone());
    }
    o.userData.filmPanes=[warm,cool].map((values,i)=>{
     const pane=new THREE.InstancedMesh(o.geometry,new THREE.MeshBasicMaterial({color:i?0xc7deff:0xffcf88,side:THREE.DoubleSide}),values.length);
     values.forEach((matrix,j)=>pane.setMatrixAt(j,matrix));pane.instanceMatrix.needsUpdate=true;pane.visible=false;o.add(pane);return pane;
    });
   }
   for(const [i,pane] of o.userData.filmPanes.entries()){
    pane.visible=amount>.15;pane.material.color.set(i?0xc7deff:0xffcf88).multiplyScalar(amount>.5?.90:.22);
   }
  }
 }
 function set(mode,group){
  const p=palettes[mode];if(!p)throw Error('Unknown Atlanta cinematic lighting');
  scene.fog.color.set(p.fog);scene.fog.density=mode==='night'?.00085:.00065;
  hemi.color.set(p.hemiSky);hemi.groundColor.set(p.hemiGround);hemi.intensity=p.hemi;
  sun.color.set(p.sunColor);sun.intensity=p.sun;sun.position.set(...p.direction).multiplyScalar(8000);
  uniform.horizon.value.set(p.horizon);uniform.zenith.value.set(p.zenith);uniform.glow.value.set(p.glow);uniform.sunDirection.value.set(...p.direction).normalize();uniform.disk.value=p.disk;
  illuminate(group,p.lights);lightFox(group,p.lights);streetLights.set(group,p.lights);
 }
 return {set,position:camera=>{sky.position.copy(camera.position);streetLights.position(camera);}};
}
