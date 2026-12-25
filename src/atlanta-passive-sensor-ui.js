import './atlanta-passive-sensors.css';
import {CAMERA_WIDTH,CAMERA_HEIGHT} from './vision-camera-rig.js';
import {createCityForwardCapture,createCityPassiveSensorSession} from './atlanta-passive-sensors.js';
import {plotUltrasonic} from './vision-ap1-ultrasonic-view.js';
const context=c=>c.getContext('2d');
function clearPlot(c){const x=context(c);x.fillStyle='#191b1d';x.fillRect(0,0,c.width,c.height);return x;}
function drawRadar(c,packet){
 const ctx=clearPlot(c),cx=c.width/2,cy=c.height-7,scale=(c.height-14)/120,r=120*scale,a=Math.PI/9;
 ctx.strokeStyle='#656a6d';ctx.lineWidth=1;
 ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx-Math.sin(a)*r,cy-Math.cos(a)*r);ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.sin(a)*r,cy-Math.cos(a)*r);ctx.stroke();
 for(const d of [30,60,90,120]){ctx.beginPath();ctx.arc(cx,cy,d*scale,-Math.PI/2-a,-Math.PI/2+a);ctx.stroke();}
 ctx.fillStyle='#66b1ff';for(const {bearingDeg,rangeM} of packet.returns){const angle=bearingDeg*Math.PI/180;ctx.beginPath();ctx.arc(cx+Math.sin(angle)*rangeM*scale,cy-Math.cos(angle)*rangeM*scale,2,0,Math.PI*2);ctx.fill();}
}
function drawSonar(c,packet){
 const ctx=clearPlot(c),cx=c.width/2,cy=c.height/2,scale=Math.min(c.width/15,c.height/15);
 ctx.strokeStyle='#aaaeb2';ctx.strokeRect(cx-.94*scale,cy-2.34*scale,1.88*scale,4.68*scale);
 for(const {start,end} of plotUltrasonic(packet,{cx,cy,scale})){
  ctx.fillStyle=end?'#66b1ff':'#888d91';ctx.beginPath();ctx.arc(start.x,start.y,2,0,2*Math.PI);ctx.fill();
  if(end){ctx.strokeStyle='#66b1ff';ctx.beginPath();ctx.moveTo(start.x,start.y);ctx.lineTo(end.x,end.y);ctx.stroke();ctx.beginPath();ctx.arc(end.x,end.y,2,0,2*Math.PI);ctx.fill();}
 }
}
export function mountCityPassiveSensors({renderer,scene,hero,sky,world,body}){
 const panel=document.createElement('details');panel.id='atlanta-passive-sensors';panel.open=!matchMedia('(orientation: portrait) and (pointer: coarse), (orientation: portrait) and (max-width: 700px)').matches;
 panel.innerHTML='<summary>Sensor bench <span>Manual only</span></summary><div class="city-sensor-grid"><figure class="city-camera"><canvas width="320" height="180" aria-label="Actual forward camera RGB"></canvas><figcaption><span class="city-full-caption">Forward camera · RGB</span><span class="city-compact-caption" aria-hidden="true">Camera · RGB</span></figcaption></figure><figure><canvas class="city-radar" width="160" height="90" aria-label="Radar echo ranges and bearings"></canvas><figcaption><span class="city-full-caption">Radar · 120 m</span><span class="city-compact-caption" aria-hidden="true">Radar · 120 m</span></figcaption></figure><figure><canvas class="city-sonar" width="160" height="90" aria-label="Twelve ultrasonic stations and measured echoes"></canvas><figcaption><span class="city-full-caption">Ultrasonic · 12 stations</span><span class="city-compact-caption" aria-hidden="true">12 ultrasonic</span></figcaption></figure></div><div class="city-sensor-status" role="status">Waiting for fresh sensor frame</div>';
 const camera=panel.querySelector('.city-camera canvas'),radar=panel.querySelector('.city-radar'),sonar=panel.querySelector('.city-sonar'),status=panel.querySelector('.city-sensor-status');
 if(camera.width!==CAMERA_WIDTH||camera.height!==CAMERA_HEIGHT||![camera,radar,sonar].every(c=>context(c)))throw Error('Camera panel unavailable');
 const capture=createCityForwardCapture({renderer,scene,hero,sky}),session=createCityPassiveSensorSession({world,body,captureRGB:capture.capture});
 let disposed=false,frameFault=false;
 function clear(reason='Waiting for fresh sensor frame'){
  try{clearPlot(camera);clearPlot(radar);clearPlot(sonar);}catch{}status.textContent=reason;panel.dataset.fresh='false';
 }
 function invalidate(reason){session.invalidate();clear(reason);}
 function syncVisibility(){
  if(disposed)return;const enabled=panel.open&&!document.hidden;if(enabled===session.stats().enabled)return;session.setEnabled(enabled);clear(enabled?'Waiting for fresh sensor frame':'Sensor bench paused');
 }
 panel.addEventListener('toggle',syncVisibility);document.addEventListener('visibilitychange',syncVisibility);
 document.body.append(panel);clear();syncVisibility();
 return {
  afterStep(dt,reverse){if(disposed)return;try{session.afterStep(dt,reverse);}catch{invalidate('Ego measurement unavailable');}},
  frame(consistent=true){if(disposed||document.hidden||!panel.open)return;
   if(!consistent){if(!frameFault){frameFault=true;invalidate('Scene and echo frame unavailable');}return;}
   if(frameFault){frameFault=false;invalidate();return;}try{
   const p=session.capture();if(!p)return;
   context(camera).putImageData(new ImageData(p.camera.rgba,CAMERA_WIDTH,CAMERA_HEIGHT),0,0);
   drawRadar(radar,p.radar);drawSonar(sonar,p.ultrasonic);
   status.textContent=(p.ego.speed*2.23694).toFixed(0)+' mph · '+p.radar.returns.length+' radar echoes · '+p.ultrasonic.sensors.filter(x=>x.rangeM!==null).length+'/12 ultrasonic echoes';
   panel.dataset.fresh='true';
  }catch{session.invalidate({delay:.1});clear('Sensor frame unavailable');}},
  invalidate,
  latest:()=>session.latest(),
  stats:()=>session.stats(),
  dispose(){if(disposed)return;disposed=true;session.setEnabled(false);panel.removeEventListener('toggle',syncVisibility);document.removeEventListener('visibilitychange',syncVisibility);capture.dispose();panel.remove();}
 };
}
