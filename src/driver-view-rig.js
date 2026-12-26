// Player-only regular SWIM presentation rig. No simulation mutations, GPU
// targets, sensor camera dependencies, or traffic-scene modifications.
import {CAMERA_MODE,resolveCameraMode,mountedCameraPose} from './driver-view.js';
import {frontAxleSteering,steeringWheelTarget,advanceSteeringWheel} from './driver-wheel.js';
import {makeCockpitBackfacePaint} from './driver-interior-paint.js';
export {frontAxleSteering} from './driver-wheel.js';
const {CHASE,FORWARD,HOOD,COCKPIT}=CAMERA_MODE;
const origin={position:[0,0,0],quaternion:[0,0,0,1]};
export class DriverViewRig{
 constructor(T,player,camera,profile){
  this.player=player;this.camera=camera;this.profile=profile;this.T=T;
  this.target=new T.Vector3();this.cabin=null;this.cabinFailed=false;
  this.optics=null;this.hiddenGlass=new Map();this.lastMounted=null;this.lastRear=false;
  this.wheelAngle=0;this.lastAxleSteering=0;this.lastWheelTarget=0;
  this.interiorMesh=null;this.interiorOriginal=null;this.interiorVariant=null;
  this.hoodValid=!!mountedCameraPose(profile?.hoodMount,origin);
 }
 capabilities(){
  const ready=!!this.player.userData.heroReady;
  return {hood:ready&&this.hoodValid,cockpit:ready&&!this.cabinFailed&&steeringWheelTarget(.01,this.profile?.steering)>0&&(!this.profile?.interiorPaint||!!this.interiorMesh)&&typeof this.profile?.createCockpit==='function'};
 }
 registerInteriorSurface(mesh){
  const selector=this.profile?.interiorPaint,material=mesh?.material;
  if(!selector||!mesh?.isMesh||(mesh.userData?.name??mesh.name)!==selector.sourceNode||Array.isArray(material)||
     material?.name!==selector.material||!material.isMeshStandardMaterial||material.side!==this.T.DoubleSide)return false;
  let ancestor=mesh.parent;while(ancestor&&ancestor!==this.player)ancestor=ancestor.parent;
  if(ancestor!==this.player)return false;
  this.interiorMesh=mesh;this.interiorOriginal=material;return true;
 }
 activateInteriorPaint(){
  if(!this.profile?.interiorPaint)return true;
  if(!this.interiorMesh)return false;
  this.interiorVariant??=makeCockpitBackfacePaint(this.T,this.interiorOriginal);
  if(!this.interiorVariant)return false;
  this.interiorVariant.color.copy(this.interiorOriginal.color);
  this.interiorMesh.material=this.interiorVariant;return true;
 }
 restoreInteriorPaint(){
  if(this.interiorMesh&&this.interiorMesh.material===this.interiorVariant)this.interiorMesh.material=this.interiorOriginal;
 }
 withExteriorPaint(callback){
  const wasActive=!!this.interiorMesh&&this.interiorMesh.material===this.interiorVariant;
  const glass=[...this.hiddenGlass];
  if(!wasActive&&!glass.length)return callback();
  this.restoreInteriorPaint();
  for(const [mesh,visible] of glass)mesh.visible=visible;
  try{return callback();}finally{
   if(wasActive)this.interiorMesh.material=this.interiorVariant;
   for(const [mesh] of glass)mesh.visible=false;
  }
 }
 ensureCabin(){
  if(this.cabin)return true;
  if(this.cabinFailed)return false;
  let cabin;
  try{
   cabin=this.profile.createCockpit(this.T);
   if(!cabin?.group?.isObject3D||!cabin?.wheelPivot?.isObject3D||typeof cabin.update!=='function'||
      !mountedCameraPose(cabin.eyeMount,origin))throw new Error('Invalid driver cockpit asset');
   cabin.group.visible=false;this.player.add(cabin.group);this.cabin=cabin;return true;
  }catch(error){
   cabin?.dispose?.();this.cabinFailed=true;return false;
  }
 }
 select(requested,{rear=false,modeAwareRear=false,menu=false,scripted=false}={}){
  let mode=resolveCameraMode(requested,this.capabilities());
  let mounted=mode>=HOOD&&(!rear||modeAwareRear)&&!menu&&!scripted?mode:null;
  if(mounted===COCKPIT&&!this.ensureCabin()){mode=FORWARD;mounted=null;}
  const legacy=mode<HOOD?mode:menu||scripted?CHASE:FORWARD;
  const mountedRear=!!(rear&&modeAwareRear&&mounted!==null);
  const resetFrustum=mounted!==this.lastMounted||mountedRear!==this.lastRear;
  this.lastMounted=mounted;this.lastRear=mountedRear;
  return {mode,legacy,mounted,resetFrustum,rear:mountedRear};
 }
 legacyFov(){return this.optics?.fov??this.camera.fov;}
 restoreOptics(){
  if(!this.optics)return;
  const {near,fov}=this.optics;this.camera.near=near;this.camera.fov=fov;this.camera.updateProjectionMatrix();this.optics=null;
 }
 hideCabin(){
  this.restoreInteriorPaint();
  if(this.cabin){this.cabin.group.visible=false;if(this.cabin.rearTrim)this.cabin.rearTrim.visible=false;}
  for(const [mesh,visible] of this.hiddenGlass)mesh.visible=visible;
  this.hiddenGlass.clear();
 }
 apply(selection,snapshot,heroGlass=[],dt=1/60){
  this.hideCabin();
  this.lastAxleSteering=Number.isFinite(snapshot?.driverAxleSteering)?snapshot.driverAxleSteering:frontAxleSteering(snapshot);
  this.lastWheelTarget=steeringWheelTarget(this.lastAxleSteering,this.profile?.steering);
  this.wheelAngle=advanceSteeringWheel(this.wheelAngle,this.lastWheelTarget,dt);
  // Preserve the legacy camera's lens, including its speed-based smoothing.
  // Multiple calls are safe (e.g. tests and rapid presentation switches).
  this.restoreOptics();
  if(selection.mounted===null)return false;
  const mount=selection.mounted===HOOD?(selection.rear?this.profile.rearHoodMount:this.profile.hoodMount):(selection.rear?this.cabin?.rearEyeMount:this.cabin?.eyeMount);
  const pose=mountedCameraPose(mount,{position:this.player.position.toArray(),quaternion:this.player.quaternion.toArray()});
  if(!pose)return false;
  const cockpit=selection.mounted===COCKPIT;
  if(cockpit){
   if(!this.activateInteriorPaint())return false;
   this.cabin.group.visible=true;
   if(this.cabin.rearTrim)this.cabin.rearTrim.visible=selection.rear===true;
   for(const mesh of heroGlass){if(!this.hiddenGlass.has(mesh))this.hiddenGlass.set(mesh,mesh.visible);mesh.visible=false;}
   this.cabin.update({wheelAngle:this.wheelAngle,speed:snapshot?.speed,rpm:snapshot?.rpm});
  }
  this.optics={near:this.camera.near,fov:this.camera.fov};
  this.camera.near=cockpit?.035:.08;this.camera.fov=cockpit?(this.camera.aspect<.7?this.profile.cockpitMobileFov??70:this.profile.cockpitFov??68):65;
  this.camera.position.fromArray(pose.position);this.camera.up.fromArray(pose.up);
  this.target.fromArray(pose.target);this.camera.lookAt(this.target);this.camera.updateProjectionMatrix();
  return true;
 }
}
