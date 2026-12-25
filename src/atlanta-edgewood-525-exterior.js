// Public 525 Edgewood adaptive-reuse exterior. Original geometry, based
// on actual 2023+ public facade photos, 2024 overhead and measured B2 roofs.
// No current business branding, private interior or copied image textures.
export const EDGEWOOD_525_DATUM=16.81;
export const EDGEWOOD_525_ROOF=22.29;
export const EDGEWOOD_525_PARAPET=22.97;
export const EDGEWOOD_525_REAR_ROOF=21.09;
export const EDGEWOOD_525_REAR_TOP=21.153;
export const EDGEWOOD_525_HEIGHT=EDGEWOOD_525_PARAPET-EDGEWOOD_525_DATUM;
export const EDGEWOOD_525_REAR_HEIGHT=EDGEWOOD_525_REAR_TOP-EDGEWOOD_525_DATUM;
const blue=0x205d95,blueTrim=0x285d87,neutral=0x767b7c,roof=0xcac5b7,coping=0x55565a,frame=0x303236,glass=0x4e626a,sill=0x747477;
const area=r=>r.reduce((q,a,i)=>q+a[0]*r[(i+1)%r.length][1]-a[1]*r[(i+1)%r.length][0],0);
export function edgewood525Exterior(m,f){
 const r=f.ring,deck=EDGEWOOD_525_ROOF-EDGEWOOD_525_DATUM,sign=Math.sign(area(r));
 m.prism(r,0,deck-.08,neutral);m.prism(r,deck-.08,.08,roof);
 const detail=(i,cb)=>{const a=r[i],b=r[(i+1)%r.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),n=[dz/l*sign,-dx/l*sign],theta=-Math.atan2(dz,dx);
  const box=(s,y,w,h,d,col,offset=0)=>m.box(a[0]+dx*s/l+n[0]*offset,y,a[1]+dz*s/l+n[1]*offset,w,h,d,col,theta);
  cb(l,box);
 };
 // Measured deck and modest parapet on attached neutral sides. The
 // actual photographed cobalt step-front climbs above the roof deck.
 for(let i=0;i<r.length-1;i++)detail(i,(l,box)=>box(l/2,deck,l,.13,.11,coping,-.05));
 detail(5,(l,box)=>{
  box(l*.5,0,l-.01,deck,.06,blue,.024);
  const zones=[[0,.325,22.66],[.325,.72,22.97],[.72,1,22.65]];
  for(const [a,b,h] of zones){const y=h-EDGEWOOD_525_DATUM;
   box(l*(a+b)/2,deck,l*(b-a)+.006,y-deck,.18,blue,-.024);
   box(l*(a+b)/2,y-.045,l*(b-a)+.008,.045,.20,coping,-.025);
  }
  const glazing=(s,w,y,h,cols,rows)=>{
   box(s,y,w,h,.08,frame,.050);
   box(s,y+.07,w-.18,h-.14,.04,glass,.10);
   for(let j=1;j<cols;j++)box(s-w*.5+j*w/cols,y+.07,.06,h-.14,.045,frame,.133);
   for(let j=1;j<rows;j++)box(s,y+j*h/rows-.026,w-.17,.052,.045,frame,.133);
  };
  // Two industrial glass/steel openings; the entrance is the westernmost
  // bay in the actual source photo. Optional details are bounded geometry.
  for(const [s,w] of [[.50,.28],[.165,.23]]){
   glazing(l*s,l*w,.12,3.95,m.near?7:4,4);
   box(l*s,2.72,l*w-.08,.26,.09,frame,.157);
   box(l*s,.045,l*w+.03,.055,.13,sill,.088);
  }
  const entry=l*.84,w=l*.282;
  // Actual wide transom plus central two-leaf glazed entrance and fixed
  // narrow side panels, distinct from the neighboring garage-like bays.
  glazing(entry,w,3.06,.81,m.near?4:2,1);
  box(entry,.02,w,2.82,.08,frame,.05);
  for(const [u,v] of [[-.365,.23],[-.12,.23],[.12,.23],[.365,.23]]){
   box(entry+w*u,.10,w*v-.04,2.62,.045,glass,.10);
   if(m.near)box(entry+w*u,1.32,w*v-.045,.047,.05,frame,.136);
  }
  box(entry,2.83,w+.06,.25,.72,frame,.385);
  box(entry,3.07,w+.06,.07,.76,coping,.40);
  box(entry,.015,w,.04,.10,sill,.075);
  // Original wall joint detail only, not reproduced lettering or signage.
  if(m.near)for(const u of [.322,.662,.722])box(l*u,.20,.012,deck-.22,.012,blueTrim,.062);
 });
}
export function edgewood525Rear(m,f){
 const roofHeight=EDGEWOOD_525_REAR_ROOF-EDGEWOOD_525_DATUM,top=EDGEWOOD_525_REAR_TOP-EDGEWOOD_525_DATUM;
 m.prism(f.ring,0,roofHeight-.075,neutral);
 m.prism(f.ring,roofHeight-.075,.075,roof);
 const r=f.ring,sign=Math.sign(area(r));
 for(let i=0;i<r.length;i++){if(!m.near&&i%2)continue;const a=r[i],b=r[(i+1)%r.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),n=[dz/l*sign,-dx/l*sign];
  m.box((a[0]+b[0])/2-n[0]*.035,roofHeight,(a[1]+b[1])/2-n[1]*.035,l,top-roofHeight,.085,coping,-Math.atan2(dz,dx));
 }
}
