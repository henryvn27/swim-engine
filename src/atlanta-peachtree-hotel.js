// Existing public hotel exterior, not the announced renovation concept.
// Both exact source part rings and the inherited overall 98m tag are required.
// Only visual vertical massing is corrected; existing physical ring walls,
// base datums and terrain stay in the shared district pipeline.
import * as THREE from 'three';
import {buildingBaseHeight} from './atlanta-building-envelope.js';
const baseRing='[[-129.06,-2366.81],[-84.88,-2367.65],[-60.9,-2368.1],[-26.84,-2368.75],[-22.36,-2368.85],[-21.77,-2337.98],[-27.44,-2337.87],[-70.35,-2337.05],[-78.87,-2336.89],[-84.09,-2336.79],[-128.47,-2335.94],[-128.79,-2352.84],[-128.9,-2358.74],[-129.01,-2364.68],[-129.06,-2366.81]]';
const towerRing='[[-111.8,-2364.57],[-54.89,-2365.66],[-54.43,-2341.42],[-70.44,-2341.11],[-70.35,-2337.05],[-78.87,-2336.89],[-78.95,-2341.24],[-111.35,-2340.63],[-111.8,-2364.57]]';
export const HOTEL_PODIUM_HEIGHT=4*3.3; // source levels, conventional estimated pitch; NOT survey
const palette={stone:0xc5c7c7,return:0xa6a9a8,glass:0x364550,mullion:0x687e86,roof:0x777d7c,base:0x858b8b};
const records=[['1456370857','4',baseRing],['1456370858','25',towerRing]];
const match=(b,id,levels,ring)=>String(b?.id)===id&&b.tags?.building==='yes'&&b.tags['building:part']==='yes'&&String(b.tags['building:levels'])===levels&&String(b.tags.height)==='98'&&!b.holes?.length&&!b.tags.min_height&&!b.tags['building:min_level']&&!b.tags['roof:shape']&&!b.visualBaseRing&&!b.stackBaseRing&&JSON.stringify(b.ring)===ring;
export function planPeachtreeHotelExterior(visual,elev){
 const [podium,tower]=records.map(([id,levels,ring])=>visual.find(b=>match(b,id,levels,ring)));
 if(!podium||!tower)return null;
 const podiumBase=buildingBaseHeight(podium,elev),towerBase=buildingBaseHeight(tower,elev),podiumTop=podiumBase+HOTEL_PODIUM_HEIGHT,towerTop=towerBase+98;
 if(![podiumBase,towerBase].every(Number.isFinite)||Math.abs(towerBase-podiumBase)>2||towerTop-podiumTop<70)return null;
 return {podium,tower,podiumBase,towerBase,podiumTop,towerTop};
}
function shell(b,y0,y1,near,podium){
 const r=b.ring.slice(0,-1),winding=Math.sign(r.reduce((s,a,i)=>{const q=r[(i+1)%r.length];return s+a[0]*q[1]-q[0]*a[1]},0)),bins=new Map(),put=(color,vs)=>{if(!bins.has(color))bins.set(color,[]);bins.get(color).push(...vs);};
 const quad=(a,c,d,e,color)=>put(color,(winding>0?[a,e,c,c,e,d]:[a,c,e,c,d,e]).flat());
 const cap=(y,up,color)=>{const shape=new THREE.Shape(r.map(([x,z])=>new THREE.Vector2(x,-z))),geo=new THREE.ShapeGeometry(shape).toNonIndexed();geo.rotateX(-Math.PI/2);geo.translate(0,y,0);const a=geo.attributes.position.array;for(let i=0;i<a.length;i+=9)put(color,up?[...a.subarray(i,i+9)]:[...a.subarray(i,i+3),...a.subarray(i+6,i+9),...a.subarray(i+3,i+6)]);geo.dispose();};
 if(podium)cap(y0,false,'stone');cap(y1,true,'roof');
 for(let i=0;i<r.length;i++){
  const a=r[i],b=r[(i+1)%r.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),nx=-dz/len*winding,nz=dx/len*winding;
  const p=(u,y,inset=0)=>[a[0]+dx*u+nx*inset,y,a[1]+dz*u+nz*inset];
  const panel=(u,v,y,h,depth,color)=>{if(v-u<1e-6||h-y<1e-6)return;quad(p(u,y,depth),p(v,y,depth),p(v,h,depth),p(u,h,depth),color);};
  const opening=(u,v,lo,hi,depth,color)=>{panel(u,v,lo,hi,depth,color);if(depth>0){for(const k of [u,v])quad(p(k,lo,0),p(k,lo,depth),p(k,hi,depth),p(k,hi,0),'return');for(const y of [lo,hi])quad(p(u,y,0),p(v,y,0),p(v,y,depth),p(u,y,depth),'return');}};
  const strip=(u,v,lo,hi,{pitch=6.2,depth=.20,edge=.11,subdivide=false}={})=>{
   const n=Math.max(1,Math.round((v-u)*len/pitch));
   for(let j=0;j<n;j++){
    const l=u+(v-u)*j/n,h=u+(v-u)*(j+1)/n,L=l+(h-l)*edge,R=h-(h-l)*edge;
    panel(l,L,lo,hi,0,'stone');panel(R,h,lo,hi,0,'stone');opening(L,R,lo,hi,near?depth:0,'glass');
    if(near&&subdivide&&depth>0){for(const t of [1/3,2/3]){const q=L+(R-L)*t,hw=.055/len;panel(q-hw,q+hw,lo,hi,depth*.7,'mullion');}}
   }
  };
  if(podium){
   // Four mapped levels, estimated 13.2m. The photographed low glazed
   // lower two levels support a wide, largely blank pale upper fascia.
   // Preserve each exact perimeter edge, no external canopies/entrance guesses.
   panel(0,1,y0,y0+.65,0,'base');
   for(const [lo,hi] of [[y0+.65,y0+3.45],[y0+4.0,y0+7.2]]){
    if(len>4)strip(0,1,lo,hi,{pitch:5.4,depth:0,subdivide:false});else panel(0,1,lo,hi,0,'stone');
   }
   panel(0,1,y0+3.45,y0+4,0,'base');panel(0,1,y0+7.2,y1,0,'stone');continue;
  }
  // Long north/south walls have grouped dark glazing and pale framing.
  // Narrow east/west ends and the source central projection are mostly
  // opaque, except the independently photographed upper horizontal strip.
  const broad=Math.abs(dx)>Math.abs(dz)*2&&len>10;
  const bodyLo=y0+.80,bodyHi=y1-8.1;
  panel(0,1,y0,bodyLo,0,'stone');
  if(broad){
   // The photographed central divider matches the surviving mapped south
   // projection; on the long north edge only the planar facade divider
   // is authored. Its width/room-window count are approximations.
   const pi=(-75-a[0])/dx,hw=3.25/Math.abs(dx),blocks=pi>hw+.02&&pi<1-hw-.02?[[0,pi-hw],[pi+hw,1]]:[[0,1]];
   if(blocks.length===2)panel(pi-hw,pi+hw,bodyLo,bodyHi,0,'stone');
   const pitch=(bodyHi-bodyLo)/20;
   for(let l=0;l<20;l++){
    const y=bodyLo+l*pitch,hi=y+pitch,band=l%2===0?.65:.28;
    for(const [u,v] of blocks){panel(u,v,y,y+band,0,'stone');strip(u,v,y+band,hi,{pitch:6.3,depth:.25,edge:.075,subdivide:true});}
   }
  }else panel(0,1,bodyLo,bodyHi,0,'stone');
  // Actual photographs show a small crown strip of windows, blank upper
  // concrete panel and plain flat cap. No changing hotel logos.
  panel(0,1,bodyHi,y1-7.45,0,'stone');
  if(len>=10)strip(0,1,y1-7.45,y1-4.4,{pitch:broad?6.3:3.6,depth:.18,edge:.07,subdivide:broad});else panel(0,1,y1-7.45,y1-4.4,0,'stone');
  panel(0,1,y1-4.4,y1,0,'stone');
 }
 const group=new THREE.Group();group.name=podium?'Peachtree Hotel Midtown · mapped podium':'Peachtree Hotel Midtown · mapped tower';group.userData={peachtreeHotelExterior:true,osmId:b.id,podium,near,sourceFootprint:b.ring,approximatePodiumHeight:HOTEL_PODIUM_HEIGHT,y0,y1};
 for(const [color,vs] of bins){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vs,3));g.computeVertexNormals();const mesh=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:palette[color],side:THREE.DoubleSide}));mesh.userData.peachtreeHotelRole=color;group.add(mesh);}
 return group;
}
export function createPeachtreeHotelExterior(plan,b,{near=false}={}){
 if(!plan)return null;
 if(b===plan.podium)return shell(b,plan.podiumBase,plan.podiumTop,near,true);
 if(b===plan.tower)return shell(b,plan.podiumTop,plan.towerTop,near,false);
 return null;
}
