import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {LANE,seeded} from './traffic.js';
import {pavementShade} from './pavement.js';
import {ruralCenter,ruralHeading,RURAL_CHUNK,RURAL_PAVED_WIDTH,RURAL_OPPOSITE_LEFT,RURAL_OPPOSITE_RIGHT} from './rural-route.js';
const half=RURAL_PAVED_WIDTH/2, H=RURAL_OPPOSITE_LEFT;
const rgb={
 asphalt:0x363a3b,shoulder:0x5d5a4f,white:0xd6d4c7,yellow:0xdcb14b,grass:0x77876b,pasture:0x829071,
 grassDeep:0x647557,dirt:0x8b715d,wood:0x5d4e40,pine:0x263c32,pineSun:0x45533f,
 leafy:0x586844,silver:0x7b8280,reflector:0xc6b96f,barn:0x8a4b3a,roof:0x494640,
 barnTrim:0xd6c7aa,drive:0x988672,hay:0xaaa170,black:0x30352d
};
const mat=(name,hex)=>new T.MeshStandardMaterial({name:'Rural '+name,color:hex,roughness:1});
function terrainTexture(kind){
 const size=128,bytes=new Uint8Array(size*size*4),rand=seeded(kind==='grass'?60403:75306),v=2*Math.PI/size;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const dark=kind==='grass'?172:184;
  const q=dark+13*Math.sin(v*(2*x+y))+16*Math.cos(v*(x-3*y))+(rand()-.5)*(kind==='grass'?70:104),p=(y*size+x)*4;
  const c=n=>Math.max(0,Math.min(255,n));
  bytes[p]=c(q*(kind==='grass'?1.02:1.09));bytes[p+1]=c(q*(kind==='grass'?1.04:.99));bytes[p+2]=c(q*(kind==='grass'?.94:.87));bytes[p+3]=255;
 }
 const t=new T.DataTexture(bytes,size,size);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
export function createRuralPalette(roadMaterial=null){

 const palette=Object.fromEntries(Object.entries(rgb).map(([name,hex])=>[name,mat(name,hex)]));
 const grass=terrainTexture('grass'),dirt=terrainTexture('dirt');
 for(const key of ['grass','grassDeep','pasture'])palette[key].map=grass;
 for(const key of ['dirt','drive','shoulder'])palette[key].map=dirt;
 for(const key of ['grass','grassDeep','pasture','dirt','drive','shoulder'])palette[key].vertexColors=true;
 if(roadMaterial){palette.asphalt.dispose();palette.asphalt=roadMaterial;}
 return palette;
}
const pitch=(z,x)=>ruralCenter(z)+x;
const widthAt=(a,b,t)=>a+(b-a)*t;
function terrain(z,x){
 const setback=Math.max(0,x>half?x-half-6:H-x-6),w=Math.min(1,setback/36);
 return -.06+w*(1.8+1.9*Math.sin(z/110+Math.abs(x)*.053)+.9*Math.sin(z/58+x*.034));
}
function ribbon(a,b,left,right,material,y,dist=4,cols=1){
 const sections=Math.max(1,Math.ceil((b-a)/dist)),points=[],uv=[],indices=[],colors=[],lights=[];
 const paved=material.name==='Rural asphalt'||material.vertexColors&&!!material.normalMap;
 for(let j=0;j<=sections;j++){
  const z=widthAt(a,b,j/sections);
  for(let k=0;k<=cols;k++){
   const x=widthAt(left,right,k/cols);points.push(pitch(z,x),typeof y==='function'?y(z,x):y,-z);uv.push((pitch(z,x))*(paved?.44:.31),z*(paved?.44:.31));
   const shade=paved?pavementShade(x,z,LANE):.80+.10*Math.sin(z*.085+x*.23)+.05*Math.cos(z*.21-x*.46)+.035*Math.sin(z*.48+x*.95);
   colors.push(shade,shade,shade);lights.push(0);
   if(j<sections&&k<cols){const i=j*(cols+1)+k;indices.push(i,i+1,i+cols+1,i+1,i+cols+2,i+cols+1);}
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setAttribute('swimTunnelLane',new T.Float32BufferAttribute(lights,1));g.setIndex(indices);g.computeVertexNormals();
 const mesh=new T.Mesh(g,material);mesh.receiveShadow=true;return mesh;
}
const assets={
 pineCrown:()=>{
  const geo=new T.SphereGeometry(1,10,6),v=geo.attributes.position;
  for(let i=0;i<v.count;i++){const y=v.getY(i),u=Math.atan2(v.getZ(i),v.getX(i));const w=(1-.30*y)*(1+.15*Math.cos(u*5+y*4)+.10*Math.sin(u*8-y*5));v.setXYZ(i,v.getX(i)*w,y*.50,v.getZ(i)*w);}
  geo.computeVertexNormals();return geo;
 },mound:()=>new T.IcosahedronGeometry(1,1),
 round:()=>new T.CylinderGeometry(1,1,1,8),beam:()=>new T.BoxGeometry(1,1,1),
 shedRoof:()=>{const shape=new T.Shape();shape.moveTo(-.5,0);shape.lineTo(.5,0);shape.lineTo(0,.4);shape.closePath();const geo=new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false});geo.translate(0,0,-.5);return geo;},
};
const opposite=RURAL_OPPOSITE_RIGHT;
export function createRuralChunk(index,palette=createRuralPalette(),{compact=false}={}){
 const a=index*RURAL_CHUNK,b=a+RURAL_CHUNK,random=seeded((index*1456247+47191)|0);
 const g=new T.Group();g.name='Pine County · rural scene '+index;g.userData.route='rural';
 const ribbons=new Map();
 const segment=(l,r,m,y,start=a,end=b)=>{
  const road=ribbon(start,end,l,r,palette[m],y,m==='asphalt'?2.5:4,m==='asphalt'?Math.ceil((r-l)/.56):1);
  if(!ribbons.has(m))ribbons.set(m,[]);ribbons.get(m).push(road.geometry);
 };
 segment(-half,half,'asphalt',0);segment(H,opposite,'asphalt',0);
 segment(-half,-5.55,'shoulder',.003);segment(5.55,half,'shoulder',.003);
 segment(-half-.50,-half,'dirt',-.012);segment(half,half+.65,'dirt',-.012);
 segment(opposite,-half-.5,'grassDeep',-.033);
 // Terrain is added after batched road surfaces.
 const verges=[ribbon(a,b,H-84,H,palette.grassDeep,terrain,5,12),ribbon(a,b,half+.65,half+96,palette.pasture,terrain,5,14)];
 // Lane lines and the separate opposing carriageway. Continuous fog-line
 // markings align exactly with the physical route's shoulder boundaries.
 for(const [x,color] of [[-5.55,'yellow'],[5.55,'white'],[H+.72,'white'],[opposite-.72,'yellow']])segment(x-.075,x+.075,color,.021);
 for(const x of [-LANE/2,LANE/2,H+1+LANE]){
  for(let z=Math.ceil((a-3.6)/12)*12;z<b;z+=12){
   const start=Math.max(a,z),end=Math.min(b,z+3.6);
   if(end>start)segment(x-.068,x+.068,'white',.023,start,end);
  }
 }
 const batch=new Map(),dummy=new T.Object3D();
 function place(asset,material,x,y,z,sx,sy,sz,rot=0){
  const key=asset+':'+material,found=batch.get(key)||{asset,material,items:[]};batch.set(key,found);
  dummy.position.set(x,y,-z);dummy.rotation.set(0,rot,0);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();found.items.push(dummy.matrix.clone());
 }
 const pitchPlace=(asset,material,x,y,z,...rest)=>place(asset,material,pitch(z,x),y,z,...rest);
 // Safety edge matches the exact Rapier rails, but reads as an open rural
 // roadside: low galvanized beams and plain delineators, not urban walls.
 for(const side of [-1,1]){
  const edge=side*(half+.16);
  segment(edge-.07,edge+.07,'silver',.59);segment(edge-.052,edge+.052,'silver',.46);
  for(let z=a+4;z<b;z+=8){
   pitchPlace('beam','wood',edge,.30,z,.12,.66,.13,ruralHeading(z));
   if((z-a)%16<8)pitchPlace('beam','reflector',edge,.64,z,.13,.07,.095,ruralHeading(z));
  }
 }
 const weatherturn=Math.floor(index/5);
 const farmStop=((index%17)+17)%17===5;
 const timberEast=!farmStop&&Math.sin(weatherturn*1.2)>.28;
 for(const s of [-1,1]){
  const verge=s<0?H:half;
  for(let p=0;p<(compact?6:13);p++){
   const z=a+random()*RURAL_CHUNK,off=(s<0||timberEast?10:25)+random()*48,x=verge+s*off,y=terrain(z,x);
   const pine=random()<.73,h=4.2+random()*10,r=h*(pine?.19:.25);
   pitchPlace('round','wood',x,y+h*.29,z,.20+h*.014,h*.62,.20+h*.014,random()*1.2);
   for(let crown=0;crown<(pine?3:2);crown++){
    const layer=1-crown*(pine?.31:.27);
    pitchPlace(pine?'pineCrown':'mound',random()<.65?'pine':'pineSun',x+(random()-.5)*.46,y+h*(.57+crown*.12),z,r*layer,h*(pine?.42:.24),r*layer*.92,random()*3);
   }
  }
  for(let p=0;p<5;p++){
   let x=verge+s*(6+random()*17),z=a+random()*RURAL_CHUNK;
   pitchPlace('mound','leafy',x,terrain(z,x)+.38,z,.5+random()*1.4,.45+random()*.45,.55+random(),random()*Math.PI);
  }
 }
 // A real split rail field fence, hay bales and farm outbuildings punctuate
 // open sections. Everything is original mesh geometry.
 if(!timberEast){
  const railX=half+9.2;
  for(let z=a+2;z<b;z+=6){
   const base=terrain(z,railX);
   pitchPlace('beam','wood',railX,base+.6,z,.15,1.3,.17);
   for(const h of [.34,.73]){
    const ze=Math.min(z+6,b+2),zm=(z+ze)*.5;
    pitchPlace('beam','wood',railX,terrain(zm,railX)+h,zm,.09,.10,ze-z+.05,-ruralHeading(zm));
   }
  }
  if(index%5===1||index%5===-4)for(let i=0;i<7;i++){
   const z=a+4+random()*38,x=half+16+random()*18;
   pitchPlace('round','hay',x,terrain(z,x)+.70,z,.65,1.10,.65,random()*3);
  }
  if(farmStop){
   const z=a+27,x=half+31,y=terrain(z,x),w=10.3,d=12.5;
   pitchPlace('beam','barn',x,y+2.35,z,w,4.8,d);
   pitchPlace('shedRoof','roof',x,y+4.65,z,w+1.15,5.2,d+1.1);
   pitchPlace('beam','black',x-w*.44,y+1.23,z+d*.51,2.8,2.55,.12);
   pitchPlace('beam','barnTrim',x+w*.33,y+2.4,z+d*.51,1.5,1.05,.16);
   pitchPlace('beam','drive',half+15,terrain(z,half+15),z,25,.11,3.2);
  }
 }
 // Utility poles and crossarms advertise the road's scale without blue
 // lights or a city skyline.
 if(index%2===0){
  const x=half+7,z=a+24,y=terrain(z,x);
  pitchPlace('round','wood',x,y+4.0,z,.145,8,.145);
  pitchPlace('beam','wood',x,y+7.4,z,2.45,.13,.13);
  for(const j of [-1,0,1])pitchPlace('round','silver',x+j*1.04,y+7.53,z,.07,.21,.07);
 }
 for(const [key,list] of ribbons){
  const geom=mergeGeometries(list);
  for(const part of list)part.dispose();
  g.add(new T.Mesh(geom,palette[key]));
 }
 for(const mesh of verges)g.add(mesh);
 for(const {asset,material,items} of batch.values()){
  const m=new T.InstancedMesh(assets[asset](),palette[material],items.length);
  for(let i=0;i<items.length;i++)m.setMatrixAt(i,items[i]);
  m.instanceMatrix.needsUpdate=true;m.computeBoundingBox();m.computeBoundingSphere();g.add(m);
 }
 return g;
}
