// Original, exterior-only architectural interpretations. No interiors,
// circulation, entry details, or operating layout are reconstructed.
import * as THREE from 'three';
const area=r=>r.reduce((sum,p,i)=>{const q=r[(i+1)%r.length];return sum+p[0]*q[1]-p[1]*q[0]},0);
function edges(r,f){const sign=Math.sign(area(r));for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len>.2)f(a,b,len,[dz/len*sign,-dx/len*sign]);}}
function clipX(r,positive){const out=[];let a=r.at(-1);for(const b of r){const ina=positive?a[0]>=0:a[0]<=0,inb=positive?b[0]>=0:b[0]<=0;if(ina!==inb){const t=-a[0]/(b[0]-a[0]);out.push([0,a[1]+(b[1]-a[1])*t]);}if(inb)out.push(b);a=b;}return out;}
function slopeTop(m,r,height,color){const points=r.map(([x,z])=>new THREE.Vector2(x,z));const triangles=THREE.ShapeUtils.triangulateShape(points,[]);m.faces(triangles.flatMap(t=>[t[0],t[2],t[1]].map(i=>[r[i][0],height(r[i][0],r[i][1]),r[i][1]])),color);}
const palette={deck:0xa5a39c,concrete:0x6e7679,pier:0x80878a,shadow:0x363d40,metal:0x515b5e,cap:0x999b96};
// 715: 2024 county orthophoto + public street image establish the large
// unroofed deck above a grey concrete grid. The coarse roof gradients
// are measured public exterior heights; dark panels are solid recesses.
export function peachtree715Parking(m,f){
 const r=f.ring,roof=(x,z)=>x<0?11.95-z*.029:12.95+z*.038;
 const west=clipX(r,false),east=clipX(r,true),westY=(x,z)=>11.95-z*.029,eastY=(x,z)=>12.95+z*.038;
 const roofHalf=(ring,h)=>{slopeTop(m,ring,h,palette.deck);edges(ring,(a,b)=>{const A=[a[0],h(...a),a[1]],B=[b[0],h(...b),b[1]],C=[a[0],10.35,a[1]],D=[b[0],10.35,b[1]];m.faces([A,C,B,B,C,D],palette.shadow);});};
 // The dark core remains closed, only visual relief is authored above it.
 m.prism(r.map(([x,z])=>[x*.985,z*.991]),0,10.35,palette.shadow);roofHalf(west,westY);roofHalf(east,eastY);
 edges(r,(a,b,len,n)=>{
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,angle=-Math.atan2(dz,dx),point=(t,y,off)=>[a[0]+dx*t+n[0]*off,y,a[1]+dz*t+n[1]*off];
  const box=(t,y,w,h,deep,off,col)=>{const p=point(t,y,off);m.box(p[0],p[1],p[2],w,h,deep,col,angle);};
  // Observed broad slab edge and repeated square piers, never open portals.
  const count=Math.max(1,Math.round(len/(m.near?4.25:8.5))),pitch=len/count;
  for(const y of [0,2.75,5.65,8.55])box(len/2,y,len,.76,.42,.04,palette.concrete);
  for(let i=0;i<=count;i++){
   const t=i*pitch,p=point(t,0,0),top=roof(p[0],p[2]);
   const w=(i===0||i===count)?.62:.56;box(t,0,w,top+.44,.45,.045,palette.pier);
  }
  // Continuous roof edge parapets follow the two measured broad slopes.
  const segments=a[0]*b[0]<0?[0,(-a[0]/(b[0]-a[0]))*len,len]:[0,len];
  for(let i=1;i<segments.length;i++){
   const l=segments[i-1],u=segments[i],mid=point((l+u)/2,0,0),h=mid[0]<0?westY:eastY;
   const A=point(l,0,.08),B=point(u,0,.08),topA=h(A[0],A[2]),topB=h(B[0],B[2]);
   const baseA=[A[0],topA-.82,A[2]],baseB=[B[0],topB-.82,B[2]],capA=[A[0],topA+.62,A[2]],capB=[B[0],topB+.62,B[2]];
   m.faces([baseA,baseB,capB,baseA,capB,capA],palette.concrete);
  }
  if(m.near&&len>=5){
   for(let i=0;i<count;i++){const t=(i+.5)*pitch;for(const y of [1.13,4.00,6.9,9.72]){
    const p=point(t,0,0);if(y<roof(p[0],p[2])-.7)box(t,y,Math.max(.1,pitch-.72),.56,.075,.14,palette.metal);
   }}
  }
 });
 // Two small broad roof silhouette masses, inferred from aerial and high
 // classified returns. They are solid, deliberately unlabelled volumes.
 m.box(-15.55,westY(-15.55,-25.3),-25.3,5.3,3.45,3.0,palette.concrete);
 m.box(10.6,eastY(10.6,24.4),24.4,6.6,5.50,7.0,palette.concrete);
 m.box(10.6,19.25,24.4,6.7,.13,7.1,palette.cap);
}
// Circa 730: the narrow L-shaped exterior deck lies below the tower and
// is partly embedded in sloping terrain. The measured broad roof is flat.
// Close-up facade evidence is limited, so use restrained solid concrete.
export function circa730Parking(m,f){
 const r=f.ring,roof=7.82,wall=0x858882,shadow=0x626660,deck=0xa5a39a;
 m.prism(r,0,roof,wall);m.prism(r,roof-.12,.12,deck);
 edges(r,(a,b,len,n)=>{
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,angle=-Math.atan2(dz,dx),box=(t,y,w,h,deep,off,col)=>m.box(a[0]+dx*t+n[0]*off,y,a[1]+dz*t+n[1]*off,w,h,deep,col,angle);
  // Quiet wall relief keeps the low exterior distinct from the office
  // tower above it; roof cap remains continuous even on narrow returns.
  for(const y of [2.35,5.03])box(len/2,y,len,.36,.16,.04,shadow);
  box(len/2,roof-.16,len,.78,.35,-.06,0xd1d0cb);
  if(m.near&&len>6){const bays=Math.max(1,Math.round(len/5.2));for(let i=1;i<bays;i++)box(i*len/bays,.15,.20,roof-.32,.15,.06,0x91958c);}
 });
}
