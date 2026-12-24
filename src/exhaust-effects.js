import * as T from 'three';
// Visual-only arcade exhaust pops. No change to vehicle power or handling.
export function shouldPopExhaust(previous,current){
 if(!previous||current.speed<24||current.reverse)return false;
 const shifted=Number(current.gear)>Number(previous.gear)&&previous.rpm>5000&&previous.throttle>.48;
 const lift=previous.throttle>.60&&current.throttle<.14&&previous.rpm>4400;
 return shifted||lift;
}
export function makeExhaustEffects(){
 const c=document.createElement('canvas');c.width=64;c.height=128;const g=c.getContext('2d');const grad=g.createLinearGradient(0,128,0,0);grad.addColorStop(0,'rgba(100,160,255,.0)');grad.addColorStop(.13,'rgba(115,170,255,.95)');grad.addColorStop(.30,'rgba(255,247,205,.96)');grad.addColorStop(.54,'rgba(255,156,54,.88)');grad.addColorStop(.80,'rgba(255,68,11,.56)');grad.addColorStop(1,'rgba(255,30,8,0)');g.fillStyle=grad;g.beginPath();g.moveTo(9,124);g.bezierCurveTo(2,100,8,62,20,42);g.quadraticCurveTo(30,18,35,0);g.quadraticCurveTo(43,37,53,64);g.bezierCurveTo(65,103,55,120,54,124);g.closePath();g.fill();const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 const material=new T.MeshBasicMaterial({map:tex,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});const group=new T.Group();const flames=[];
 // Bounds measured from the original source chrome tailpipe components:
 // centers x +/-0.410, y .354, z 2.141; emission starts at the pipe lip.
 for(const x of [-.410,.410]){const tip=new T.Group();tip.position.set(x,.354,2.165);
  const planes=[new T.PlaneGeometry(.16,.40),new T.PlaneGeometry(.16,.40)];planes[0].rotateX(Math.PI/2);planes[1].rotateX(Math.PI/2);planes[1].rotateZ(Math.PI/2);
  for(let geometry of planes){geometry.translate(0,0,.20);let m=new T.Mesh(geometry,material);m.frustumCulled=false;tip.add(m)}group.add(tip);flames.push(tip);
 }group.visible=false;let time=0,lastFire=-100,previous=null,clock=0;
 return{group,update(s,dt){clock+=dt;const burst=shouldPopExhaust(previous,s)||(s.speed>45&&s.rpm>6100&&s.throttle>.8&&clock-lastFire>1.35);if(burst){time=.15;lastFire=clock;}time=Math.max(0,time-dt);group.visible=time>0;material.opacity=Math.min(1,time/.10);for(let i=0;i<flames.length;i++){const flicker=.85+.15*Math.sin(clock*101+i*2.2);flames[i].scale.set(flicker,flicker,(.62+time*2.8)*flicker)}previous={gear:s.gear,rpm:s.rpm,throttle:s.throttle,speed:s.speed};}}
}
