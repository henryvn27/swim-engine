import * as T from 'three';
import {createFleetWreck,fireParticleOrigin} from './fleet-wreck.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const stride=3200, first=2240, approach=217;
const hash=x=>{x=Math.imul(x^(x>>>16),0x45d9f3b);x=Math.imul(x^(x>>>16),0x45d9f3b);return (x^(x>>>16))>>>0;};

// Legacy position lookup used in deterministic incident tests. Runtime
// visualization now comes from the real closure and its physics actors.
export function fireIncidentAt(seed,z){
 if(!Number.isFinite(z)||z<first-approach)return null;
 const section=Math.max(0,Math.floor((z-first+approach)/stride));
 const stop=first+section*stride+hash((seed>>>0)^Math.imul(section+1,9337))%141;
 return z<stop-approach||z>stop+60?null:stop;
}
const solid=(color,roughness=.62,metalness=.08)=>new T.MeshStandardMaterial({color,roughness,metalness});
const red=solid(0xa62427),white=solid(0xdcd8cd),charcoal=solid(0x282c32),steel=solid(0x778088,.49,.50),glass=solid(0x1a2834,.25,.25),rubber=solid(0x16191d,.90,.01),gold=solid(0xff9635),burned=solid(0x59484a),black=solid(0x2a2221);
function box(group,mat,x,y,z,w,h,l,tilt=0){
 const o=new T.Mesh(new T.BoxGeometry(w,h,l),mat);o.position.set(x,y,z);o.rotation.x=tilt;group.add(o);return o;
}
function wheel(group,x,z,radius){
 const tire=new T.Mesh(new T.CylinderGeometry(radius,radius,.26,16),rubber);
 const rim=new T.Mesh(new T.CylinderGeometry(radius*.61,radius*.61,.28,16),steel);
 for(const o of [tire,rim]){o.rotation.z=Math.PI/2;o.position.set(x,radius,z);group.add(o);}
}
function batch(group){
 const buckets=new Map();for(const part of [...group.children]){
  part.updateMatrix();part.geometry.applyMatrix4(part.matrix);
  const bucket=buckets.get(part.material)||[];bucket.push(part.geometry);buckets.set(part.material,bucket);group.remove(part);
 }
 for(const [m,parts] of buckets){group.add(new T.Mesh(mergeGeometries(parts),m));for(const part of parts)part.dispose();}
}
function engine(){
 const g=new T.Group();g.name='RoadsideFireEngine';
 box(g,charcoal,0,.59,0,2.33,.48,7.1);
 box(g,red,0,1.42,-2.21,2.43,1.19,2.74);
 box(g,white,0,2.44,-2.26,2.41,.36,2.64);
 box(g,red,0,1.98,-2.27,2.38,.69,2.68);
 box(g,glass,0,2.04,-3.617,2.03,.54,.035);
 box(g,steel,0,.86,-3.63,1.61,.43,.045);
 box(g,steel,0,.54,-3.61,2.44,.21,.25);
 box(g,red,0,1.55,1.30,2.46,1.89,4.24);
 box(g,charcoal,0,2.55,1.36,2.40,.12,4.09);
 box(g,charcoal,0,1.51,3.46,1.49,1.08,.035);
 box(g,steel,0,.54,3.49,2.44,.21,.23);
 for(const side of [-1,1]){
  box(g,glass,side*1.197,2.06,-2.45,.037,.52,1.47);
  box(g,white,side*1.235,1.25,.00,.027,.16,6.70);
  for(const z of [-.02,1.13,2.35]){
   box(g,charcoal,side*1.235,1.85,z,.039,1.04,.94);
   box(g,steel,side*1.259,1.87,z,.028,.91,.82);
   for(let y=1.52;y<2.26;y+=.082)box(g,charcoal,side*1.276,y,z,.013,.016,.77);
  }
  for(const [z,r] of [[-2.29,.487],[1.56,.47],[2.50,.47]])wheel(g,side*1.105,z,r);
  for(let i=0;i<4;i++)box(g,i%2?red:gold,side*(.42+i*.185),.97,3.491,.163,.23,.023,-.15);
 }
 for(const side of [-1,1])box(g,steel,side*.38,2.69,1.20,.075,.08,3.92);
 for(let i=0;i<15;i++)box(g,steel,0,2.69,-.65+i*.265,.71,.066,.059);
 box(g,charcoal,0,2.65,-2.96,1.97,.12,.33);
 batch(g);
 const lamps=[];
 for(const [x,y,z] of [[-.67,2.75,-2.96],[.67,2.75,-2.96],[-1.04,2.36,3.46],[1.04,2.36,3.46]]){
  const m=solid(0xe92c32,.36);m.emissive.setHex(0xde1014);
  lamps.push(box(g,m,x,y,z,.27,.115,.27));
 }
 return {g,lamps};
}
function wreck(){
 const g=new T.Group();g.name='RoadsideWreck';
 box(g,black,0,.39,0,1.82,.48,4.30);
 box(g,burned,0,.66,.48,1.88,.52,2.86);
 box(g,burned,0,.70,-1.44,1.72,.36,1.25,-.20);
 box(g,black,0,.84,-1.22,1.47,.24,.65);
 box(g,burned,0,1.29,.13,1.52,.12,1.64,-.045);
 box(g,glass,0,1.031,-.62,1.54,.48,.074,-.61);
 box(g,glass,0,1.02,.87,1.53,.46,.076,.65);
 for(const side of [-1,1]){
  wheel(g,side*.83,-1.40,.32);wheel(g,side*.83,1.41,.32);
  box(g,glass,side*.766,1.02,.14,.037,.39,1.41);
  for(const z of [-.56,.81])box(g,burned,side*.787,1.04,z,.052,.43,.078,z*.76);
  box(g,red,side*.65,.62,1.962,.34,.12,.055);
 }
 batch(g);return g;
}
function texture(smoke){
 const c=document.createElement('canvas');c.width=c.height=64;
 const ctx=c.getContext('2d');
 const grad=ctx.createRadialGradient(32,32,0,32,32,32);
 for(const [n,a] of (smoke?[[0,.56],[.35,.41],[.68,.17],[1,0]]:[[0,1],[.31,.82],[.60,.28],[1,0]]))grad.addColorStop(n,'rgba(255,255,255,'+a+')');
 ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}
export function createFireIncident({wreckBatches=null,wreckActor=null,wreckTier=null}={}){
 const group=new T.Group();group.name='RoadsideFireIncident';group.visible=false;
 const {g:truck,lamps}=engine(),fleet=createFleetWreck(wreckBatches,wreckActor);let car=fleet?.group??wreck(),anchor=fleet?.anchor??new T.Vector3(0,.86,-1.20),modelType=fleet?wreckTier??'sedan':'fallback';
 group.add(truck,car);
 const fireTex=texture(false),smokeTex=texture(true),particles=[];
 for(let i=0;i<18;i++){
  const smoke=i>=7,mat=new T.SpriteMaterial({map:smoke?smokeTex:fireTex,color:smoke?0x383338:i<3?0xffba55:0xff6124,transparent:true,depthWrite:false,blending:smoke?T.NormalBlending:T.AdditiveBlending});
  const node=new T.Sprite(mat);group.add(node);particles.push({node,smoke,i});
 }
 return {group,get wreckModel(){return modelType;},tryFleetWreck(batches,actor,tier){
  // If the common fleet asset was unavailable on first approach, retain
  // the visible obstruction for that incident; upgrade only while hidden.
  if(group.visible||modelType!=='fallback')return false;
  const replacement=createFleetWreck(batches,actor);if(!replacement)return false;
  car.removeFromParent();car.traverse(o=>{if(o.isMesh)o.geometry.dispose();});
  car=replacement.group;anchor=replacement.anchor;modelType=tier;group.add(car);return true;
 },update(actors,time,center,heading,lessMotion){
  const engineActor=actors?.find(c=>c.incidentRole==='engine'),wreckActor=actors?.find(c=>c.incidentRole==='wreck');
  group.visible=!!engineActor&&!!wreckActor;if(!group.visible)return;
  const place=(obj,a)=>{obj.position.set(center(a.z)+a.x,0,-a.z);obj.rotation.y=Number.isFinite(a.parkYaw)?a.parkYaw:-heading(a.z);};
  place(truck,engineActor);place(car,wreckActor);const origin=fireParticleOrigin(car,anchor);const yaw=car.rotation.y,cos=Math.cos(yaw),sin=Math.sin(yaw);
  for(const [i,o] of lamps.entries())o.material.emissiveIntensity=lessMotion?1.35:1.32+.59*Math.sin(time*9+(i%2)*Math.PI);
  for(const {node,smoke,i} of particles){
   const phase=lessMotion?i*.37%1:(time*(smoke?.24:.67)+i*.37)%1;
   const dx=Math.sin(i*12.4)*(.23+phase*(smoke?.86:.20)),dz=Math.cos(i*7.8)*(.28+phase*.34);
   node.position.set(origin.x+cos*dx+sin*dz+phase*(smoke?2.3:0),origin.y+phase*(smoke?6.7:1.06),origin.z-sin*dx+cos*dz);
   const size=smoke?1.4+2.2*phase:.43+.29*Math.sin(phase*Math.PI);
   node.scale.set(size,size*(smoke?1:1.65),1);node.material.opacity=(smoke?.58:.79)*Math.sin(Math.PI*phase);
  }
 }};
}
