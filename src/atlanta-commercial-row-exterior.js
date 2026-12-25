// Public historic commercial exterior only, preserving the source footprint,
// existing road/plaza/ground, and neutral changing shopfront architecture.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const ID='234733555',MAIN='1456790600',LOW='1456790601';
const RING=[[260.93,-3572.31],[260.67,-3550.7],[258.59,-3549.1],[229.67,-3548.47],[224.89,-3563.38],[235.04,-3563.69],[238.18,-3556.53],[239.85,-3556.51],[239.62,-3566.22],[237.38,-3566.17],[237.37,-3566.97],[223.8,-3566.65],[221.33,-3571.79],[223.62,-3571.83],[224.69,-3571.84],[225.58,-3571.86],[234.08,-3571.99],[234.77,-3572],[236.32,-3572.03],[237.33,-3572.12],[245.18,-3572.17],[246.37,-3572.19],[248.47,-3572.2],[249.84,-3572.21],[260.93,-3572.31]];
export const COMMERCIAL_ROW_DATUM=294.40,COMMERCIAL_ROW_ROOF=302.96,COMMERCIAL_ROW_LOW_ROOF=300.00;
const C={brick:0x8b5a40,brick2:0x98664b,stone:0xd0c3a6,trim:0xe0d4b8,glass:0x526872,glassDark:0x34484c,mullion:0x9b9987,roof:0x77796e,base:0xa99f89};
export const isCommercialRowPublicExterior=b=>String(b?.id)===ID&&!b.holes?.length&&b.ring.length===RING.length&&b.ring.every((p,i)=>Math.hypot(p[0]-RING[i][0],p[1]-RING[i][1])<.025);
const area=r=>r.reduce((s,a,i)=>{const b=r[(i+1)%r.length];return s+a[0]*b[1]-a[1]*b[0]},0)/2;
// The retained source has separate main/low building:part ways, and the
// physical resolver already replaces the parent. Preserve that result;
// substitute the exact parent only in rendering when both source parts
// and shared seam match the reviewed rings.
export function partitionCommercialRowVisual(raw,resolved){
 const parent=raw.find(b=>String(b.id)===ID),main=resolved.buildings.find(b=>String(b.id)===MAIN),low=resolved.buildings.find(b=>String(b.id)===LOW);
 if(!isCommercialRowPublicExterior(parent)||!main||!low||main.holes?.length||low.holes?.length)return resolved;
 const expMain=[...RING.slice(9,11),...RING.slice(19,-1),...RING.slice(0,10)],expLow=[...RING.slice(11,20),RING[10],RING[11]];
 const same=(a,b)=>a.length===b.length&&a.every((p,i)=>Math.hypot(p[0]-b[i][0],p[1]-b[i][1])<.025);
 if(!same(main.ring,expMain)||!same(low.ring,expLow)||Math.abs(Math.abs(area(parent.ring))-Math.abs(area(main.ring))-Math.abs(area(low.ring)))>.08)return resolved;
 return {...resolved,buildings:resolved.buildings.flatMap(b=>String(b.id)===MAIN?[parent]:String(b.id)===LOW?[]:[b])};
}

// Original small repeating masonry tile, entirely procedural. Bricks
// are staggered and aggregate value varies subtly; no reference pixels.
let brickMap=null;
function originalBrickMap(){
 if(brickMap)return brickMap;
 const w=128,h=64,data=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const row=Math.floor(y/8),sx=(x+(row%2?8:0))%w,b=Math.floor(sx/16),j=(y*w+x)*4;
  const mortar=y%8===0||sx%16===0,grain=((x*13+y*7+x*y)%11)-5,v=mortar?255:214+((row*17+b*31)%25)+grain;
  data[j]=v;data[j+1]=v;data[j+2]=v;data[j+3]=255;
 }
 brickMap=new THREE.DataTexture(data,w,h,THREE.RGBAFormat);brickMap.wrapS=brickMap.wrapT=THREE.RepeatWrapping;
 brickMap.magFilter=THREE.LinearFilter;brickMap.minFilter=THREE.LinearMipmapLinearFilter;brickMap.generateMipmaps=true;brickMap.colorSpace=THREE.SRGBColorSpace;brickMap.needsUpdate=true;return brickMap;
}
class Batch{
 constructor(near){this.near=near;this.parts=new Map();}
 add(g,c){if(g.index){const old=g;g=g.toNonIndexed();old.dispose();}for(const k of Object.keys(g.attributes))if(!['position','normal','uv'].includes(k))g.deleteAttribute(k);if(!g.attributes.normal)g.computeVertexNormals();if(!g.attributes.uv)g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));if(!this.parts.has(c))this.parts.set(c,[]);this.parts.get(c).push(g);}
 tri(p,c,uv=null){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p.flat(),3));if(uv)g.setAttribute('uv',new THREE.Float32BufferAttribute(uv.flat(),2));g.computeVertexNormals();this.add(g,c);}
 panel(a,b,y,h,c,sign){if(h<=0)return;const p=[a[0],y,a[1]],q=[b[0],y,b[1]],Q=[b[0],y+h,b[1]],P=[a[0],y+h,a[1]],L=Math.hypot(b[0]-a[0],b[1]-a[1]),u0=(a[0]*(b[0]-a[0])+a[1]*(b[1]-a[1]))/L/1.84,u1=u0+L/1.84,v0=y/.64,v1=(y+h)/.64,A=[u0,v0],B=[u1,v0],C0=[u1,v1],D=[u0,v1];
  this.tri(sign>0?[p,Q,q,p,P,Q]:[p,q,Q,p,Q,P],c,sign>0?[A,C0,B,A,D,C0]:[A,B,C0,A,C0,D]);}
 box(x,y,z,w,h,d,c,ang){let g=new THREE.BoxGeometry(w,h,d);g.rotateY(ang);g.translate(x,y+h/2,z);this.add(g,c);}
 cap(r,y,c){const g=new THREE.ShapeGeometry(new THREE.Shape(r.map(([x,z])=>new THREE.Vector2(x,-z))));g.rotateX(-Math.PI/2);g.translate(0,y,0);this.add(g,c);}
 finish(){const out=new THREE.Group();for(const [c,parts] of this.parts){const g=mergeGeometries(parts);if(g){const map=this.near&&[C.brick,C.brick2].includes(c)?originalBrickMap():null,material=new THREE.MeshLambertMaterial({color:c,side:THREE.DoubleSide,map});if(map)material.userData.atlantaCommercialRowAuthoredMap=true;out.add(new THREE.Mesh(g,material));}parts.forEach(p=>p.dispose());}return out;}
}
export function createCommercialRowPublicExterior(b,{detail='lod'}={}){
 if(!isCommercialRowPublicExterior(b))return null;
 const pts=b.ring.slice(0,-1),cx=pts.reduce((s,p)=>s+p[0],0)/pts.length,cz=pts.reduce((s,p)=>s+p[1],0)/pts.length,r=pts.map(([x,z])=>[x-cx,z-cz]),sign=Math.sign(area(r)),roof=COMMERCIAL_ROW_ROOF-COMMERCIAL_ROW_DATUM,low=COMMERCIAL_ROW_LOW_ROOF-COMMERCIAL_ROW_DATUM;
 const main=[...r.slice(0,11),...r.slice(19)],rear=r.slice(10,20);
 const build=near=>{
  const m=new Batch(near);
  for(let i=0;i<r.length;i++){
   const a=r[i],z=r[(i+1)%r.length],dx=z[0]-a[0],dz=z[1]-a[1],L=Math.hypot(dx,dz),ux=dx/L,uz=dz/L,nx=dz/L*sign,nz=-dx/L*sign;
   const P=(t,off=0)=>[a[0]+ux*t+nx*off,a[1]+uz*t+nz*off],panel=(f,t,y,h,c,off=0)=>m.panel(P(f,off),P(t,off),y,h,c,sign);
   const lower=i>=10&&i<19,top=lower?low:roof,publicMain=i===0||i===2,corner=i===1;
   if(!publicMain&&!corner){panel(0,L,0,top,lower?C.brick2:C.brick);continue;}
   // Photo-confirmed single-storey retail openings with tall upper
   // clerestory/transom panels: these are not a second occupied floor.
   // Profile lower grade reference remains source-derived; actual site
   // is unchanged, with masonry continuing to the conservative low datum.
   const plinth=i===2?1.75:2.30,windowY=plinth+.32,windowTop=5.12,transomY=5.67,transomTop=7.18;
   panel(0,L,0,plinth,C.base);panel(0,L,plinth,.32,C.brick);
   panel(0,L,windowTop,transomY-windowTop,C.brick2);
   panel(0,L,transomTop,roof-.68-transomTop,C.brick);
   panel(0,L,roof-.14,.14,C.stone);
   const count=corner?1:i===0?4:5,w=L/count;
   for(let j=0;j<count;j++){
    const start=j*w,end=start+w;
    for(const [y,h,ratio] of [[windowY,windowTop-windowY,corner?.72:.70],[transomY,transomTop-transomY,corner?.58:.56]]){
      const transom=y===transomY,margin=w*(1-ratio)*.5,lo=start+margin,hi=end-margin,trim=corner?.11:transom?.14:.09;
      panel(start,lo,y,h,C.brick);panel(hi,end,y,h,C.brick);
      panel(lo,lo+trim,y,h,C.stone);panel(hi-trim,hi,y,h,C.stone);
      panel(lo+trim,hi-trim,y,trim,C.stone);panel(lo+trim,hi-trim,y+h-trim,trim,C.stone);
      const left=lo+trim,right=hi-trim,bot=y+trim,ht=h-2*trim;
      if(right<=left||ht<=0)continue;
      const columns=near?(transom?2:3):1,step=(right-left)/columns,half=.035;
      for(let k=0;k<columns;k++){
       const a0=left+k*step,b0=a0+step;
       panel(a0+half,b0-half,bot,ht,transom?C.glass:C.glassDark);
       if(k===0)panel(a0,a0+half,bot,ht,C.mullion);
       panel(b0-half,k===columns-1?b0:b0+half,bot,ht,C.mullion);
      }
    }
    // Narrow brick relief pilasters and pale capitals, centered on the
    // wider brick pier rather than obscuring glazing. No backing at glass.
    const t=start+w*.065,p=P(t,.07),ang=-Math.atan2(dz,dx);
    if(!corner){m.box(p[0],transomY-.10,p[1],.24,transomTop-transomY+.15,.14,C.brick2,ang);m.box(p[0],transomTop+.05,p[1],.34,.13,.25,C.trim,ang);}
   }
   // The cornice projects from the original wall only as a single
   // continuous mitered stepped strip, not several intersecting boxes.
   if(near){const angle=-Math.atan2(dz,dx),q=Math.max(1,Math.floor(L/.66));for(let k=0;k<q;k++){const t=P((k+.5)*L/q,.065);m.box(t[0],roof-.91,t[1],.16,.19,.18,C.stone,angle);}}
  }
  const normals=[];
  for(let i=0;i<3;i++){const a=r[i],b=r[i+1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);normals.push([dz/L*sign,-dx/L*sign]);}
  const contour=off=>r.slice(0,4).map(([x,z],i)=>{
    if(i===0||i===3){const n=normals[i===0?0:2];return[x+n[0]*off,z+n[1]*off];}
    const a=normals[i-1],b=normals[i],d=1+a[0]*b[0]+a[1]*b[1];return[x+(a[0]+b[0])*off/d,z+(a[1]+b[1])*off/d];
  });
  const path=[[-.68,0],[-.68,.075],[-.41,.075],[-.41,.18],[-.14,.18],[-.14,0]];
  for(let j=0;j<path.length-1;j++){
    const [y0,o0]=path[j],[y1,o1]=path[j+1],a=contour(o0),b=contour(o1),c=j<2?C.stone:C.trim;
    for(let i=0;i<3;i++){
      if(Math.abs(y1-y0)>.001){m.panel(a[i],a[i+1],roof+y0,y1-y0,c,sign);continue;}
      const A=[a[i][0],roof+y0,a[i][1]],B=[a[i+1][0],roof+y0,a[i+1][1]],D=[b[i][0],roof+y0,b[i][1]],E=[b[i+1][0],roof+y0,b[i+1][1]];
      m.tri(sign>0?[A,B,E,A,E,D]:[A,E,B,A,D,E],c);
    }
  }
  // Close only the two terminal ends of the public cornice.
  for(const k of [0,3]){
    const a=contour(0)[k],b=contour(.075)[k],c=contour(.18)[k];
    m.panel(a,b,roof-.68,.27,C.stone,k===0?-sign:sign);
    m.panel(a,c,roof-.41,.27,C.trim,k===0?-sign:sign);
  }
  // Source-supported broad low rear strip, not detailed rear/roof assets.
  // 3m class-6 median cells establish ~300m on the northwestern strip
  // versus ~303m on the main roof. The shared partition seam follows
  // two existing source vertices, with no horizontal overlap.
  m.cap(main,roof,C.roof);m.cap(rear,low,C.roof);
  const seamSign=Math.sign(area(main));
  m.panel(r[10],r[19],low,roof-low,C.brick,seamSign);
  return m.finish();
 };
 const out=detail==='lod'?new THREE.LOD():new THREE.Group();if(detail==='lod'){out.addLevel(build(true),0);out.addLevel(build(false),430);}else out.add(build(detail!=='far'));
 out.position.set(cx,COMMERCIAL_ROW_DATUM-300,cz);out.name='Commercial Row historic public exterior';out.userData={landmark:true,visualOnly:true,model:'commercialRowPublicExterior',osmId:ID,authoredFoundation:true,footprint:b.ring};return out;
}
