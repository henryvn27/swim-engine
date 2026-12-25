// Original public exterior of the east-end 537 Edgewood adaptive-reuse
// commercial shell, not a current tenant/branding claim. The exact OSM
// outline, source roof height and photo-observed proportions stay separate
// from the public forecourt grade, which has its own physical geometry.
export const EDGEWOOD_537_ID='881635249';
export const EDGEWOOD_537_PUBLIC_FRONTAGE_DATUM=17.84;
export const EDGEWOOD_537_ROOF_MEMBRANE=4.81;
export const EDGEWOOD_537_MASONRY_TOP=5.50;
export const EDGEWOOD_537_RAIL_TOP=6.34; // exterior photograph estimate, post-2018 renovation.
export const EDGEWOOD_537_PROFILE=Object.freeze({name:'537 Edgewood · public commercial exterior',height:EDGEWOOD_537_RAIL_TOP,model:'edgewood537IndustrialRetail',publicFrontage:'north',heightSource:'2018–19 USGS B2 roof core median322.65m, parapet max323.34m above measured upper frontage proxy317.84m; visible upper rail estimated from actual July 2021 public street views and 2024 county overhead'});
export const EDGEWOOD_537_PALETTE=Object.freeze({brick:0x9f614b,brickShade:0x8a5140,mortar:0xb38b77,roof:0xd6d3c5,cap:0x92786a,frame:0x303638,glass:0x425864,glassLight:0x506773,transom:0x3d474c,rail:0x323738});
export function edgewood537IndustrialRetail(m,f){
 const r=f.ring,c=EDGEWOOD_537_PALETTE,roof=EDGEWOOD_537_ROOF_MEMBRANE,top=EDGEWOOD_537_MASONRY_TOP;
 m.prism(r,0,roof-.14,c.brick);m.prism(r,roof-.14,.14,c.roof);
 const pairs=r.map((a,i)=>{const b=r[(i+1)%r.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);return {a,b,len,u:[dx/len,dz/len],n:[dz/len,-dx/len],rotation:-Math.atan2(dz,dx),midZ:(a[1]+b[1])/2};});
 const front=pairs.reduce((a,b)=>a.midZ<b.midZ?a:b);
 // Preserved single-storey flat roof envelope. Only the photographed
 // frontage has the full tall red brick parapet and visible steel rail.
 // No speculative openings, rooftop equipment, or roof access details.
 for(const e of pairs){
  const h=e===front?top-roof:.36;
  const x=(e.a[0]+e.b[0])/2-e.n[0]*.12,z=(e.a[1]+e.b[1])/2-e.n[1]*.12;
  m.box(x,roof,z,e.len,h-.10,.24,c.brick,e.rotation);
  m.box(x,roof+h-.10,z,e.len,.10,.27,c.cap,e.rotation);
 }
 const {a,len,u,n,rotation}=front;
 const at=(s,offset)=>[a[0]+u[0]*s+n[0]*offset,a[1]+u[1]*s+n[1]*offset];
 const face=(s,y,w,h,depth,col,offset=.045)=>{const [x,z]=at(s,offset);m.box(x,y,z,w,h,depth,col,rotation);};
 const bayWidth=len*.212,gap=len*.045,centres=[len*.5-bayWidth-gap,len*.5,len*.5+bayWidth+gap];
 // Three broad industrial steel framed glazing bays, with deep oversized
 // black surrounds, lower pane grid and dark two-row transom above. The
 // centre glazed pair is a static facade representation only.
 for(let j=0;j<centres.length;j++){
  const s=centres[j],w=bayWidth,inner=w-.37,lowerTop=3.04,openingTop=4.63;
  face(s,.07,w,openingTop-.07,.17,c.frame,.075);
  face(s,.18,inner,lowerTop-.20,.035,c.glass,.181);
  face(s,lowerTop+.12,inner,openingTop-lowerTop-.31,.035,c.transom,.181);
  face(s,lowerTop+.01,inner,.13,.075,c.frame,.208);
  face(s,openingTop-.18,w,.18,.095,c.frame,.20);
  face(s,.07,w,.15,.08,c.frame,.19);
  const divisions=m.near?6:4;
  for(let i=1;i<divisions;i++)face(s-inner/2+inner*i/divisions,.20,.063,lowerTop-.23,.047,c.frame,.210);
  for(let k=1;k<(m.near?5:3);k++)face(s,.20+(lowerTop-.23)*k/(m.near?5:3),inner,.072,.047,c.frame,.214);
  for(let i=1;i<3;i++)face(s-inner/2+inner*i/3,lowerTop+.12,.070,openingTop-lowerTop-.31,.047,c.frame,.210);
  face(s,lowerTop+.73,inner,.070,.047,c.frame,.212);
  if(j===1){
   // Original opaque/tinted double-door-like fenestration, no interior.
   face(s,.18,1.88,2.38,.045,c.frame,.235);
   for(const q of [-.43,.43])face(s+q,.42,.72,2.00,.025,c.glassLight,.271);
   face(s,1.25,1.72,.055,.037,c.frame,.291);
  }
 }
 // Brick mortar course rhythm on photographed solid wall segments only.
 // A sparse original raised joint relief is enough at actual road scale;
 // no rasterized photo, trademark lettering or copied wall artwork.
 if(m.near){
  const spans=[[.08,centres[0]-bayWidth/2-.04],[centres[0]+bayWidth/2+.04,centres[1]-bayWidth/2-.04],[centres[1]+bayWidth/2+.04,centres[2]-bayWidth/2-.04],[centres[2]+bayWidth/2+.04,len-.08]];
  for(let k=1;k<=Math.floor((top-.15)/.107);k++){
   const y=k*.107,segments=y>4.66?[[.08,len-.08]]:spans;
   for(const [l,h] of segments)if(h-l>.05)face((l+h)/2,y,h-l,.010,.018,c.mortar,.014);
  }
  // A few shorter vertical offsets imply bond courses at the prominent
  // piers, while keeping a predictable modest polygon budget.
  for(const [l,h] of spans)for(let k=3;k<45;k+=4)for(let x=l+.15+(k%2)*.12;x<h-.1;x+=.36)face(x,k*.107,.011,.09,.018,c.mortar,.016);
 }
 // Historic adapted exterior silhouette: three narrow horizontal steel
 // bars across the photographed upper edge. No rooftop layout inferred.
 const railDepth=-.14,railHeight=EDGEWOOD_537_RAIL_TOP-top;
 for(const y of [top+.12,top+.46,top+railHeight-.056])face(len/2,y,len-.24,.056,.056,c.rail,railDepth);
 const posts=Math.max(4,Math.round(len/(m.near?1.65:3.2)));
 for(let i=0;i<=posts;i++)face(.12+(len-.24)*i/posts,top,.064,railHeight,.064,c.rail,railDepth);
}
