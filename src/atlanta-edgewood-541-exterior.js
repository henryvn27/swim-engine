// 541 Edgewood historic public-facing brick shell. Original geometry from
// the restoration architect/contractor exterior photos, December 2024
// public street view, Fulton 2024 aerial and bounded USGS roof measurements.
// No branding, interiors, private rear details or copied image textures.
export const EDGEWOOD_541_DATUM=17.82;
export const EDGEWOOD_541_ROOF=26.44;
export const EDGEWOOD_541_TOP=27.79;
export const EDGEWOOD_541_HEIGHT=EDGEWOOD_541_TOP-EDGEWOOD_541_DATUM;
const brick=0x8c5549,baseBrick=0x80504a,brickRelief=0x75483e,lightBrick=0xa46d55,navy=0x263744,navyTrim=0x354754,glass=0x4b6068,dark=0x252a2b,stone=0x9e8e7a,roof=0xb1a99c;
const area=r=>r.reduce((a,p,i)=>a+p[0]*r[(i+1)%r.length][1]-p[1]*r[(i+1)%r.length][0],0);
export function edgewood541Exterior(m,f){
 const r=f.ring,sign=Math.sign(area(r)),deck=EDGEWOOD_541_ROOF-EDGEWOOD_541_DATUM,top=EDGEWOOD_541_HEIGHT;
 // Measured front floor remains independent of generic terrain. A modest
 // continuous masonry extension under the floor avoids a floating wall;
 // local public approach grade still requires its own mesh verification.
 m.prism(r,-.95,1.0,baseBrick);m.prism(r,0,deck-.08,brick);m.prism(r,deck-.08,.08,roof);
 const detail=(i,cb)=>{const a=r[i],b=r[(i+1)%r.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),n=[dz/l*sign,-dx/l*sign],theta=-Math.atan2(dz,dx);
  const at=(s,y,o)=>[a[0]+dx*s/l+n[0]*o,y,a[1]+dz*s/l+n[1]*o];
  const box=(s,y,w,h,d,c,o=0)=>{const p=at(s,y,o);m.box(p[0],p[1],p[2],w,h,d,c,theta);};
  const strip=(s,y,w,h,c,o=.018)=>{const A=at(s-w/2,y,o),B=at(s+w/2,y,o),C=at(s+w/2,y+h,o),D=at(s-w/2,y+h,o);m.faces([A,B,C,A,C,D],c);};
  const arch=(s,y,w,h,cap,c,o)=>{const seg=m.near?12:6,R=w/2,base=y+h-cap,vertices=[];const a=at(s-R,y,o),b=at(s+R,y,o),d=at(s-R,base,o),e=at(s+R,base,o);vertices.push(a,b,e,a,e,d);const center=at(s,base,o);for(let k=0;k<seg;k++){const u=Math.PI*k/seg,v=Math.PI*(k+1)/seg;vertices.push(center,at(s+R*Math.cos(u),base+cap*Math.sin(u),o),at(s+R*Math.cos(v),base+cap*Math.sin(v),o));}m.faces(vertices,c);};
  cb(l,box,strip,arch,at);
 };
 // Existing roof has a low side/rear parapet with taller street cornice.
 // Main weathered roof represented only as an aggregate material, no exact
 // rooftop equipment/access locations.
 for(let i=0;i<r.length;i++)detail(i,(l,box)=>{const h=i===0?top:deck+.42;box(l/2,deck,l-.006,h-deck-.085,.23,brick,-.10);box(l/2,h-.085,l+.018,.085,.26,dark,-.09);});
 detail(0,(l,box,strip,arch,at)=>{
  // Historic frame and relief rows. Central raised cornice is visible in
  // both published front images, not copied signage or letterwork.
  box(l/2,top-.22,l+.16,.14,.39,dark,.035);
  box(l/2,top-.40,l+.06,.13,.28,brickRelief,.03);
  for(const [y,w,h] of [[8.66,.94,.13],[8.37,.84,.10],[4.30,.83,.095]])box(l/2,y,l*w,h,.15,brickRelief,.055);
  const count=m.near?13:7;for(let k=1;k<count;k++){box(l*k/count,8.15,.14,.27,.19,brickRelief,.061);box(l*k/count,8.20,.21,.10,.21,lightBrick,.064);}
  for(const t of [.085,.915]){box(l*t,3.74,l*.048,5.36,.10,brickRelief,.034);box(l*t,8.35,l*.059,.19,.13,lightBrick,.058);}
  // Current entrance photographed as navy storefront: opaque entrance on
  // east/left in north-facing viewer and three display panes to its west.
  const w=l*.92;box(l/2,.025,w,3.43,.11,navy,.047);box(l/2,3.39,l*.96,.22,.24,navyTrim,.102);box(l/2,3.58,l*.96,.085,.30,dark,.12);
  const door=l*.85;box(door,.08,l*.132,2.26,.045,navy,.119);box(door,2.45,l*.132,.83,.035,glass,.118); // closed exterior panel only
  if(m.near)for(const y of [.40,1.78])box(door,y,l*.105,.07,.035,navyTrim,.147);
  for(const [t,ww] of [[.655,.167],[.477,.172],[.298,.163]]){
   box(l*t,.74,l*ww,2.49,.038,glass,.125);box(l*t,2.31,l*ww,.075,.053,navyTrim,.154);box(l*t,.72,l*ww+.018,.065,.065,navyTrim,.149);
  }
  box(l*.108,.05,l*.08,2.80,.045,dark,.124);
  if(m.near)for(const t of [.20,.388,.566,.751,.931])box(l*t,.045,.072,3.32,.08,navyTrim,.136);
  box(l/2,.018,w,.045,.11,stone,.08);
  // Large central segmental-arched upper opening; two narrower vertical
  // openings. True arch silhouette rather than rectangular painted sign.
  arch(l*.50,4.92,l*.32,2.12,.34,brickRelief,.033);
  arch(l*.50,5.02,l*.283,1.99,.28,navy,.050);
  arch(l*.50,5.10,l*.252,1.83,.26,glass,.064);
  for(const x of [-.085,.085])box(l*(.5+x),5.12,.065,1.57,.038,navy,.084);
  box(l*.50,4.86,l*.34,.11,.23,stone,.089);
  for(const t of [.20,.80]){arch(l*t,5.61,l*.092,1.55,.11,brickRelief,.036);arch(l*t,5.69,l*.071,1.39,.075,glass,.062);box(l*t,6.32,l*.071,.055,.035,navy,.085);box(l*t,5.54,l*.106,.09,.15,stone,.069);}
  // Sparse weathered brick mortar relief, with openings respected. The
  // palette is original and not a rasterized facade copy.
  if(m.near)for(let y=3.82;y<8.08;y+=.19){let ranges=[[.0,.09],[.91,1]];if(y<4.82||y>7.14)ranges=[[.0,1]];else ranges=[[.0,.142],[.258,.325],[.675,.742],[.858,1]];for(const [a,b] of ranges)strip(l*(a+b)/2,y,l*(b-a)-.02,.013,brickRelief,.014);}
 });
 // The actual east street-facing wall has rows of tall upper segmental
 // windows and smaller round-topped lower openings. The west/rear remain
 // plain measured volume; no private courtyard details are represented.
 detail(1,(l,box,strip,arch)=>{
  box(l/2,0,l-.02,2.9,.048,baseBrick,.02);
  for(const y of [3.08,7.99])box(l/2,y,l-.04,.085,.11,brickRelief,.026);
  const count=5;for(let k=0;k<count;k++){const s=l*(.12+.185*k);arch(s,4.94,.99,2.19,.28,brickRelief,.031);arch(s,5.03,.79,1.99,.20,dark,.052);arch(s,5.09,.64,1.87,.17,glass,.064);if(m.near)box(s,5.1,.048,1.68,.03,navy,.084);box(s,4.91,1.07,.095,.16,stone,.058);arch(s,2.77,.78,1.05,.37,brickRelief,.042);arch(s,2.84,.61,.89,.30,dark,.066);}
  if(m.near)for(let y=3.87;y<4.64;y+=.19)strip(l/2,y,l-.05,.012,brickRelief,.012);
 });
}
