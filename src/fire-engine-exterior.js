// Original compact, Atlanta-inspired fictional fire-engine exterior.
// The existing simulated collision envelope remains 2.60 x 2.85 x 7.30 m.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function createFireEngineExterior(){
 const g=new T.Group();g.name='RoadsideFireEngine';
 const mat=(color,roughness=.55,metalness=.08)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const red=mat(0xbd2027),white=mat(0xf0eee7),dark=mat(0x252b32),glass=mat(0x253b49,.19,.45),silver=mat(0xb2b9bd,.38,.70),rubber=mat(0x17191b,.93,.01),yellow=mat(0xffda4a),lens=mat(0xf8f3dd,.26),amber=mat(0xf6a33a,.33);
 const add=(geo,m,x,y,z,rx=0,ry=0,rz=0)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);g.add(o);return o;};
 const box=(m,x,y,z,w,h,d)=>add(new T.BoxGeometry(w,h,d),m,x,y,z);
 const cylinder=(m,x,y,z,r,w)=>add(new T.CylinderGeometry(r,r,w,20),m,x,y,z,0,0,Math.PI/2);
 // Structural lower chassis is narrow enough to leave recessed wheel wells.
 box(dark,0,.67,0,1.67,.66,7.04);
 box(red,0,1.57,-2.02,2.40,1.33,3.08);
 box(white,0,2.47,-2.03,2.42,.46,3.04);
 box(red,0,1.93,1.45,2.40,1.37,4.14);
 box(dark,0,2.647,1.44,2.35,.075,4.02);
 // Full-width faceted front and tall split glass, not a flat toy slit.
 box(silver,0,.54,-3.51,2.53,.28,.24);
 box(dark,0,1.08,-3.57,1.54,.62,.05);
 box(silver,0,1.08,-3.603,1.39,.53,.03);
 for(let y=.855;y<=1.31;y+=.073)box(dark,0,y,-3.626,1.26,.027,.018);
 box(dark,0,2.07,-3.575,2.23,.93,.035);
 for(const s of [-1,1]){
  box(glass,s*.565,2.085,-3.60,1.034,.79,.028);
  box(dark,s*1.01,1.10,-3.579,.38,.52,.05);
  box(lens,s*1.01,1.19,-3.615,.32,.15,.025);
  box(amber,s*1.01,.99,-3.615,.32,.11,.025);
  // Recessed wheel wells: lower painted panels are split around each wheel.
  for(const [z0,z1] of [[-3.54,-2.81],[-1.65,.99],[2.13,3.50]])
   box(red,s*1.135,.94,(z0+z1)/2,.16,.69,z1-z0);
  for(const z of [-2.23,1.56]){
   cylinder(rubber,s*1.087,.52,z,.52,.38);
   cylinder(silver,s*1.285,.52,z,.31,.029);
   cylinder(dark,s*1.296,.52,z,.14,.008);
   // Rounded perimeter, dark recess and silver fender lip.
   const arch=new T.RingGeometry(.525,.59,24,1,0,Math.PI);
   // Ring local x spans along z; vertical is local y; normals face out.
   add(arch,silver,s*1.227,.52,z,0,s*Math.PI/2,0);
  }
  for(const [z,len] of [[-2.83,1.18],[-1.38,1.10]]){
   box(dark,s*1.217,2.076,z,.028,.76,len);
   box(glass,s*1.235,2.088,z,.019,.65,len-.10);
   box(silver,s*1.228,1.43,z+.26,.04,.045,.24);
  }
  box(dark,s*1.222,1.55,-2.15,.025,.27,.027);
  box(silver,s*1.244,1.02,-.58,.075,.18,.73);
  box(dark,s*1.263,2.09,-3.22,.065,.27,.16);
  // Broad exterior reflective belt, interrupted at wheels only by height.
  box(white,s*1.214,1.32,0,.035,.15,6.94);
  box(yellow,s*1.235,1.224,0,.018,.025,6.94);
  for(const [z,w] of [[.24,1.02],[1.55,1.25],[2.89,1.12]]){
   box(dark,s*1.218,1.98,z,.036,1.06,w);
   box(silver,s*1.242,1.98,z,.026,.95,w-.12);
   for(let y=1.59;y<2.40;y+=.09)box(dark,s*1.259,y,z,.012,.011,w-.16);
  }
  box(amber,s*1.24,1.13,3.30,.035,.10,.18);
 }
 box(silver,0,.54,3.52,2.52,.25,.24);
 box(dark,0,1.94,3.528,1.74,1.20,.042);
 box(silver,0,1.94,3.559,1.59,1.08,.025);
 for(let y=1.45;y<2.43;y+=.09)box(dark,0,y,3.58,1.50,.012,.012);
 // A continuous graphic chevron panel, clipped to its rectangular rear area.
 const chevron=(poly,m)=>{const shape=new T.Shape();poly.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();add(new T.ShapeGeometry(shape),m,0,0,3.579);};
 box(yellow,0,1.055,3.55,2.41,.57,.035);
 for(const s of [-1,1]){
  // Draw alternating sloped stripes using clipped polygons rather than tilted boxes.
  for(let p=-1.2;p<1.2;p+=.42){
   let points=[[0,.77+p],[1.20,.77+p+.72],[1.20,.98+p+.72],[0,.98+p]];
   for(const [bound,upper] of [[.77,false],[1.34,true]]){
    const keep=([,y])=>upper?y<=bound:y>=bound;const out=[];
    for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];if(keep(a))out.push(a);if(keep(a)!==keep(b)){const t=(bound-a[1])/(b[1]-a[1]);out.push([a[0]+(b[0]-a[0])*t,bound]);}}points=out;
   }
   if(points.length>=3)chevron(points.map(([x,y])=>[s*x,y]).reverse(),red);
  }
  box(lens,s*1.06,1.65,3.58,.17,.12,.035);
 }
 box(dark,0,2.735,-3.12,1.89,.09,.26);
 // Batch immutable exterior by material; flashing lamp meshes stay independent.
 const groups=new Map();
 for(const o of [...g.children]){
  o.updateMatrix();const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
  geo.applyMatrix4(o.matrix);const bucket=groups.get(o.material)||[];bucket.push(geo);groups.set(o.material,bucket);
  o.geometry.dispose();g.remove(o);
 }
 for(const [m,parts] of groups){g.add(new T.Mesh(mergeGeometries(parts),m));parts.forEach(p=>p.dispose());}
 const lamps=[];
 for(const [x,y,z] of [[-.67,2.77,-3.12],[.67,2.77,-3.12],[-1.04,2.36,3.51],[1.04,2.36,3.51]]){
  const m=mat(0xe92c32,.36);m.emissive.setHex(0xde1014);
  lamps.push(box(m,x,y,z,.27,.115,.15));
 }
 return {g,lamps};
}
