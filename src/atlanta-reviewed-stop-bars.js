// Original visual paint only, not new controls or lanes. Two independently
// observed Atlanta stop bars, partial spans bounded to the existing modeled
// receiving lane. Coordinates from 2023/2024 Fulton orthophoto (0.1m/px).
import {laneSpec,grade} from './atlanta-world-geometry.js';
import {supportedPaint,paintOverlapArea} from './atlanta-crosswalk-reach.js';
const reviewed=Object.freeze({
 '9561221610':{point:[104.33,-2749.52],way:'9246349',direction:'backward',junction:'12408544652',x:104.93,z0:-2751.92,z1:-2749.82,thickness:.48,referenceWidth:3.3},
 '9561221611':{point:[68.26,-2751.12],way:'9246349',direction:'forward',junction:'8082786908',x:66.06,z0:-2750.32,z1:-2748.42,thickness:.48,referenceWidth:3.0}
});
const triangles=v=>Array.from({length:v.length/9},(_,i)=>[v.slice(i*9,i*9+3),v.slice(i*9+3,i*9+6),v.slice(i*9+6,i*9+9)]);
function projected(road,x,z){
 let station=0,best=null;
 for(let i=1;i<road.points.length;i++){
  const [ax,az]=road.points[i-1],[bx,bz]=road.points[i],dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz);if(length<1e-5)continue;
  const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(length*length))),qx=ax+t*dx,qz=az+t*dz,d=Math.hypot(x-qx,z-qz);
  if(!best||d<best.d)best={d,station:station+t*length,lateral:((z-qz)*dx-(x-qx)*dz)/length};station+=length;
 }
 return best;
}
export function mappedReviewedStopBars(roads,pieces,controls=[],stripMarks=[]){
 const results=[];
 for(const c of controls){
  const ref=reviewed[String(c.id)];if(!ref||c.connected!==true||c.tags?.highway!=='stop'||c.tags.direction!==ref.direction||!c.point||Math.hypot(c.point[0]-ref.point[0],c.point[1]-ref.point[1])>.15)continue;
  const r=roads.find(r=>String(r.osmWay??r.id)===ref.way&&r.nodes.map(String).includes(String(c.id)));if(!r||grade(r.tags).layer!==0||r.tags.bridge&&r.tags.bridge!=='no'||r.tags.tunnel&&r.tags.tunnel!=='no')continue;
  const spec=laneSpec(r.tags);if(spec.lanes!==2||spec.forward!==1||spec.backward!==1||spec.oneWay!==0||spec.shared!==0||Math.abs(spec.width-6.3)>.03)continue;
  const station=projected(r,...c.point)?.station,sign=ref.direction==='forward'?1:-1;
  const x0=ref.x-ref.thickness/2,x1=ref.x+ref.thickness/2,p=[x0,0,ref.z0],q=[x1,0,ref.z0],s=[x0,0,ref.z1],t=[x1,0,ref.z1],subjects=[[p,q,s],[q,s,t]];
  // Source normal is nearly N/S at both independent approaches. Keep each
  // corner within the source-aligned existing logical inbound lane.
  if([p,q,s,t].some(v=>{const a=projected(r,v[0],v[2]);return !a||Math.abs(a.station-station)>3||a.lateral*sign<.15||a.lateral*sign>spec.width/2-.15;}))continue;
  const local=pieces.filter(p=>p.layer===0&&!p.structure&&!p.tunnel&&Math.hypot(p.centre[0]-ref.point[0],p.centre[1]-ref.point[1])<22);
  const fan=local.find(p=>p.junction&&String(p.junctionId)===ref.junction&&p.mouths.some(m=>String(m.roadId)===String(r.id)));if(!fan)continue;
  const prior=[...local.flatMap(p=>p.paint??[]),...stripMarks];if(prior.some(m=>String(m.node)===String(c.id)&&m.kind==='mapped-stop-line'))continue;
  const existing=prior.filter(m=>m.vertices?.some((v,i)=>i%3===0&&Math.abs(v-ref.x)<8&&Math.abs(m.vertices[i+2]-ref.point[1])<8)).flatMap(m=>triangles(m.vertices));
  if(subjects.some(v=>paintOverlapArea(v,existing)>1e-6))continue;
  // Shared rendered/physical support only, on the two adjacent actual pieces.
  // Reject any overlapping unrelated road support rather than painting it.
  const selected=local.filter(p=>p===fan||!p.junction&&String(p.roadId)===String(r.id)),faces=selected.flatMap(p=>triangles(p.vertices)),other=local.filter(p=>!selected.includes(p)).flatMap(p=>triangles(p.vertices));
  if(subjects.some(v=>paintOverlapArea(v,other)>1e-6))continue;
  const a=supportedPaint(subjects[0],faces,true),b=supportedPaint(subjects[1],faces,true);if(!a||!b)continue;
  const vertices=[...a,...b];if(!vertices.length)continue;
  results.push({colour:'white',vertices,node:String(c.id),kind:'mapped-stop-line',spanSource:'fulton-2023-2024-reviewed-partial',referenceWidth:ref.referenceWidth,modelWidth:ref.z1-ref.z0,direction:ref.direction});
 }
 return results;
}
