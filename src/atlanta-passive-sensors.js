// Local read-only transducers. No map, actor state, pilot or actuation.
// The renderer and Rapier instances are used only inside sensor sampling.
import * as THREE from 'three';
import {CAMERA_WIDTH,CAMERA_HEIGHT,CAMERA_RIG,localOrientation,verticalFov} from './vision-camera-rig.js';
import {sampleForwardRadar} from './vision-ap1-radar.js';
import {sampleUltrasonic} from './vision-ap1-ultrasonic.js';
import {createEgoMotionSensor} from './vision-ego-sensor.js';
import {ATLANTA_MODEL3_VISUAL_FLOOR_OFFSET} from './atlanta-vehicle-scale.js';
export const CITY_PASSIVE_CAMERA=CAMERA_RIG.find(v=>v.id==='front-main');
// Atlanta's loaded car model floor sits .68m below the chassis/hero root.
// The existing optics are specified relative to the model's floor.
export const CITY_CAMERA_FLOOR_OFFSET=ATLANTA_MODEL3_VISUAL_FLOOR_OFFSET;
export function makeCityForwardCamera(){
 return new THREE.PerspectiveCamera(verticalFov(CITY_PASSIVE_CAMERA.hfov,CAMERA_WIDTH/CAMERA_HEIGHT),CAMERA_WIDTH/CAMERA_HEIGHT,.025,160);
}
export function placeCityForwardCamera(camera,hero){
 const [x,y,z]=CITY_PASSIVE_CAMERA.position;
 hero.updateMatrixWorld(true);
 camera.position.copy(hero.localToWorld(new THREE.Vector3(x,y-CITY_CAMERA_FLOOR_OFFSET,z)));
 camera.quaternion.copy(hero.getWorldQuaternion(new THREE.Quaternion())).multiply(localOrientation(CITY_PASSIVE_CAMERA));
 camera.updateMatrixWorld(true);
}
export function flipCameraRGBA(bytes){
 const result=new Uint8ClampedArray(CAMERA_WIDTH*CAMERA_HEIGHT*4),stride=CAMERA_WIDTH*4;
 for(let y=0;y<CAMERA_HEIGHT;y++)result.set(bytes.subarray((CAMERA_HEIGHT-y-1)*stride,(CAMERA_HEIGHT-y)*stride),y*stride);
 return result;
}
export function createCityForwardCapture({renderer,scene,hero,sky}){
 const camera=makeCityForwardCamera(),target=new THREE.WebGLRenderTarget(CAMERA_WIDTH,CAMERA_HEIGHT,{depthBuffer:true});
 target.texture.colorSpace=THREE.SRGBColorSpace;
 const buffer=new Uint8Array(CAMERA_WIDTH*CAMERA_HEIGHT*4);
 return {
  capture(){
   if(renderer.getContext().isContextLost())throw Error('Camera unavailable');
   const saved={target:renderer.getRenderTarget(),viewport:renderer.getViewport(new THREE.Vector4()),scissor:renderer.getScissor(new THREE.Vector4()),scissorTest:renderer.getScissorTest(),sky:sky.position.clone()};
   try{
    placeCityForwardCamera(camera,hero);sky.position.copy(camera.position);
    // setRenderTarget selects the exact target-pixel viewport. setViewport
    // uses logical pixels * DPR and would crop the raster on Retina/mobile.
    renderer.setRenderTarget(target);renderer.setScissorTest(false);
    renderer.clear();renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,CAMERA_WIDTH,CAMERA_HEIGHT,buffer);
    return flipCameraRGBA(buffer);
   }finally{
    renderer.setRenderTarget(saved.target);renderer.setViewport(saved.viewport);renderer.setScissor(saved.scissor);renderer.setScissorTest(saved.scissorTest);sky.position.copy(saved.sky);
   }
  },
  dispose(){target.dispose();}
 };
}
// Capture the packet only after a new actual physics step. The caller updates
// the actual render objects before capture; no asynchronous sensor polling.
// A successful scene/physics replacement invalidates the old generation.
export function createCityPassiveSensorSession({world,body,captureRGB}){
 const motion=createEgoMotionSensor();let time=0,generation=0,nextCapture=0,latest=null,ego=null,stepped=false,enabled=true,captureCount=0;
 function invalidate({delay=0}={}){generation++;latest=null;stepped=false;ego=null;nextCapture=time+delay;}
 return {
  afterStep(dt,reverse){
   if(!Number.isFinite(dt)||dt<=0||dt>.12)throw Error('Invalid passive sensor step');
   time+=dt;
   if(!enabled)return;
   const m=motion.sample(body,reverse,dt);
   ego={speed:m.speed,longitudinal:m.longitudinal,lateral:m.lateral,yawRate:m.yawRate,reverse:m.reverse};stepped=true;
  },
  capture(){
   if(!enabled||!stepped||!ego||time+1e-8<nextCapture)return null;
   // Both sets of rays and RGB observe the same post-step physics time.
   // Clear previous packet before a potentially failing capture.
   latest=null;stepped=false;nextCapture=time+.1;
   const rgba=captureRGB();
   if(!(rgba instanceof Uint8ClampedArray)||rgba.length!==CAMERA_WIDTH*CAMERA_HEIGHT*4)throw Error('Invalid passive camera raster');
   const camera={id:CITY_PASSIVE_CAMERA.id,time,width:CAMERA_WIDTH,height:CAMERA_HEIGHT,rgba};
   const radar=sampleForwardRadar(world,body,{time}),ultrasonic=sampleUltrasonic(world,body,{time});
   latest={generation,time,camera,radar,ultrasonic,ego:{...ego}};captureCount++;
   return latest;
  },
  invalidate,
  setEnabled(value){const next=Boolean(value);if(next!==enabled){enabled=next;invalidate();}},
  latest(){return latest?structuredClone(latest):null;},
  stats(){return{generation,time,enabled,fresh:!!latest,captureTime:latest?.time??null,captureCount};}
 };
}
