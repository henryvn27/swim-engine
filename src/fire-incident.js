import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const stride=3200, first=2240, approach=217;
const hash=x=>{x=Math.imul(x^(x>>>16),0x45d9f3b);x=Math.imul(x^(x>>>16),0x45d9f3b);return (x^(x>>>16))>>>0;};

// Separate from the construction envelope (at most 1175..1837 of each
// 3200m segment). The sign, truck and wreck are all outside the outside rail.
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
export function createFireIncident(){
 const group=new T.Group();group.name='RoadsideFireIncident';group.visible=false;
 const {g:truck,lamps}=engine(),car=wreck(),sign=new T.Group();
 group.add(truck,car,sign);
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=112;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#2a1a15';ctx.fillRect(0,0,256,112);
 ctx.strokeStyle='#ff8b3d';ctx.lineWidth=6;ctx.strokeRect(4,4,248,104);
 ctx.fillStyle='#ffb367';ctx.textAlign='center';ctx.font='bold 34px sans-serif';ctx.fillText('INCIDENT',128,48);ctx.fillText('AHEAD',128,86);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 const notice=new T.Mesh(new T.PlaneGeometry(3,1.31),new T.MeshBasicMaterial({map,side:T.DoubleSide}));notice.position.y=2.16;sign.add(notice);
 box(sign,charcoal,-1,.77,0,.09,1.65,.09);box(sign,charcoal,1,.77,0,.09,1.65,.09);
 const shoulder=new T.Group();group.add(shoulder);
 for(let i=0;i<4;i++){
  const cone=new T.Mesh(new T.CylinderGeometry(.04,.19,.46,8),gold);cone.position.set(-1.94,.23,2.8+i*2);
  shoulder.add(cone);box(shoulder,charcoal,-1.94,.031,2.8+i*2,.41,.068,.41);
 }
 const fireTex=texture(false),smokeTex=texture(true),particles=[];
 for(let i=0;i<18;i++){
  const smoke=i>=7,mat=new T.SpriteMaterial({map:smoke?smokeTex:fireTex,color:smoke?0x383338:i<3?0xffba55:0xff6124,transparent:true,depthWrite:false,blending:smoke?T.NormalBlending:T.AdditiveBlending});
  const node=new T.Sprite(mat);group.add(node);particles.push({node,smoke,i});
 }
 return {group,update(stop,time,center,heading,outside,lessMotion){
  group.visible=stop!==null;if(stop===null)return;
  const place=(obj,d,x)=>{obj.position.set(center(stop+d)+outside+x,0,-stop-d);obj.rotation.y=heading(stop+d);};
  place(truck,0,3.89);place(car,15,4.41);car.rotation.y+=.19;place(shoulder,3,3.43);place(sign,-111,2.41);
  for(const [i,o] of lamps.entries())o.material.emissiveIntensity=lessMotion?1.35:1.32+.59*Math.sin(time*9+(i%2)*Math.PI);
  for(const {node,smoke,i} of particles){
   const phase=lessMotion?i*.37%1:(time*(smoke?.24:.67)+i*.37)%1;
   node.position.set(car.position.x+Math.sin(i*12.4)*(.33+phase*(smoke?.86:.29))+phase*(smoke?2.3:0),.86+phase*(smoke?6.7:1.06),car.position.z-1.20+Math.cos(i*7.8)*(.56+phase*.41));
   const size=smoke?1.4+2.2*phase:.43+.29*Math.sin(phase*Math.PI);
   node.scale.set(size,size*(smoke?1:1.65),1);node.material.opacity=(smoke?.58:.79)*Math.sin(Math.PI*phase);
  }
 }};
}
