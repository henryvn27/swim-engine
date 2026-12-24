const rad=Math.PI/180, clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const STALE=900;
export class TiltSteering {
 constructor(){this.reset();}
 reset(){this.center=null;this.angle=null;this.sampledAt=-Infinity;this.steering=0;}
 sample(beta,gamma,angle,now){
  if(!Number.isFinite(beta)||!Number.isFinite(gamma))return false;
  const sideways=Math.sin(gamma*rad)*Math.cos(beta*rad)*Math.cos(angle*rad)+Math.sin(beta*rad)*Math.sin(angle*rad);
  if(this.center===null||angle!==this.angle||now-this.sampledAt>STALE){this.center=sideways;this.angle=angle;}
  this.sampledAt=now;
  const delta=sideways-this.center, amplitude=clamp((Math.abs(delta)-.055)/.40,0,1);
  this.steering=Math.sign(delta)*amplitude;return true;
 }
 read(now){return now-this.sampledAt<=STALE?this.steering:0;}
}
export class TouchDrive {
 constructor(){this.pointers=new Map();this.current=0;}
 press(id,key){this.pointers.set(id,key);}
 release(id){this.pointers.delete(id);}
 held(key){return [...this.pointers.values()].includes(key);}
 clear(){this.pointers.clear();this.current=0;}
 pedals(){const brake=+this.held('brake');return {throttle:brake?0:+this.held('throttle'),brake};}
 steer(dt,tilt){
  const manual=this.held('right')||this.held('left');
  const target=manual?+this.held('right')-+this.held('left'):tilt;
  if(!target&&!manual){this.current=0;return 0;}
  const ramp=manual?11:8;
  this.current+=clamp(target-this.current,-dt*ramp,dt*ramp);
  return this.current;
 }
}
export function mountTouchControls(root,{schedule,canDrive,allowTiltUi=true}){
 const driving=new TouchDrive(),tilt=new TiltSteering(),keys=[...root.querySelectorAll('[data-input]')],button=root.querySelector('#tilt-toggle'),status=root.querySelector('#tilt-status');
 let enabled=false,waiting=false,request=0,timeout=0;
 const feedback=()=>{for(const key of keys)key.toggleAttribute('data-held',driving.held(key.dataset.input));};
 const set=(state,message='')=>{
  if(!button||!status)return;
  enabled=state==='on';waiting=state==='waiting';button.setAttribute('aria-pressed',String(enabled));
  button.textContent=enabled?'Tilt on':waiting?'Starting tilt…':'Tilt steering';
  status.textContent=message;
 };
 const clear=()=>{driving.clear();tilt.reset();feedback();};
 for(const key of keys){
  key.addEventListener('pointerdown',e=>{
   if(!canDrive()||e.button!==0)return;
   e.preventDefault();
   key.setPointerCapture(e.pointerId);driving.press(e.pointerId,key.dataset.input);feedback();schedule();
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])key.addEventListener(event,e=>{driving.release(e.pointerId);feedback();schedule();});
 }
 if(button&&status&&allowTiltUi)button.onclick=async()=>{
  const attempt=++request;clearTimeout(timeout);tilt.reset();
  if(enabled||waiting){set('off');return;}
  const orientation=window.DeviceOrientationEvent;
  if(!orientation){set('off','Motion unavailable. Use the arrows.');return;}
  set('waiting');
  try{
   if(typeof orientation.requestPermission==='function'&&await orientation.requestPermission()!=='granted'){
    if(attempt===request)set('off','Motion denied. Use the arrows.');return;
   }
  }catch{if(attempt===request)set('off','Motion unavailable. Use the arrows.');return;}
  if(attempt!==request||!waiting)return;
  timeout=setTimeout(()=>set('off','No motion detected. Use the arrows.'),1800);
 };
 window.addEventListener('deviceorientation',event=>{
  if((!enabled&&!waiting)||!canDrive())return;
  const angle=(Number.isFinite(window.orientation)?window.orientation:screen.orientation?.angle||0);
  if(!tilt.sample(event.beta,event.gamma,angle,performance.now()))return;
  if(waiting){clearTimeout(timeout);set('on','Tilt active. Arrows still work.');}
  schedule();
 });
 window.addEventListener('orientationchange',clear);
 screen.orientation?.addEventListener('change',clear);
 return {clear,held:key=>driving.held(key),pedals:()=>driving.pedals(),steer:(dt,allowTilt)=>driving.steer(dt,enabled&&allowTilt?tilt.read(performance.now()):0)};
}
