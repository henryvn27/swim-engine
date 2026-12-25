// Logo-free original exterior of a contemporary four-section Atlanta metro
// train inspired by public CQ400 exterior photographs. Only overall published
// length/width are calibrated; exterior detail is game art, not engineering.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export const CQ400_EXTERIOR=Object.freeze({length:94.2,width:3.2,carCount:4,bodyHeight:3.65,carPitch:23.55});
const palette={silver:0xbfc6ca,tint:0x203442,mask:0x19262f,edge:0x44535b,under:0x293139,wheel:0x4e5357,light:0xe8f6ff};
const ring=[[-1.36,.55],[-1.6,.80],[-1.6,3.10],[-1.44,3.40],[-.90,3.65],[.90,3.65],[1.44,3.40],[1.6,3.10],[1.6,.80],[1.36,.55]];
class Batch{
 constructor(){this.map=new Map();}
 add(g,key){if(g.index){const n=g.toNonIndexed();g.dispose();g=n;}for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal')g.deleteAttribute(k);if(!g.attributes.normal)g.computeVertexNormals();if(!this.map.has(key))this.map.set(key,[]);this.map.get(key).push(g);}
 vertices(v,key){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v.flat(),3));g.computeVertexNormals();this.add(g,key);}
 quad(a,b,c,d,key){this.vertices([a,b,c,a,c,d],key);}
 box(x,y,z,w,h,l,key){const g=new THREE.BoxGeometry(w,h,l);g.translate(x,y,z);this.add(g,key);}
 cylinder(x,y,z,r,w,s,key){const g=new THREE.CylinderGeometry(r,r,w,s);g.rotateZ(Math.PI/2);g.translate(x,y,z);this.add(g,key);}
 beam(a,b,w,key){const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),d=q.clone().sub(p);const g=new THREE.BoxGeometry(w,d.length(),w);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));g.translate(...p.add(q).multiplyScalar(.5));this.add(g,key);}
 finish(materials){const g=new THREE.Group();for(const [key,geos] of this.map){const geo=mergeGeometries(geos,false);for(const x of geos)x.dispose();if(geo)g.add(new THREE.Mesh(geo,materials[key]));}return g;}
}
const section=(z,nose=0)=>ring.map(([x,y])=>[x*(nose?.91:1),y,z-Math.sign(z)*nose*Math.max(0,y-.85)]);
function shell(batch,sections){for(let k=1;k<sections.length;k++)for(let i=0;i<ring.length;i++){const j=(i+1)%ring.length;batch.quad(sections[k-1][i],sections[k][i],sections[k][j],sections[k-1][j],'silver');}for(const [index,a] of [sections[0],sections.at(-1)].entries()){const center=a.reduce((v,p)=>v.map((q,i)=>q+p[i]/a.length),[0,0,0]);for(let i=0;i<a.length;i++){const v=a[i],w=a[(i+1)%a.length];batch.vertices(index?[center,w,v]:[center,v,w],'silver');}}}
function panel(batch,side,z,y,width,height,key){const r=.10,xx=side*(1.606+(key==='tint'?.012:0)),ring=[[-width/2+r,-height/2],[width/2-r,-height/2],[width/2,-height/2+r],[width/2,height/2-r],[width/2-r,height/2],[-width/2+r,height/2],[-width/2,height/2-r],[-width/2,-height/2+r]],p=ring.map(([u,v])=>[xx,y+v,z+u]);for(let i=1;i<p.length-1;i++)batch.vertices(side>0?[p[0],p[i+1],p[i]]:[p[0],p[i],p[i+1]],key);}
function nose(batch,side,half){
 const p=(x,y,offset=.03)=>[x,y,side*(half-.33*Math.max(0,y-.85)+offset)];
 const face=(a,b,c,d,key)=>{const normal=new THREE.Vector3().subVectors(new THREE.Vector3(...b),new THREE.Vector3(...a)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...c),new THREE.Vector3(...a)));if(normal.z*side<0)batch.quad(a,d,c,b,key);else batch.quad(a,b,c,d,key);};
 // Dark swept cab mask and two stylized opaque windscreen panels.
 face(p(-1.35,.92),p(1.35,.92),p(1.22,3.27),p(-1.22,3.27),'mask');
 for(const sign of [-1,1]){const a=sign*.105,b=sign*1.11;face(p(a,1.93,.045),p(b,1.93,.045),p(b*.9,3.03,.045),p(a,3.03,.045),'tint');
  batch.beam(p(sign*1.22,3.23,.068),p(sign*1.30,1.86,.068),.065,'line');batch.beam(p(sign*1.30,1.86,.068),p(sign*.22,1.86,.068),.065,'line');
  batch.beam(p(sign*.86,1.20,.07),p(sign*1.18,1.20,.07),.095,'light');
 }
 // Anonymous destination strip; no operator lettering, numbers or logos.
 face(p(-.68,3.10,.06),p(.68,3.10,.06),p(.68,3.24,.06),p(-.68,3.24,.06),'edge');
}
export function createCQ400Exterior({line='BLUE',detail='near'}={}){
 const lineColor={BLUE:0x269fe5,GOLD:0xf5b72e,RED:0xe54743,GREEN:0x2bc776}[line]??0xa7aeb6;
 const materials=Object.fromEntries(Object.entries({...palette,line:lineColor}).map(([key,color])=>[key,new THREE.MeshStandardMaterial({color,roughness:key==='silver'?.43:.68,metalness:key==='silver'?.45:.08,side:THREE.DoubleSide,emissive:key==='line'||key==='light'?color:0,emissiveIntensity:key==='line'?.75:key==='light'?.48:0})]));
 const root=new THREE.Group(),cars=[],pitch=CQ400_EXTERIOR.carPitch;
 for(let i=0;i<4;i++){
  const b=new Batch(),front=i===0,back=i===3,half=pitch/2-.16;
  const z0=-half,z1=half,sections=[section(z0,back?.33:0),section(z0+(back?1.25:.12)),section(z1-(front?1.25:.12)),section(z1,front?.33:0)];
  shell(b,sections);
  // Dark solid skirt and simple graphic wheel silhouettes; no internal
  // or detailed mechanical equipment is reconstructed.
  b.box(0,.52,0,2.62,.46,pitch-1.7,'under');for(const z of [-8.35,-6.9,6.9,8.35])for(const side of [-1,1])b.cylinder(side*1.16,.43,z,.40,.30,detail==='near'?10:6,'wheel');
  for(const side of [-1,1]){
   const doors=[-7.5,0,7.5];for(const z of doors){panel(b,side,z,1.90,1.53,2.16,'edge');for(const offset of [-.36,.36])panel(b,side,z+offset,2.29,.55,1.23,'tint');b.box(side*1.61,3.13,z,.035,.09,1.43,'line');}
   for(const z of [-10.1,-5.15,-3.45,-1.74,1.74,3.45,5.15,10.1]){if(front&&z>9||back&&z<-9)continue;panel(b,side,z,2.25,1.35,1.14,'edge');panel(b,side,z,2.25,1.19,.98,'tint');}
   if(front||back)panel(b,side,front?9.55:-9.55,2.28,.87,1.26,'tint');
  }
  if(front)nose(b,1,half);if(back)nose(b,-1,half);
  if(!front)b.box(0,1.93,half+.16,2.74,2.47,.32,'under');
  if(!back)b.box(0,1.93,-half-.16,2.74,2.47,.32,'under');
  const car=b.finish(materials);car.position.z=(1.5-i)*pitch;car.name=`metro-exterior-section-${i+1}`;root.add(car);cars.push(car);
 }
 root.name='Atlanta modern metro exterior (logo-free)';root.userData={...CQ400_EXTERIOR,model:'original exterior reference, not official asset',line,sectionCount:4};return {root,cars,materials};
}
