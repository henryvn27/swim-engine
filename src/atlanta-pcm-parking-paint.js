// Independently traced public surface lot stall rows from Fulton County
// Pictometry 2024 orthophoto, bbox 743775,3739865,744145,3740205 in EPSG:26916,
// exported 1110×1020 px (3 px/m). Paint is an estimated visual reconstruction
// of actual observed rows, not a parking-space API or controller input.
import {prepareGroundIndex,meshHeightNear} from './atlanta-physical-region.js';
const world=([x,y])=>[1822.9895191483+x/3,-2813.6398837077+y/3];
// Rows represent divider lines perpendicular to the parked vehicle axis.
// Two endpoints at the north/south ends account for the slight site rotation.
const rows=[
 {north:[[279,610],[299,610]],south:[[277,732],[297,732]],slots:15},
 {north:[[315,609],[333,609]],south:[[311,731],[329,731]],slots:15},
 {north:[[335,609],[353,609]],south:[[331,731],[349,731]],slots:15},
 {north:[[382,609],[401,609]],south:[[378,731],[397,731]],slots:15},
 {north:[[483,632],[502,632]],south:[[478,729],[497,729]],slots:12},
 {north:[[519,635],[538,635]],south:[[515,729],[534,729]],slots:12},
 {north:[[273,753],[291,753]],south:[[270,848],[288,848]],slots:12},
 {north:[[311,778],[329,778]],south:[[309,837],[327,837]],slots:7},
 {north:[[331,778],[349,778]],south:[[329,837],[347,837]],slots:7},
 {north:[[372,783],[390,783]],south:[[370,840],[388,840]],slots:7}
];
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
// Centers and dimensions from the same source-traced stall dividers. The
// rendering/physics population uses these only to place fictional parked
// objects, not to pass true slot geometry to a driver-assistance controller.
export function pcmParkingSlots(){
 const out=[];
 for(const [rowIndex,row] of rows.entries())for(let i=0;i<row.slots;i++){
  const divider=t=>[world(lerp(row.north[0],row.south[0],t)),world(lerp(row.north[1],row.south[1],t))];
  const [a,b]=divider(i/row.slots),[c,d]=divider((i+1)/row.slots),midA=lerp(a,c,.5),midB=lerp(b,d,.5),center=lerp(midA,midB,.5),dx=midB[0]-midA[0],dz=midB[1]-midA[1],length=Math.hypot(dx,dz),width=Math.min(Math.hypot(c[0]-a[0],c[1]-a[1]),Math.hypot(d[0]-b[0],d[1]-b[1]));
  out.push({id:'pcm-r'+rowIndex+'-s'+i,row:rowIndex,index:i,x:center[0],z:center[1],yaw:Math.atan2(-dx,-dz),length,width});
 }
 return out;
}
export function pcmParkingPaint(mesh,elev){
 if(!mesh?.vertices?.length)return {vertices:[],lines:0,skipped:0};
 const indexed=mesh.sampleIndex?mesh:prepareGroundIndex(mesh),vertices=[];let lines=0,skipped=0;
 function fit(p){const h=meshHeightNear([indexed],p[0],p[1],elev(...p),1.8);return h==null?null:[p[0],h+.032,p[1]];}
 for(const row of rows)for(let i=0;i<=row.slots;i++){
  const a=world(lerp(row.north[0],row.south[0],i/row.slots)),b=world(lerp(row.north[1],row.south[1],i/row.slots)),l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/l*.06,nz=(b[0]-a[0])/l*.06,n=Math.ceil(l/.5),segments=[];
  for(let j=0;j<n;j++){
   const p=lerp(a,b,j/n),q=lerp(a,b,(j+1)/n),corners=[[p[0]-nx,p[1]-nz],[p[0]+nx,p[1]+nz],[q[0]-nx,q[1]-nz],[q[0]+nx,q[1]+nz]].map(fit);if(corners.some(x=>!x)){segments.length=0;break;}
   segments.push(...corners[0],...corners[1],...corners[2],...corners[2],...corners[1],...corners[3]);
  }
  if(segments.length){vertices.push(...segments);lines++;}else skipped++;
 }
 return {vertices,lines,skipped};
}
