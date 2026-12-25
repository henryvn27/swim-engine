// Public exterior interpretation of the existing one-story 501 Edgewood
// café: measured 2024 L-shaped roof and 2018–19 public class-6 roof returns.
// Three actual exterior references establish a charcoal masonry facade,
// two asymmetrical storefront glazing banks and industrial Daniel-side
// sash. No interior, reproduced branding or proposed roof expansion.
import {CAFE_FRONTAGE_DATUM} from './atlanta-edgewood-cafe-frontage.js';
export const EDGEWOOD_CAFE_PUBLIC_DATUM=CAFE_FRONTAGE_DATUM;
export const EDGEWOOD_CAFE_ROOF_MEDIAN=18.42;
export const EDGEWOOD_CAFE_ROOF_TOP=18.69;
export const EDGEWOOD_CAFE_HEIGHT=EDGEWOOD_CAFE_ROOF_TOP-EDGEWOOD_CAFE_PUBLIC_DATUM;
const body=0x3e4349,course=0x34393f,glass=0x465d64,frame=0x22282c,sill=0x676b6d,roof=0xb9b4a6,coping=0x77746a;
const area=r=>r.reduce((q,a,i)=>q+a[0]*r[(i+1)%r.length][1]-a[1]*r[(i+1)%r.length][0],0);

// Keeping the existing footprint verbatim avoids replacing its attached
// rear return with a protruding rectangular box. The rear volume is a
// subdued silhouette only; no private facade detail is inferred.
export function edgewoodCafeExterior(m,f){
 const r=f.ring,top=EDGEWOOD_CAFE_HEIGHT,deck=EDGEWOOD_CAFE_ROOF_MEDIAN-EDGEWOOD_CAFE_PUBLIC_DATUM;
 m.prism(r,0,deck-.08,body);m.prism(r,deck-.08,.08,roof);
 const sign=Math.sign(area(r));
 const detail=(i,cb)=>{const a=r[i],b=r[(i+1)%r.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),n=[dz/l*sign,-dx/l*sign],theta=-Math.atan2(dz,dx);
  const box=(s,y,w,h,d,col,offset=0)=>m.box(a[0]+dx*s/l+n[0]*offset,y,a[1]+dz*s/l+n[1]*offset,w,h,d,col,theta);
  const strip=(s,y,w,h,col,off=.016)=>{const at=(t,Y)=>[a[0]+dx*t/l+n[0]*off,Y,a[1]+dz*t/l+n[1]*off],A=at(s-w/2,y),B=at(s+w/2,y),C=at(s+w/2,y+h),D=at(s-w/2,y+h);m.faces([A,B,C,A,C,D],col);};
  cb(l,box,strip);
 };
 // A bounded narrow coping lip matches the photographed flat roofline.
 for(let i=0;i<r.length;i++)detail(i,(l,box)=>box(l/2,deck,l-.015,top-deck,.085,coping,-.040));
 const panel=(box,x,y,w,h,cols,rows,base=glass)=>{
  box(x,y,w,h,.032,frame,.026);
  box(x,y+.065,w-.13,h-.13,.018,base,.048);
  for(let j=1;j<cols;j++)box(x-w*.5+j*w/cols,y+.06,.049,h-.12,.023,frame,.061);
  for(let j=1;j<rows;j++)box(x,y+j*h/rows-.023,w-.12,.046,.023,frame,.061);
 };
 // Front along the actual first ring edge, not an oriented bounding-box
 // face. The broad bay sits next to Daniel Street, narrower bay opposite.
 detail(0,(l,box,strip)=>{
  const front=[{s:l*.245,w:l*.44,y:.55,h:2.1,c:3,r:3},{s:l*.835,w:l*.23,y:.60,h:1.85,c:2,r:2}];
  for(const q of front){panel(box,q.s,q.y,q.w,q.h,q.c,q.r);box(q.s,q.y-.065,q.w+.04,.07,.05,sill,.034);}
  // Closed generic public facade panel as photographed, with no usable
  // doorway, interaction, mechanism or interior represented.
  panel(box,l*.58,.05,l*.113,2.54,1,2,0x3c5158);
  if(m.near){
   for(let y=.20;y<deck-.12;y+=.19){
    const cuts=front.filter(q=>y>=q.y-.09&&y<=q.y+q.h+.08).map(q=>[q.s-q.w/2-.06,q.s+q.w/2+.06]);if(y<2.68)cuts.push([l*.58-l*.064,l*.58+l*.064]);
    let last=.045;for(const [a,b] of cuts.sort((u,v)=>u[0]-v[0])){if(a-last>.06)strip((a+last)/2,y,a-last,.012,course);last=Math.max(last,b);}if(l-.045-last>.06)strip((last+l-.045)/2,y,l-.045-last,.012,course);
   }
  }
 });
 // The observed public Daniel-facing side wall, three industrial sash
 // groups; rear mass remains solid neutral masonry. Near and far retain
 // the same recognizable proportions.
 detail(5,(l,box,strip)=>{
  const sillY=1.44,windows=[.48,.67,.84].map(t=>({s:l*t,w:1.22}));
  for(const q of windows){panel(box,q.s,sillY,q.w,1.23,m.near?5:2,3);box(q.s,sillY-.10,q.w+.10,.10,.07,sill,.04);}
  if(m.near){for(let y=.22;y<deck-.12;y+=.19){
   const cuts=y>=sillY-.1&&y<=sillY+1.26?windows.map(q=>[q.s-q.w/2-.07,q.s+q.w/2+.07]):[];
   let last=.045;for(const [a,b] of cuts){if(a-last>.07)strip((a+last)/2,y,a-last,.012,course);last=b;}if(l-.045-last>.07)strip((last+l-.045)/2,y,l-.045-last,.012,course);
  }}
 });
}
