// Experimental simulation sensor rig. Exterior topology: 2017–2023 Model 3,
// Tesla owner manual: https://www.tesla.com/ownersmanual/2017_2023_model3/en_gb/GUID-682FF4A7-D083-4C95-925A-5EE3752F4865.html
// Positions and fields of view are estimates for SWIM's mesh, not measured Tesla calibration.
import * as T from 'three';
import {createLaneEvidenceGate} from './camera-lane-gate.js';
import {CameraPreviewAtlas} from './camera-preview-atlas.js';
import {evidencePath} from './vision-lane-overlay.js';
export const CAMERA_WIDTH=320,CAMERA_HEIGHT=180;
export const CAMERA_RIG=Object.freeze([
 {id:'front-narrow',label:'Windshield · narrow',position:[-.07,1.45,-.36],yaw:0,pitch:-3,hfov:35},
 {id:'front-main',label:'Windshield · main',position:[0,1.45,-.36],yaw:0,pitch:-5,hfov:60},
 {id:'front-wide',label:'Windshield · wide',position:[.07,1.45,-.36],yaw:0,pitch:-7,hfov:112},
 {id:'left-pillar',label:'Left pillar',position:[-.94,1.19,.03],yaw:65,pitch:-4,hfov:92},
 {id:'right-pillar',label:'Right pillar',position:[.94,1.19,.03],yaw:-65,pitch:-4,hfov:92},
 {id:'left-repeater',label:'Left fender',position:[-.95,.78,-1.05],yaw:136,pitch:-4,hfov:100},
 {id:'right-repeater',label:'Right fender',position:[.95,.78,-1.05],yaw:-136,pitch:-4,hfov:100},
 {id:'rear',label:'Rear plate',position:[0,.73,2.31],yaw:180,pitch:-9,hfov:105},
].map(d=>Object.freeze({...d,position:Object.freeze(d.position)})));
export function localOrientation(config){
  return new T.Quaternion().setFromEuler(new T.Euler(T.MathUtils.degToRad(config.pitch),T.MathUtils.degToRad(config.yaw),0,'YXZ'));
}
export function verticalFov(horizontal,aspect){return T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(horizontal)/2)/aspect));}
export class TeslaCameraLab{
 constructor(panel,{sensorIds=null,perceptionIds=['front-main']}={}){
  this.perceptionIds=new Set(perceptionIds);this.roadPerceptionIds=new Set(perceptionIds);this.parkingMode=false;this.sideObserver=null;this.sideDirection=null;this.sideObservations=new Map();this.sideNext=0;this.panel=panel;this.primaryView=null;this.active=false;this.nextCapture=0;this.frame=0;this.frames=null;this.previewIndex=0;this.nextPreview=0;this.captureCount=0;this.laneGate=createLaneEvidenceGate();
  this.rig=CAMERA_RIG.filter(config=>!sensorIds||sensorIds.includes(config.id)).map(config=>{
   const canvas=document.createElement('canvas');canvas.width=CAMERA_WIDTH;canvas.height=CAMERA_HEIGHT;canvas.dataset.sensor=config.id;
   const figure=document.createElement('figure'),label=document.createElement('figcaption');figure.dataset.camera=config.id;
   if(panel.id==='vision-sensors'){
    const short={'front-main':sensorIds?.length===1?'Forward camera':'Front main','front-wide':'Front wide','front-narrow':'Front narrow','left-pillar':'Left pillar','right-pillar':'Right pillar','left-repeater':'Left fender','right-repeater':'Right fender','rear':'Rear'};
    const image=document.createElement('div');image.className='vision-feed-image';image.append(canvas);
    figure.setAttribute('role','button');figure.tabIndex=0;figure.setAttribute('aria-label','View '+short[config.id]);
    const select=()=>this.selectView(this.primaryView?.config.id===config.id?null:config.id);figure.addEventListener('click',select);figure.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();select();}});
    label.textContent=short[config.id];const tag=document.createElement('span');tag.className='vision-feed-tag';tag.textContent=config.id==='front-main'?'Steering':this.perceptionIds.has(config.id)?'Lane check':'Preview';label.append(tag);
    if(config.id==='front-main'){
     image.insertAdjacentHTML('beforeend','<svg id="vision-camera-overlay" viewBox="0 0 320 180" aria-hidden="true" data-state="searching"><path id="vision-overlay-left"/><path id="vision-overlay-right"/></svg>');
    }else if(['front-wide','front-narrow'].includes(config.id)&&this.perceptionIds.has(config.id)){
     const name=config.id==='front-wide'?'wide':'narrow';image.insertAdjacentHTML('beforeend','<svg id="vision-'+name+'-overlay" viewBox="0 0 320 180" aria-hidden="true" data-state="searching"><path/><path/></svg>');
    }
    if(config.id.includes('pillar')||config.id.includes('repeater'))image.insertAdjacentHTML('beforeend','<svg class="vision-side-overlay" viewBox="0 0 96 54" aria-hidden="true"><rect/></svg>');
    figure.append(image,label);
   }else{label.textContent=config.label;figure.append(canvas,label);}
   panel.querySelector('.sensor-grid').append(figure);
   return {config,canvas,figure,label,context:canvas.getContext('2d'),camera:new T.PerspectiveCamera(verticalFov(config.hfov,CAMERA_WIDTH/CAMERA_HEIGHT),CAMERA_WIDTH/CAMERA_HEIGHT,.025,160)};
  });
  this.target=new T.WebGLRenderTarget(CAMERA_WIDTH,CAMERA_HEIGHT,{depthBuffer:true});
  this.target.texture.colorSpace=T.SRGBColorSpace;
  if(panel.id==='vision-sensors'){this.atlas=new CameraPreviewAtlas(this.rig,CAMERA_WIDTH,CAMERA_HEIGHT);panel.dataset.gpuAtlas='true';this.panel.dataset.primaryView='chase';}
 }
 selectView(id){
  const next=id?this.rig.find(v=>v.config.id===id):null;
  if(id&&!next)return;
  if(this.primaryView){
   const old=this.primaryView;old.figure.dataset.camera=old.config.id;
   old.label.firstChild.nodeValue=old.originalLabel;old.label.lastChild.textContent=this.parkingMode?'Preview':old.config.id==='front-main'?'Steering':this.perceptionIds.has(old.config.id)?'Lane check':'Preview';
   old.figure.setAttribute('aria-label','View '+old.originalLabel);
  }
  this.primaryView=next;this.atlas.detailReady=false;
  const overlay=document.querySelector('#vision-camera-overlay'),holder=document.querySelector('#vision-primary-overlay'),badge=document.querySelector('#vision-primary-label');
  if(next){
   next.originalLabel??=next.label.firstChild.nodeValue;next.figure.dataset.camera='chase';
   next.label.firstChild.nodeValue='Chase';next.label.lastChild.textContent='View';
   next.figure.setAttribute('aria-label','Return to chase view');
   badge.textContent=next.originalLabel;badge.hidden=false;
  }else badge.hidden=true;
  for(const v of this.rig){if(!v.sideOverlay)v.sideOverlay=v.canvas.parentElement.querySelector('.vision-side-overlay');if(v.sideOverlay)(next===v?holder:v.canvas.parentElement).append(v.sideOverlay);}
  const front=this.rig.find(v=>v.config.id==='front-main'),wide=this.rig.find(v=>v.config.id==='front-wide'),wideOverlay=document.querySelector('#vision-wide-overlay'),narrow=this.rig.find(v=>v.config.id==='front-narrow'),narrowOverlay=document.querySelector('#vision-narrow-overlay');
  (next===front?holder:front.canvas.parentElement).append(overlay);
  if(wide&&wideOverlay)(next===wide?holder:wide.canvas.parentElement).append(wideOverlay);
  if(narrow&&narrowOverlay)(next===narrow?holder:narrow.canvas.parentElement).append(narrowOverlay);
  holder.hidden=next!==front&&!(next===wide&&wideOverlay)&&!(next===narrow&&narrowOverlay)&&!next?.sideOverlay;
  this.panel.dataset.primaryView=next?.config.id||'chase';this.updateOverlayClip();this.onViewChange?.();
 }
 updateOverlayClip(){
  const holder=document.querySelector('#vision-primary-overlay');
  if(!holder||holder.hidden||this.panel.dataset.floating!=='true')return;
  const root=holder.getBoundingClientRect(),r=this.panel.getBoundingClientRect();
  const x=Math.min(root.width,r.right-root.left+3),y1=Math.max(0,r.top-root.top-3),y2=Math.min(root.height,r.bottom-root.top+3);
  const clip='polygon(0 0,100% 0,100% 100%,0 100%,0 '+y2+'px,'+x+'px '+y2+'px,'+x+'px '+y1+'px,0 '+y1+'px)';
  if(holder.style.clipPath!==clip)holder.style.clipPath=clip;
 }
 placeCamera(view,player,sky){
  const {config,camera}=view;
  camera.position.copy(player.localToWorld(new T.Vector3(...config.position)));
  camera.quaternion.copy(player.getWorldQuaternion(new T.Quaternion())).multiply(localOrientation(config));
  camera.updateMatrixWorld(true);sky.position.copy(camera.position);
 }
 renderPrimary(renderer,scene,player,sky,chase,layout){
  const {full,width,height,viewportHeight}=layout,stripH=height-viewportHeight;
  const v=this.primaryView;
  if(!v)return;
  // The perception camera is shown from the exact source atlas frame; other
  // cameras use the same optical rig at display resolution.
  if(this.perceptionIds.has(v.config.id)){
   this.atlas.renderPrimary(renderer,layout,v);
  }else{
   this.placeCamera(v,player,sky);
   const w=Math.min(width,Math.round(viewportHeight*16/9)),h=Math.min(viewportHeight,Math.round(width*9/16));
   renderer.setViewport(0,stripH,width,viewportHeight);renderer.setScissor(0,stripH,width,viewportHeight);renderer.setScissorTest(true);
   const color=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();renderer.setClearColor(0x161515,1);renderer.clear();renderer.setClearColor(color,alpha);
   renderer.setViewport(Math.round((width-w)/2),stripH+Math.round((viewportHeight-h)/2),w,h);renderer.setScissor(Math.round((width-w)/2),stripH+Math.round((viewportHeight-h)/2),w,h);
   renderer.render(scene,v.camera);
  }
  sky.position.copy(chase.position);
 }
 renderChaseTile(renderer,scene,sky,chase,layout){
  const target=this.externalPrimaryTile||this.primaryView?.canvas;if(!target||target.hidden)return;
  const r=target.getBoundingClientRect(),{full,width,height}=layout;
  const x=Math.round(r.left-full.left),y=Math.round(height-(r.bottom-full.top)),w=Math.round(r.width),h=Math.round(r.height);
  if(w<1||h<1||x+w<=0||x>=width)return;
  const aspect=chase.aspect;chase.aspect=w/h;chase.updateProjectionMatrix();sky.position.copy(chase.position);
  renderer.setViewport(x,y,w,h);renderer.setScissor(Math.max(0,x),Math.max(0,y),Math.min(width,x+w)-Math.max(0,x),Math.min(height,y+h)-Math.max(0,y));renderer.setScissorTest(true);
  renderer.render(scene,chase);
  chase.aspect=aspect;chase.updateProjectionMatrix();renderer.setScissorTest(false);renderer.setViewport(0,0,width,height);
 }
 configureSideObserver(observer,downsample){this.sideObserver=observer;this.downsampleSide=downsample;}
 setSideDirection(direction){
  direction=['left','right'].includes(direction)&&!this.parkingMode?direction:null;
  if(direction!==this.sideDirection){this.sideDirection=direction;this.sideObservations.clear();this.sideNext=0;this.sideIndex=0;for(const v of this.rig){if(v.sideOverlay)v.sideOverlay.querySelector('rect').setAttribute('visibility','hidden');if(v.config.id.includes('pillar')||v.config.id.includes('repeater'))if(this.primaryView!==v)v.label.lastChild.textContent='Preview';}}
 }
 sideEvidence(direction,now){
  if(direction!==this.sideDirection||!this.sideObserver)return null;
  const list=[this.sideObservations.get(direction+'-pillar'),this.sideObservations.get(direction+'-repeater')].filter(v=>v&&v.time<=now&&now-v.time<=.6);
  return {status:list.some(v=>v.occupied)?'occupied':list.length===2?'observed':'pending',observations:list};
 }
 setParkingMode(active){this.setSideDirection(null);this.parkingMode=Boolean(active);this.perceptionIds=active?new Set():new Set(this.roadPerceptionIds);this.frames=null;this.nextCapture=0;this.nextPreview=0;this.annotate(null,false);}
 setActive(active){this.active=Boolean(active);this.panel.hidden=!this.active;if(!active){this.frames=null;this.laneGate.reset();this.sideObservations.clear();this.sideNext=0;}this.nextCapture=0;this.nextPreview=0;}
 capture(renderer,scene,player,sky,time,egoSpeed,{sensorOnly=false,frameEMA=1/60}={}){
  if(!this.active||!player.userData.heroReady)return;
  const primary=time>=this.nextCapture;
  const preview=this.rig.some(camera=>!this.perceptionIds.has(camera.config.id))&&!sensorOnly&&this.pilotOnly&&this.previewAll&&time>=this.nextPreview&&(this.atlas||!primary);
  const checkSide=this.sideObserver&&this.sideDirection&&time>=this.sideNext;
  if(!primary&&!preview&&!checkSide)return;
  const secondary=this.rig.filter(camera=>!this.perceptionIds.has(camera.config.id));
  const selected=primary?(this.pilotOnly?this.rig.filter(camera=>this.perceptionIds.has(camera.config.id)):[...this.rig]):[];
  if(preview){
   const budget=this.atlas?(frameEMA<.019?4:frameEMA<.024?3:frameEMA<.033?2:1):1;
   for(let n=0;n<budget;n++)selected.push(secondary[this.previewIndex++%secondary.length]);
   this.nextPreview=time+(this.atlas?(frameEMA>.045?.06:0):.10);
  }
  let sideView=null;
  if(checkSide){const candidates=this.rig.filter(v=>v.config.id===this.sideDirection+'-pillar'||v.config.id===this.sideDirection+'-repeater');
    if(candidates.length){sideView=candidates[(this.sideIndex++||0)%candidates.length];if(!selected.includes(sideView))selected.push(sideView);this.sideNext=time+.10;}}
  if(primary)this.nextCapture=this.single?Infinity:time+.5;
  const started=performance.now();
  const saved={target:renderer.getRenderTarget(),sky:sky.position.clone(),viewport:renderer.getViewport(new T.Vector4()),scissor:renderer.getScissor(new T.Vector4()),scissorTest:renderer.getScissorTest()};
  const rgba=new Uint8Array(CAMERA_WIDTH*CAMERA_HEIGHT*4);
  const frames=[];
  player.updateMatrixWorld(true);
  try{
   for(const view of selected){
    const {config,camera,canvas,context}=view;
    camera.position.copy(player.localToWorld(new T.Vector3(...config.position)));
    camera.quaternion.copy(player.getWorldQuaternion(new T.Quaternion())).multiply(localOrientation(config));
    camera.updateMatrixWorld(true);sky.position.copy(camera.position);
    const tile=this.atlas?this.atlas.renderTile(renderer,view):null;
    if(!tile){renderer.setRenderTarget(this.target);renderer.setScissorTest(false);}
    renderer.clear();renderer.render(scene,camera);
    canvas.dataset.capture=String(++this.captureCount);
    if(view===sideView){
     renderer.readRenderTargetPixels(this.atlas?.target??this.target,tile?.x??0,tile?.y??0,CAMERA_WIDTH,CAMERA_HEIGHT,rgba);
     const rgb=this.downsampleSide(rgba,CAMERA_WIDTH,CAMERA_HEIGHT,true);
     const observed=this.sideObserver({id:config.id,time,rgb},this.sideDirection==='left'?-1:1);
     if(observed){this.sideObservations.set(config.id,observed);if(this.primaryView!==view)view.label.lastChild.textContent=observed.occupied?'Traffic detected':'Traffic check';if(!view.sideOverlay)view.sideOverlay=view.canvas.parentElement.querySelector('.vision-side-overlay');const rect=view.sideOverlay?.querySelector('rect');if(rect){rect.setAttribute('visibility',observed.occupied?'visible':'hidden');if(observed.occupied){const [x0,y0,x1,y1]=observed.box;rect.setAttribute('x',x0);rect.setAttribute('y',y0);rect.setAttribute('width',x1-x0);rect.setAttribute('height',y1-y0);}}}
    }
    if(!this.atlas||this.perceptionIds.has(config.id)){
     renderer.readRenderTargetPixels(this.atlas?.target??this.target,tile?.x??0,tile?.y??0,CAMERA_WIDTH,CAMERA_HEIGHT,rgba);
     const pixels=new Uint8ClampedArray(rgba.length),stride=CAMERA_WIDTH*4;
     for(let y=0;y<CAMERA_HEIGHT;y++)pixels.set(rgba.subarray((CAMERA_HEIGHT-y-1)*stride,(CAMERA_HEIGHT-y)*stride),y*stride);
     context.putImageData(new ImageData(pixels,CAMERA_WIDTH,CAMERA_HEIGHT),0,0);
     frames.push({id:config.id,width:CAMERA_WIDTH,height:CAMERA_HEIGHT,rgba:pixels});
     if(this.atlas&&this.primaryView===view&&this.perceptionIds.has(config.id)&&!sensorOnly)this.atlas.captureDetail(renderer,scene,camera);
    }
   }
   // Sensor boundary for later perception: RGB pixels, capture time and ego speed only.
   if(primary){
    this.frames={time,egoSpeed,frames};this.frame++;
    this.panel.dataset.frames=String(this.frame);
    if(this.pilotOnly)this.annotate(null,false);
   }
  }finally{
   renderer.setRenderTarget(saved.target);renderer.setViewport(saved.viewport);renderer.setScissor(saved.scissor);renderer.setScissorTest(saved.scissorTest);sky.position.copy(saved.sky);if(primary&&!this.single)this.nextCapture=time+(this.atlas?(frameEMA<.020?.03:frameEMA<.026?.05:egoSpeed>25?.075:.09):(performance.now()-started)/1000+(this.pilotOnly?(egoSpeed>25?.10:.19):.5));
  }
 }
 // Only draw accepted features on the exact corresponding image.
 annotate(evidence,active,laneChange=null){
  const overlay=this.panel.id==='vision-sensors'?document.querySelector('#vision-camera-overlay'):this.panel.querySelector('#vision-camera-overlay');if(!overlay)return;
  if(this.parkingMode){for(const svg of this.panel.ownerDocument.querySelectorAll('#vision-camera-overlay,#vision-wide-overlay,#vision-narrow-overlay')){svg.dataset.state='searching';for(const path of svg.querySelectorAll('path'))path.setAttribute('d','');}for(const view of this.rig)if(view!==this.primaryView)view.label.lastChild.textContent='Preview';return;}
  const lane=evidence?.status==='visible'&&evidence.sourceTime===this.frames?.time?evidence.lane:null;
  overlay.dataset.state=lane?(active?'assisting':'detected'):'searching';
  const left=overlay.querySelector('#vision-overlay-left'),right=overlay.querySelector('#vision-overlay-right');
  const wideOverlay=document.querySelector('#vision-wide-overlay');
  if(wideOverlay){
   const valid=!laneChange&&lane?.wideSamples;
   wideOverlay.dataset.state=valid?(active?'assisting':'detected'):'searching';
   const [wl,wr]=wideOverlay.querySelectorAll('path');
   wl.setAttribute('d',valid?evidencePath(valid.left):'');wr.setAttribute('d',valid?evidencePath(valid.right):'');
   const view=this.rig.find(v=>v.config.id==='front-wide'),mainView=this.rig.find(v=>v.config.id==='front-main');
   if(view&&this.primaryView!==view)view.label.lastChild.textContent=valid?(lane.sensorIds?.length===1?'Steering':'Fused'):'Lane check';
   if(mainView&&this.primaryView!==mainView)mainView.label.lastChild.textContent=lane?.sensorIds?.includes('front-main')||laneChange?'Steering':'Lane check';
  }
  const narrowOverlay=document.querySelector('#vision-narrow-overlay');
  if(narrowOverlay){
   const valid=!laneChange&&lane?.narrowSamples;const [nl,nr]=narrowOverlay.querySelectorAll('path');
   narrowOverlay.dataset.state=valid?(active?'assisting':'detected'):'searching';nl.setAttribute('d',valid?evidencePath(valid.left):'');nr.setAttribute('d',valid?evidencePath(valid.right):'');
   const narrowView=this.rig.find(v=>v.config.id==='front-narrow');if(narrowView&&this.primaryView!==narrowView)narrowView.label.lastChild.textContent=valid?(lane.sensorIds.length===1?'Steering':'Fused'):'Lane check';
  }
  if(laneChange){const target=laneChange.time===this.frames?.time&&laneChange.target?.available?laneChange.target:null;overlay.dataset.state=target?'assisting':'searching';overlay.dataset.crossing=laneChange.direction;const inner=target?evidencePath(target.inner.samples):'',outer=target?evidencePath(target.outer.samples):'';left.setAttribute('d',laneChange.direction==='right'?inner:outer);right.setAttribute('d',laneChange.direction==='right'?outer:inner);return;}
  delete overlay.dataset.crossing;
  left.setAttribute('d',lane?evidencePath(lane.leftSamples):'');
  right.setAttribute('d',lane?evidencePath(lane.rightSamples):'');
 }
 latest(){return this.frames;}
 showEvidence(now){
  if(!this.active)return;
  const {status,reason}=this.laneGate.inspect(this.latest(),now);
  const message=status==='visible'?'Lane markings tracked':status==='acquiring'?'Confirming lane markings':reason;
  const label=this.panel.querySelector('.sensor-status');
  const value='Frame '+this.frame+' · '+message+' · manual control only';
  if(label.textContent!==value)label.textContent=value;
 }

 dispose(){this.target.dispose();this.atlas?.dispose();}
}
