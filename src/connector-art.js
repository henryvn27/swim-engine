import {attachFixedTunnelLight} from './tunnel-lighting.js';
import * as T from 'three';

// Original Connector reference kit: sound-wall cap/weep detail, overpass
// structure, covered roadway and distinct Atlanta-inspired tower profiles.
// Dimensioned in game-space metres; it is not a surveyed reconstruction.
const solid=(color,options={})=>new T.MeshStandardMaterial({color,roughness:.81,...options});
const material={
 coping:solid(0x89847b,{side:T.DoubleSide}), panelSeam:solid(0x706e65), base:solid(0x6e695e), drain:solid(0x303338),
 bridge:solid(0x827b6e), girder:solid(0x42464a,{metalness:.21}), steel:solid(0x444f50,{metalness:.44}),
 baffle:solid(0x494541), tile:solid(0x9c9b91,{roughness:.96}), band:solid(0x655d52,{roughness:.92}),
 niche:solid(0x272627), fixture:solid(0x30343a,{metalness:.3}), conduit:solid(0x64696b,{metalness:.38}),
 diffuser:solid(0xded2b6,{emissive:0xf8d5a4,emissiveIntensity:1.1,roughness:.57}),
 amber:solid(0xc39149,{emissive:0xda9b4b,emissiveIntensity:.40}),
 crown:solid(0x8c7d6f), cornice:solid(0x746c62), trim:solid(0x454a4b,{metalness:.28}),
 bronze:solid(0x78664c,{metalness:.34}), windowBand:solid(0x464d50,{roughness:.44,metalness:.19}),
 beacon:solid(0x722e2b,{emissive:0xb8483b,emissiveIntensity:.38}),
};
let textures;
const frac=n=>n-Math.floor(n);
const field=(x,y)=>frac(Math.sin(x*124.358+y*78.233)*43758.5453);
function castTexture(kind){
 const n=256,bytes=new Uint8Array(n*n*4), inside=kind==='tunnel',soffit=kind==='ceiling';
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=x/n,v=y/n,panel=Math.floor(u*4),s=u*4-panel;
  const fleck=(field(x,y)-.5)*9,coarse=(field(Math.floor(x/7),Math.floor(y/7))-.5)*5;
  const form=soffit?Math.sin(x*.44)*2:Math.sin((u*4)*Math.PI*16)*.9;
  const dirt=soffit?1.5+Math.sin(u*8.1)*1.8:13*Math.exp(-v*13)+(.3+field(x,8)*2.4)*Math.exp(-v*3.2);
  const seam=soffit?(x%64<2?10:0):(s<.018||v>.99?27:s<.050?7:0);
  const tie=!soffit&&((s>.14&&s<.166)||(s>.83&&s<.858))&&((v>.78&&v<.80)||(v>.27&&v<.292))?18:0;
  const streak=!soffit&&field(x,99)<.085?(2+8*field(x,302))*Math.max(0,1-Math.abs(v-.58)*1.7):0;
  const shift=(field(panel,63)-.5)*11,base=inside?154:soffit?111:164, tile=inside&&v>.22&&v<.54?(y%19<1||x%25<1?-11:8):0;
  const i=(y*n+x)*4,value=base+shift+fleck+coarse+form+tile-dirt-seam-tie-streak;
  bytes[i]=value+1;bytes[i+1]=value;bytes[i+2]=value-(inside?3:5);bytes[i+3]=255;
 }
 const tex=new T.DataTexture(bytes,n,n);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
 tex.anisotropy=4;tex.needsUpdate=true;return tex;
}
function cast(){
 if(!textures)textures={
  wall:solid(0xb3b0aa,{map:castTexture('retaining'),roughness:.94,side:T.DoubleSide}),
  inner:attachFixedTunnelLight(solid(0xa8a59e,{map:castTexture('tunnel'),roughness:1,side:T.DoubleSide}),1.28),
  roof:attachFixedTunnelLight(solid(0x85807b,{map:castTexture('ceiling'),roughness:1,side:T.DoubleSide}),.98),
 };
 return textures;
}
function add(g,geo,mat,x=0,y=0,z=0){
 const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);g.add(mesh);return mesh;
}
const block=(g,m,x,y,z,w,h,d)=>add(g,new T.BoxGeometry(w,h,d),m,x,y,z);
function curve(g,a,b,x1,x2,y1,y2,mat,center,vertical){
 const p=[],uv=[],ix=[],n=Math.max(1,Math.ceil((b-a)/3));
 for(let i=0;i<=n;i++){
  const z=a+(b-a)*i/n, c=center(z);
  p.push(c+x1,y1,-z,c+x2,y2,-z);
  if(vertical){const q=z/14;uv.push(q,0,q,1);}
  else uv.push(x1/11,z/12,x2/11,z/12);
  if(i<n){const k=i*2;ix.push(k,k+1,k+2,k+1,k+3,k+2);}
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals();
 return add(g,geo,mat);
}
export function addRetainingWall(g,a,b,left,right,height,center,shared=material){
 for(const [at,dir] of [[left,-1],[right,1]]){
  curve(g,a,b,at,at,height,0,cast().wall,center,true);
  curve(g,a,b,at-dir*.10,at+dir*.22,height+.066,height+.066,shared.coping,center,false);
  curve(g,a,b,at-dir*.045,at-dir*.045,.18,.03,shared.coping,center,true);
  for(let z=Math.ceil(a/14)*14;z<b;z+=14){
   const x=center(z)+at;
   block(g,shared.panelSeam,x-dir*.012,height*.50,-z,.07,height,.072);
   block(g,shared.drain,x-dir*.025,.30,-z-1.46,.065,.13,.28);
  }
 }
}

export function addConnectorOverpass(g,z,lo,hi,median,center,guideMaterial){
 const x=center(z),mid=x+(lo+hi)*.5,span=hi-lo;
 block(g,material.bridge,mid,6.66,-z,span,.83,9.76);
 block(g,material.coping,mid,7.34,-z,span,.38,10.05);
 for(const side of [-1,1]){
  const face=-z+side*4.72;
  block(g,material.bridge,mid,7.68,face,span,.67,.26);
  block(g,material.steel,mid,8.12,face,span,.13,.13);
  for(let i=lo+1.7;i<hi;i+=4.2)block(g,material.steel,x+i,8.01,face,.078,.35,.078);
 }
 for(let i=-3;i<=3;i++){
  const zz=-z+i*1.3;
  block(g,material.girder,mid,6.13,zz,span,.49,.15);
  block(g,material.girder,mid,5.91,zz,span,.12,.41);
 }
 for(const edge of [lo,median,hi]){
  const xx=x+edge;
  block(g,material.bridge,xx,2.93,-z,1.02,5.63,1.32);
  block(g,material.base,xx,.22,-z,1.45,.44,1.60);
  block(g,material.bridge,xx,5.57,-z,1.68,.53,4.75);
  for(const side of [-1,1])block(g,material.baffle,xx,5.93,-z+side*1.33,1.22,.18,.68);
 }
 const signX=x+4.0,signZ=-z+5.08;
 block(g,material.steel,signX,5.88,signZ,4.48,1.95,.10);
 add(g,new T.PlaneGeometry(4.27,1.74),guideMaterial,signX,5.88,signZ+.056);
 for(const dx of [-1.52,1.52])block(g,material.steel,signX+dx,6.75,signZ,.105,.75,.12);
}

export function addTunnelInterior(g,ts,te,tl,tr,ceiling,center){
 const m=cast();
 curve(g,ts,te,tl,tr,ceiling,ceiling,m.roof,center,false);
 for(const [wall,sign] of [[tl,-1],[tr,1]]){
  curve(g,ts,te,wall,wall,ceiling,0,m.inner,center,true);
  curve(g,ts,te,wall-sign*.045,wall-sign*.045,.74,.67,material.band,center,true).material.side=T.DoubleSide;
  curve(g,ts,te,wall-sign*.10,wall-sign*.10,4.84,4.79,material.conduit,center,true).material.side=T.DoubleSide;
  curve(g,ts,te,wall-sign*.10,wall-sign*.10,4.98,4.94,material.conduit,center,true);
 }
 const start=ts+1,end=te-1;
 for(let z=10+Math.ceil((start-10)/10.5)*10.5;z<end;z+=10.5){
  const x=center(z);
  for(const side of [-1,1]){
   // Near the existing real light-controller's lanes. Steel housings and
   // recessed emitters read as distinct fixtures without another GPU light.
   const xx=x+side*6.65;
   block(g,material.fixture,xx,ceiling-.046,-z,.44,.13,2.05);
   block(g,material.diffuser,xx,ceiling-.116,-z,.28,.029,1.78);
   block(g,material.amber,x+(side<0?tl+.078:tr-.078),.90,-z,.067,.105,.23);
  }
 }
 for(let z=Math.ceil(start/30)*30;z<end;z+=30){
  const x=center(z)+tr-.045;
  block(g,material.baffle,x,1.59,-z,.14,2.20,1.20);
  block(g,material.niche,x-.084,1.57,-z,.037,1.91,.91);
  block(g,material.steel,x-.112,1.42,-z+.28,.039,.07,.067);
  block(g,material.amber,x-.12,2.58,-z,.061,.12,.31);
 }
 // The low same-side curb is outside the right running shoulder/rail.
 curve(g,ts,te,tr-.97,tr,.15,.15,material.base,center,false);
}
export function addTunnelPortal(g,z,entrance,tl,tr,h,center){
 const x=center(z),mid=x+(tl+tr)/2,face=entrance?1:-1,w=tr-tl;
 const zz=-z;
 // Portal trim is all above clearance or outside the travel envelope.
 block(g,material.bridge,mid,h+.70,zz,w+3.55,1.40,2.26);
 block(g,material.coping,mid,h+1.46,zz,w+4.10,.21,2.53);
 block(g,material.baffle,mid,h+.13,zz+face*1.05,w+.14,.24,.23);
 for(const side of [-1,1]){
  const at=x+(side<0?tl:tr);
  block(g,material.bridge,at+side*.67,h*.5,zz,1.27,h,2.32);
  block(g,material.coping,at+side*.29,h*.50,zz+face*1.19,.32,h,.20);
  for(let yy=1.18;yy<4.75;yy+=1.28)block(g,material.band,at+side*.78,yy,zz+face*1.18,.86,.042,.083);
  block(g,material.fixture,at+side*1.18,4.29,zz+face*1.19,.44,.26,.16);
  block(g,material.diffuser,at+side*1.18,4.22,zz+face*1.29,.31,.10,.05);
 }
}
export function skylineLotReserved(a,b,side){
 const lots=side>0?[1134,1272]:[1082,1211];
 const z=(a+b)/2;
 return lots.some(lot=>Math.abs(lot-z)<33);
}
export function addSkylineLandmark(g,a,b,center,wall,roof,mats){
 const tower=(z,offset,w,d,h,style,profile)=>{
  const x=center(z)+offset;
  add(g,wall(w,h,d,style,.14,profile),mats[style],x,3+h*.5,-z);
  add(g,roof(w,d,profile),material.crown,x,3+h,-z);
  return x;
 };
 // Peachtree Street's stepped tan shaft and slender metal crown silhouette.
 if(a<=1134&&1134<b){
  const z=1134,w=32,d=27,h=111,x=tower(z,47,w,d,h,1,2);
  for(const [y,ratio,depth] of [[55,1.018,.23],[99,1.024,.38],[110,1.04,.58]])block(g,material.cornice,x,y+3,-z,w*ratio,depth,d*ratio);
  block(g,material.crown,x,120.0,-z,22,12,18);
  block(g,material.cornice,x,126.7,-z,17,1.8,15);
  const top=add(g,new T.CylinderGeometry(3.4,9.6,19.0,8),material.bronze,x,136.8,-z);top.rotation.y=Math.PI/8;
  add(g,new T.CylinderGeometry(.30,1.1,11.0,8),material.bronze,x,150.5,-z);
  add(g,new T.SphereGeometry(.42,6,4),material.beacon,x,156.1,-z);
 }
 // An unmistakably round dark tower, broken by a stacked rooftop volume.
 if(a<=1211&&1211<b){
  const z=1211,x=center(z)-66,h=97,r=12.2;
  const geo=new T.CylinderGeometry(r,r,h,24,1,false);
  const uv=geo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*2.9,uv.getY(i)*3.13);
  add(g,geo,mats[2],x,3+h/2,-z);
  for(const [y,rr,t] of [[19,13,.58],[95,12.55,.70],[98,13.65,1.0],[102,13.8,.97],[105,11.3,1.35]])add(g,new T.CylinderGeometry(rr,rr,t,24),material.windowBand,x,y+3,-z);
  add(g,new T.CylinderGeometry(10.9,11.6,3,24),material.crown,x,110,-z);
 }
 // Mid-rise limestone/vertical glazing to keep the two crowns from
 // looking like interchangeable copies. Behind rather than on the road.
 if(a<=1082&&1082<b)tower(1082,-57,25,20,75,0,4);
 if(a<=1272&&1272<b)tower(1272,82,42,30,80,3,3);
}
