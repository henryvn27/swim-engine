// Source-bounded public commercial exterior, render-only; no adjoining
// parking, interiors, operational roof components or entrance details.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const ID='234888045';
const RING=[[-33.45,-3247.45],[-33.62,-3264.96],[-80.9,-3264.47],[-86.58,-3264.41],[-89.39,-3264.39],[-89.3,-3254.8],[-89.18,-3246.89],[-81.05,-3246.96],[-76.58,-3247.01],[-33.45,-3247.45]];
export const RENAISSANCE_PUBLIC_DATUM=291.48;
export const RENAISSANCE_PUBLIC_ROOF=354.66;
export const RENAISSANCE_PUBLIC_UPPER=359.70;
const C={warm:0xa48c6f,light:0xb5a28a,base:0x865b49,glass:0x4d676e,dark:0x354750,mullion:0x969d98,spandrel:0x5e6d6d,roof:0x96958a};
const same=(r,s)=>r.length===s.length&&r.every((p,i)=>Math.hypot(p[0]-s[i][0],p[1]-s[i][1])<.025);
export const isRenaissancePublicExterior=b=>String(b?.id)===ID&&!b.holes?.length&&same(b.ring,RING);
class Batch{
 constructor(near){this.near=near;this.parts=new Map();}
 add(g,c){if(g.index){const old=g;g=g.toNonIndexed();old.dispose();}for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal')g.deleteAttribute(k);if(!g.attributes.normal)g.computeVertexNormals();if(!this.parts.has(c))this.parts.set(c,[]);this.parts.get(c).push(g);}
 panel(a,b,y,h,c,sign){if(h<=0)return;const p=[a[0],y,a[1]],q=[b[0],y,b[1]],Q=[b[0],y+h,b[1]],P=[a[0],y+h,a[1]],g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute((sign>0?[p,Q,q,p,P,Q]:[p,q,Q,p,Q,P]).flat(),3));g.computeVertexNormals();this.add(g,c);}
 cap(r,y,c){const g=new THREE.ShapeGeometry(new THREE.Shape(r.map(([x,z])=>new THREE.Vector2(x,-z))));g.rotateX(-Math.PI/2);g.translate(0,y,0);this.add(g,c);}
 finish(){const out=new THREE.Group();for(const [c,parts] of this.parts){const g=mergeGeometries(parts);if(g)out.add(new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:c,side:THREE.DoubleSide})));parts.forEach(p=>p.dispose());}return out;}
}
const area=r=>r.reduce((s,p,i)=>s+p[0]*r[(i+1)%r.length][1]-p[1]*r[(i+1)%r.length][0],0)/2;
export function createRenaissancePublicExterior(b,{detail='lod'}={}){
 if(!isRenaissancePublicExterior(b))return null;
 const points=b.ring.slice(0,-1),cx=points.reduce((s,p)=>s+p[0],0)/points.length,cz=points.reduce((s,p)=>s+p[1],0)/points.length,r=points.map(([x,z])=>[x-cx,z-cz]),sign=Math.sign(area(r)),roof=RENAISSANCE_PUBLIC_ROOF-RENAISSANCE_PUBLIC_DATUM,upper=RENAISSANCE_PUBLIC_UPPER-RENAISSANCE_PUBLIC_DATUM;
 const build=near=>{
  const m=new Batch(near);
  for(let i=0;i<r.length;i++){
   const a=r[i],b=r[(i+1)%r.length],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),u=[dx/L,dz/L],n=[dz/L*sign,-dx/L*sign];
   const P=(t,off=0)=>[a[0]+u[0]*t+n[0]*off,a[1]+u[1]*t+n[1]*off],panel=(f,t,y,h,c,off=0)=>m.panel(P(f,off),P(t,off),y,h,c,sign);
   // Broad warm masonry base and tan upper envelope directly visible in
   // the two actual public street photos. Keep mutable ground neutral.
   panel(0,L,0,8.95,C.base);panel(0,L,8.95,.25,C.light);
   const masonry=i%2?C.warm:C.light;
   if(L<3){panel(0,L,9.2,roof-9.2,masonry);continue;}
   const long=L>35,short=L<22;
   const glassA=long?L*.34:short?L*.24:L*.28,glassB=long?L*.66:short?L*.76:L*.72;
   // Stable broad darker glazing, distinct from masonry sash bays. The
   // general field/spacing is approximate; no room identities or interiors.
   // Partition the wall and curtain field into disjoint, coplanar
   // surfaces. No backing pane or offset spandrel/mullion plane casts
   // near-coplanar stripe artifacts across the bottom of the glazing.
   panel(0,glassA,9.2,roof-9.2,masonry);panel(glassB,L,9.2,roof-9.2,masonry);
   panel(glassA,glassB,9.2,.05,masonry);panel(glassA,glassB,roof-.25,.25,masonry);
   const step=(roof-.25-9.25)/17;
   const cols=Math.max(1,Math.round((glassB-glassA)/(near?2.25:5.5))),g=(glassB-glassA)/cols,half=near?.04:.025;
   for(let f=0;f<17;f++){
    const y=9.25+step*f;
    panel(glassA,glassB,y,step*.30,C.dark);
    if(!near){panel(glassA,glassB,y+step*.30,step*.70,C.glass);continue;}
    for(let k=0;k<cols;k++){
     const t=glassA+k*g,next=t+g;
     panel(t+half,next-half,y+step*.30,step*.70,C.glass);
     if(k===0)panel(t,t+half,y+step*.30,step*.70,C.mullion);
     panel(next-half,k===cols-1?next:next+half,y+step*.30,step*.70,C.mullion);
    }
   }
   for(const [lo,hi] of [[.45,glassA-.6],[glassB+.6,L-.45]]){
    const N=Math.max(0,Math.round((hi-lo)/(near?3.2:6.4)));if(hi<=lo||N===0)continue;for(let j=0;j<N;j++){
     const w=(hi-lo)/N,t=lo+(j+.5)*w,half=Math.min(.72,w*.36);
     for(let k=0;k<17;k++){const y=9.25+step*k+.62;panel(t-half-.09,t+half+.09,y-.06,1.85,C.light,.05);panel(t-half,t+half,y,1.73,C.glass,.105);}
    }
   }
   // Upper masonry rhythm is photo-backed; lower broad glazed bands
   // reproduce architecture only, not door or storefront placement.
   if(L>8){const count=Math.max(1,Math.round(L/(near?4:8))),w=L/count;
    for(let j=0;j<count;j++){const t=(j+.5)*w;panel(t-w*.29,t+w*.29,4.3,3.45,C.dark,.06);if(near)panel(t-.04,t+.04,4.3,3.45,C.mullion,.10);}
   }
  }
  m.cap(r,roof,C.roof);
  // Source reflects a broad upper mass on the east side. A simple inset
  // architectural screen reproduces the silhouette only, not equipment.
  const capWorld=[[-59,-3263.3],[-35.1,-3263.7],[-35,-3249],[-59,-3248.7]],cap=capWorld.map(([x,z])=>[x-cx,z-cz]),s=Math.sign(area(cap));
  for(let i=0;i<cap.length;i++)m.panel(cap[i],cap[(i+1)%cap.length],roof,upper-roof,C.warm,s);
  m.cap(cap,upper,C.roof);
  return m.finish();
 };
 const out=detail==='lod'?new THREE.LOD():new THREE.Group();
 if(detail==='lod'){out.addLevel(build(true),0);out.addLevel(build(false),430);}else out.add(build(detail!=='far'));
 out.position.set(cx,RENAISSANCE_PUBLIC_DATUM-300,cz);out.name='Renaissance Midtown public exterior';out.userData={landmark:true,visualOnly:true,model:'renaissancePublicExterior',osmId:ID,authoredFoundation:true,footprint:b.ring};return out;
}
