// Original generic older aluminum metro exterior, inspired by public
// museum-era Atlanta railcar silhouettes. This is visual game art only;
// no live fleet assignments, painted marks, or technical reconstruction.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const LEGACY_METRO_EXTERIOR=Object.freeze({carLength:22.86,width:3.2004,height:3.6068,carCount:2});
const L=LEGACY_METRO_EXTERIOR.carLength,H=LEGACY_METRO_EXTERIOR.height,W=LEGACY_METRO_EXTERIOR.width/2;
const colors={shell:0xc4c6c5,'metal-ribs':0xa9aeae,'window-band':0x424d50,'dark-glazing':0x202e33,'cab-mask':0x263338,door:0xb9bebd,trim:0x6d7777,under:0x343b3c,lamp:0xe0e7e2};
class MeshBatch{
 constructor(){this.groups=new Map();}
 add(g,key){if(g.index){const old=g;g=g.toNonIndexed();old.dispose();}for(const attr of Object.keys(g.attributes))if(!['position','normal'].includes(attr))g.deleteAttribute(attr);if(!this.groups.has(key))this.groups.set(key,[]);this.groups.get(key).push(g);}
 box(x,y,z,w,h,l,key){const g=new THREE.BoxGeometry(w,h,l);g.translate(x,y,z);this.add(g,key);}
 triangle(a,b,c,key){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...c],3));g.computeVertexNormals();this.add(g,key);}
 quad(a,b,c,d,key){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...c,...a,...c,...d],3));g.computeVertexNormals();this.add(g,key);}
 cylinder(x,y,z,r,w,s,key){const g=new THREE.CylinderGeometry(r,r,w,s);g.rotateZ(Math.PI/2);g.translate(x,y,z);this.add(g,key);}
 finish(materials){const root=new THREE.Group();for(const [key,list] of this.groups){const g=mergeGeometries(list,false);list.forEach(x=>x.dispose());if(g){const mesh=new THREE.Mesh(g,materials[key]);mesh.name='legacy-'+key;root.add(mesh);}}return root;}
}
// Broad rounded roof and near-vertical cab shape, unlike the swept modern
// metro nose. Only the overall museum-era envelope is calibrated.
const ring=[[-W+.17,.65],[-W,.88],[-W,3.0],[-W+.12,3.32],[-W+.43,H-.05],[-W+.75,H],[W-.75,H],[W-.43,H-.05],[W-.12,3.32],[W,3.0],[W,.88],[W-.17,.65]];
function section(z,outer=false){return ring.map(([x,y])=>[outer?x*.955:x,y,outer?z-Math.sign(z)*.08*Math.max(0,y-2.8):z]);}
function shell(b,half){const ss=[section(-half,true),section(-half+.27),section(half-.27),section(half,true)];for(let k=0;k<ss.length-1;k++)for(let i=0;i<ring.length;i++){const j=(i+1)%ring.length;b.quad(ss[k][i],ss[k+1][i],ss[k+1][j],ss[k][j],'shell');}for(const end of [ss[0],ss.at(-1)])for(let i=1;i<end.length-1;i++)b.triangle(end[0],end[i],end[i+1],'shell');}
function side(b,side,half,near){
 const p=(z,y,w,h,key,offset=.004)=>b.box(side*(W+offset*.45),y,z,.004,h,w,key);
 // A dark broad glazing surround over silver corrugated lower body.
 p(0,2.55,2*half-.62,.88,'window-band');
 const doorCenters=[-7.45,0,7.45],doorWidth=1.48;
 const ribRanges=[[-half+.33,doorCenters[0]-doorWidth/2-.08],[doorCenters[0]+doorWidth/2+.08,-doorWidth/2-.08],[doorWidth/2+.08,doorCenters[2]-doorWidth/2-.08],[doorCenters[2]+doorWidth/2+.08,half-.33]];
 for(const [a,c] of ribRanges){for(let i=0;i<(near?7:3);i++){const y=.96+i*(near?.105:.27);p((a+c)/2,y,c-a,.035,'metal-ribs',.012);}}
 for(const z of doorCenters){p(z,1.88,doorWidth+.10,2.17,'trim',.016);p(z,1.88,doorWidth,2.11,'door',.024);
  p(z,1.88,.026,2.1,'trim',.031);
  for(const offset of [-.36,.36]){p(z+offset,2.33,.54,1.05,'trim',.035);p(z+offset,2.33,.44,.94,'dark-glazing',.043);}
 }
 for(const z of [-10.0,-5.30,-3.58,-1.88,1.88,3.58,5.30,10.0]){p(z,2.56,1.25,.8,'trim',.012);p(z,2.56,1.11,.67,'dark-glazing',.021);}
}
// The legacy cab glazing uses modest rounded corners rather than the
// sharp rectangle of a placeholder, following the broad visible envelope.
function roundedRect(cx,cy,w,h,r){
 return [[cx-w/2+r,cy-h/2],[cx+w/2-r,cy-h/2],[cx+w/2,cy-h/2+r],[cx+w/2,cy+h/2-r],[cx+w/2-r,cy+h/2],[cx-w/2+r,cy+h/2],[cx-w/2,cy+h/2-r],[cx-w/2,cy-h/2+r]];
}
function cab(b,sign,half){
 // Anonymous glass area and dark end face: no markings or operating
 // controls, just the familiar broad exterior character.
 const panel=(points,offset,key)=>{
  const p=points.map(([x,y])=>[x,y,sign*(half-.08*Math.max(0,y-2.8)+offset)]);
  for(let i=1;i<p.length-1;i++)b.triangle(p[0],p[i],p[i+1],key);
 };
 panel([[-1.23,.87],[1.23,.87],[1.39,1.03],[1.39,2.96],[1.31,3.16],[1.05,3.32],[.61,3.41],[-.61,3.41],[-1.05,3.32],[-1.31,3.16],[-1.39,2.96],[-1.39,1.03]],.025,'cab-mask');
 for(const x of [-.8,.8]){
  panel(roundedRect(x,2.49,.99,.99,.09),.043,'trim');
  panel(roundedRect(x,2.49,.85,.84,.075),.055,'dark-glazing');
 }
 panel(roundedRect(0,2.37,.40,1.08,.07),.053,'dark-glazing');
 for(const x of [-.98,.98])panel(roundedRect(x,1.18,.24,.135,.05),.056,'lamp');
}
export function createLegacyMetroExterior({detail='near'}={}){
 const near=detail==='near',root=new THREE.Group(),cars=[];
 const materials=Object.fromEntries(Object.entries(colors).map(([key,color])=>[key,new THREE.MeshStandardMaterial({color,roughness:key==='shell'||key==='metal-ribs'?.48:.71,metalness:key==='shell'||key==='metal-ribs'?.4:.08,side:THREE.DoubleSide})]));
 for(let i=0;i<2;i++){
  const b=new MeshBatch(),half=L/2-.19;shell(b,half);
  b.box(0,.53,0,2.67,.42,L-1.55,'under');
  for(const z of [-7.8,-6.65,6.65,7.8])for(const x of [-1.12,1.12])b.cylinder(x,.43,z,.39,.22,near?10:6,'under');
  for(const s of [-1,1])side(b,s,half,near);
  cab(b,i===0?1:-1,half);
  // Short dark visual connection only. No actual gangway or machinery.
  b.box(0,1.83,(i===0?-1:1)*(half+.09),1.8,1.96,.18,'under');
  const car=b.finish(materials);car.name='legacy-exterior-section-'+(i+1);car.position.z=(.5-i)*L;root.add(car);cars.push(car);
 }
 root.name='Generic older metro exterior (logo-free)';root.userData={...LEGACY_METRO_EXTERIOR,model:'generic legacy-inspired exterior',detail};return{root,cars,materials};
}
