// Actual standalone North Avenue footbridge: OSM 30455708, 241039476,
// 241193241 (bridge=yes/layer=1). Fulton County 2024 aerial confirms a
// narrow elevated deck and shadow, NOT a ground-level painted crossing.
// Width/thickness/rail/clearance and northern approach heights are modeled
// estimates pending survey. No source imagery is shipped.
import {offsetPolyline} from './atlanta-world-geometry.js';
export const NORTH_PEDESTRIAN_BRIDGE_WAYS=new Set(['30455708','241039476','241193241']);
const quad=(a,b,c,d)=>[...a,...b,...c,...c,...b,...d],lower=(a,d)=>[a[0],a[1]-d,a[2]],upper=(a,d)=>lower(a,-d),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const WIDTH=2.2,DEPTH=.34,CLEARANCE=5.18;
function beam(a,b,width,depth){const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz);if(len<.001)return [];const nx=-dz/len*width/2,nz=dx/len*width/2,l0=[a[0]+nx,a[1]+depth/2,a[2]+nz],r0=[a[0]-nx,a[1]+depth/2,a[2]-nz],l1=[b[0]+nx,b[1]+depth/2,b[2]+nz],r1=[b[0]-nx,b[1]+depth/2,b[2]-nz];const L0=lower(l0,depth),R0=lower(r0,depth),L1=lower(l1,depth),R1=lower(r1,depth);return [...quad(l0,r0,l1,r1),...quad(L0,L1,R0,R1),...quad(l0,L0,l1,L1),...quad(r0,r1,R0,R1),...quad(l0,r0,L0,R0),...quad(l1,L1,r1,R1)];}
function pier(x,z,base,top,w=.23){const a=[x-w,top,z-w],b=[x+w,top,z-w],c=[x-w,top,z+w],d=[x+w,top,z+w],l=p=>[p[0],base,p[2]];return [...quad(a,b,c,d),...quad(a,l(a),b,l(b)),...quad(c,d,l(c),l(d)),...quad(a,c,l(a),l(c)),...quad(b,l(b),d,l(d))];}
export function standaloneNorthPedestrianBridge(paths,pieces,elevation){
 const byId=new Map(paths.filter(p=>NORTH_PEDESTRIAN_BRIDGE_WAYS.has(String(p.osmWay??p.id))&&p.tags.bridge==='yes'&&Number(p.tags.layer)===1).map(p=>[String(p.osmWay??p.id),p]));
 const main=byId.get('30455708'),turn=byId.get('241039476'),ramp=byId.get('241193241');if(!main||!turn||!ramp)return null;
 if(main.nodes.at(-1)!==turn.nodes.at(-1)||turn.nodes[0]!==ramp.nodes.at(-1))return null;
 const road=pieces.filter(p=>p.way==='303454543'&&Math.abs(p.centre[0]+610.5)<p.length/2+4);if(!road.length)return null;
 const maxRoad=Math.max(...road.flatMap(p=>p.vertices.filter((_,i)=>i%3===1))),deck=maxRoad+CLEARANCE+DEPTH;
 // The far north approach joins the measured 2018 classified-ground
 // reference at ~−5.68m. Keep deck level over the highway; the connected
 // mapped approach tapers along its own length, never into road lanes.
 const points=[...main.points,...turn.points.slice().reverse().slice(1),...ramp.points.slice().reverse().slice(1)],baseEnd=-5.68+.04;
 let station=0;const stations=points.map((p,i)=>i?(station+=dist(p,points[i-1])):0),crossEnd=stations[main.points.length-1],rampLength=stations.at(-1)-crossEnd;
 const heights=stations.map(s=>s<=crossEnd?deck:deck+(baseEnd-deck)*(s-crossEnd)/rampLength);
 const l=offsetPolyline(points,-WIDTH/2).map((p,i)=>[p[0],heights[i],p[1]]),r=offsetPolyline(points,WIDTH/2).map((p,i)=>[p[0],heights[i],p[1]]),ground=[],slab=[],rails=[],supports=[];
 for(let i=1;i<points.length;i++){
  const a=l[i-1],b=r[i-1],c=l[i],d=r[i];ground.push(...quad(a,b,c,d));slab.push(...quad(lower(a,DEPTH),lower(c,DEPTH),lower(b,DEPTH),lower(d,DEPTH)),...quad(a,lower(a,DEPTH),c,lower(c,DEPTH)),...quad(b,d,lower(b,DEPTH),lower(d,DEPTH)));
  for(const [p,q] of [[a,c],[b,d]]){rails.push(...beam(upper(p,.96),upper(q,.96),.08,.09),...beam(upper(p,.45),upper(q,.45),.045,.05));const n=Math.ceil(Math.hypot(q[0]-p[0],q[2]-p[2])/2.1);for(let k=0;k<=n;k++){if(i>1&&k===0)continue;const t=k/n,x=p[0]+(q[0]-p[0])*t,z=p[2]+(q[2]-p[2])*t,y=p[1]+(q[1]-p[1])*t;rails.push(...pier(x,z,y,y+.96,.035));}}
 }
 for(const i of [0,l.length-1])slab.push(...quad(l[i],r[i],lower(l[i],DEPTH),lower(r[i],DEPTH)));
 for(const i of [0,main.points.length-1]){const [x,z]=points[i],base=elevation(x,z),top=heights[i]-DEPTH;if(Number.isFinite(base)&&top-base>.4&&road.every(p=>{const vs=p.vertices;const xs=vs.filter((_,j)=>j%3===0),zs=vs.filter((_,j)=>j%3===2);return x<Math.min(...xs)-.6||x>Math.max(...xs)+.6||z<Math.min(...zs)-.6||z>Math.max(...zs)+.6;}))supports.push(...pier(x,z,base-.15,top));}
 return {ground,slab,rails,supports,deck,clearance:deck-DEPTH-maxRoad,sourceWays:[...NORTH_PEDESTRIAN_BRIDGE_WAYS]};
}
