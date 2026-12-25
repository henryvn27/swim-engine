import {ribbon} from './atlanta-world-geometry.js';
import {createVarsityLotInterface} from './atlanta-varsity-lot-interface.js';
// Original line geometry modeled using the 2024 Fulton County public aerial,
// not a copied texture. Pixel measurements are approximate reference anchors.
const local=([x,y])=>[741707+x/7-741952.0104808517,3737391.3601162923-(3739996-y/7)];
export function varsityGroundPaint(elev,siteHeight=null){
 const lines=[];
 // East side: two angled rows with a travel aisle between them.
 for(let y=565;y<=865;y+=29){lines.push([[528,y],[566,y-36]]);lines.push([[611,y-32],[650,y+5]]);}
 // North surface lot under the deck edge: a second angled row.
 for(let x=421;x<=615;x+=29)lines.push([[x,401],[x+32,436]]);
 // Drive-in canopy aisle cross markings visible in the aerial.
 for(let y=542;y<=832;y+=38)lines.push([[264,y],[297,y+1]]);
 const out=[];
 for(const line of lines){const a=local(line[0]),b=local(line[1]),n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.5)),points=[];
 for(let j=0;j<=n;j++)points.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);
 const v=ribbon(points,.11);for(let i=0;i<v.length;i+=3)v[i+1]=(siteHeight?.(v[i],v[i+2])??((elev(v[i],v[i+2])??0)-.2))+.03;out.push(...v);}
 return out;
}

// Connect the restaurant's actual North Avenue frontage to the shared road
// edge. Three driveway cuts are mapped ways 619100946, 619100944, 562662277.
// Widths and curb heights are modeled; aerial imagery confirms the apron.
const frontageWays=new Set(['38976991','311764292','119882106']);
const driveCuts=[{x:-223.3,w:5.5},{x:-203.1,w:5.5},{x:-163.1,w:5.0}];
// Include the three directly connected continuation strips that traverse
// the existing authored grade. No new route/access permissions are added.
const serviceWays=new Set(['619100946','619100944','562662277','619100945','562662280','562662281','619100947','562662279']);
// Audited shared source nodes only. Wider service fan integration awaits
// generic parking/lot partition validation outside this context.
export const VARSITY_AUDITED_SERVICE_JUNCTIONS=new Set(['5850811864','5850811865','5424016563','12434761159']);
export const isVarsityServiceWay=way=>serviceWays.has(String(way));
// Explicit driving-pilot start on the mapped one-way parking aisle
// 562662280, rather than the outgoing driveway's North Avenue trunk node.
// Original source endpoints (-160.18,-2532.6) → (-162.96,-2480.32),
// asphalt parking_aisle, oneWay=yes; source access is not a permit.
// Set back 10.68 m from the outgoing driveway on the same supported grade.
const varsityStartZ=-2491,varsityStartDx=-162.96-(-160.18),varsityStartDz=-2480.32-(-2532.6),varsityStartX=-160.18+varsityStartDx*(varsityStartZ-(-2532.6))/varsityStartDz;
const varsityStartSpawn=Object.freeze({x:varsityStartX,z:varsityStartZ,yaw:Math.atan2(-varsityStartDx,-varsityStartDz)});
export const VARSITY_PARKING_START=Object.freeze({x:varsityStartX,z:varsityStartZ,way:'562662280',spawn:varsityStartSpawn,label:'The Varsity · mapped parking aisle'});

const lotEdgeZ=x=>x>=-199.35&&x<=-170.35?-2478.9:-2480.55;
function frontageGrade(pieces,elev){
 const road=pieces.filter(p=>frontageWays.has(String(p.way))).map(p=>[p.vertices.slice(0,3),p.vertices.slice(6,9)]).filter(([a,b])=>b[0]>a[0]);
 const edgeAt=x=>{const segment=road.find(([a,b])=>x>=a[0]-.001&&x<=b[0]+.001);if(!segment)return null;const [a,b]=segment,t=Math.max(0,Math.min(1,(x-a[0])/(b[0]-a[0])));return {y:a[1]+(b[1]-a[1])*t,z:a[2]+(b[2]-a[2])*t};};
 const height=(x,z)=>{
  if(x<-234.2||x>-149.3||z<-2591||z>-2464)return null;
  const edge=edgeAt(x),outer=lotEdgeZ(x),lotY=(elev(x,outer)??0)-.2;
  if(z<outer)return (elev(x,z)??lotY)-.2;
  if(!edge)return null;
  const t=Math.max(0,Math.min(1,(edge.z-z)/(edge.z-outer)));
  return edge.y+(lotY-edge.y)*t;
 };
 return {edgeAt,height};
}
export const isVarsityParkingLot=id=>['w234941898','w234941901'].includes(String(id));
export function varsityParkingGrade(pieces,elev){
 const authored=frontageGrade(pieces,elev).height;
 const base=(x,z)=>authored(x,z)??((elev(x,z)??0)-.2);
 // Preserve the authored North Avenue curb apron, but anchor the rest of
 // the already mapped parking surface to the shared service ribbons.
 // This changes only lot height, not the existing roads or route graph.
 const grade=createVarsityLotInterface(pieces,base);
 grade.detailAt=(p,q,r)=>{
  if(Math.max(p[1],q[1],r[1])>-2486)return true;
  if(!grade.overlaps(p,q,r))return false;
  const points=[p,q,r],h=points.map(v=>grade(...v));
  if(Math.max(...points.map((v,i)=>Math.hypot(v[0]-points[(i+1)%3][0],v[1]-points[(i+1)%3][1])))>4)return true;
  for(let i=0;i<3;i++){const j=(i+1)%3,x=(points[i][0]+points[j][0])/2,z=(points[i][1]+points[j][1])/2;if(Math.abs(grade(x,z)-(h[i]+h[j])/2)>.025)return true;}
  const x=points.reduce((a,v)=>a+v[0],0)/3,z=points.reduce((a,v)=>a+v[1],0)/3;
  return Math.abs(grade(x,z)-h.reduce((a,v)=>a+v,0)/3)>.025;
 };
 return grade;
}
export function regradeVarsityServicePieces(pieces,elev){
 const {height}=frontageGrade(pieces,elev);
 for(const p of pieces){if(!isVarsityServiceWay(p.way)||(p.layer??0)!==0||p.tunnel||p.structure)continue;
  // The eastern continuation exits the authored modeled grade. Fade the
  // existing correction over its last 4 m rather than step at the edge.
  for(let i=0;i<p.vertices.length;i+=3){const x=p.vertices[i],z=p.vertices[i+2],y=height(x,z);
   if(y!=null){const w=String(p.way)==='562662279'?Math.max(0,Math.min(1,(-149.3-x)/4)):1;p.vertices[i+1]+=(y+.006-p.vertices[i+1])*w;}}
 }
}
const curbRamp=x=>{const d=Math.min(...driveCuts.map(p=>Math.abs(x-p.x)-p.w/2));return Math.max(0,Math.min(1,d/.8));};
export function varsityFrontageContains(x,z){return x>=-234&&x<=-149&&z>=-2480.65&&z<=-2471.9;}
export function varsityFrontage(pieces,elev){
 const sidewalk=[],driveway=[],curb=[],surface=[],grade=frontageGrade(pieces,elev);
 for(const p of pieces){
  if(!frontageWays.has(String(p.way)))continue;
  const a=p.vertices.slice(0,3),b=p.vertices.slice(6,9),dx=b[0]-a[0];
  if(dx<=0||b[0]<-234||a[0]>-149)continue;
  const f0=Math.max(0,(-234-a[0])/dx),f1=Math.min(1,(-149-a[0])/dx),n=Math.max(1,Math.ceil((f1-f0)*dx/.8));
  const point=f=>{const x=a[0]+f*dx,z=a[2]+f*(b[2]-a[2]),y=a[1]+f*(b[1]-a[1]),h=.12*curbRamp(x),tz=lotEdgeZ(x);
   return {road:[x,y,z],inner:[x,y+h,z-.035],outer:[x,(grade.height(x,tz)??((elev(x,tz)??y)-.2))+.002,tz]};};
  for(let i=0;i<n;i++){const u=point(f0+(f1-f0)*i/n),v=point(f0+(f1-f0)*(i+1)/n);if(u.inner[2]<=u.outer[2]||v.inner[2]<=v.outer[2])continue;
   const triangles=[...u.inner,...v.inner,...u.outer,...u.outer,...v.inner,...v.outer];
   (curbRamp((u.inner[0]+v.inner[0])/2)<.4?driveway:sidewalk).push(...triangles);surface.push(...triangles);
   const wall=[...u.road,...v.road,...u.inner,...u.inner,...v.road,...v.inner];curb.push(...wall);surface.push(...wall);
  }
 }
 return {sidewalk,driveway,curb,physical:{vertices:new Float32Array(surface),indices:Uint32Array.from({length:surface.length/3},(_,i)=>i)}};
}
