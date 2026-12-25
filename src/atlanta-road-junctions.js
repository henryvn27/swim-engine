// Construct at-grade intersections only from shared OSM motor-road nodes.
// Approaches and the intersection reuse identical mouth-edge vertices, so
// the visible road and wheel collider are one continuous paved surface.
import {grade,laneSpec} from './atlanta-world-geometry.js';
import {crosswalkStyle,crosswalkBands} from './atlanta-crosswalk-style.js';
import {buildReviewedCrosswalk} from './atlanta-crosswalk-reach.js';
import {reviewedAlignedCrosswalk} from './atlanta-reviewed-aligned-crosswalk.js';
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const unit=(a,b)=>{let d=dist(a,b);return [(b[0]-a[0])/d,(b[1]-a[1])/d]};
const motorEligible=r=>!(/motorway|_link/.test(r.tags.highway??''))&&r.tags.junction!=='roundabout';
const elevatedLayer=r=>r.tags.bridge&&r.tags.bridge!=='no'&&(!r.tags.tunnel||r.tags.tunnel==='no')&&motorEligible(r)?Math.max(0,grade(r.tags).layer):0;
const eligible=r=>grade(r.tags).layer===0&&(!r.tags.bridge||r.tags.bridge==='no')&&(!r.tags.tunnel||r.tags.tunnel==='no')&&!/motorway|_link/.test(r.tags.highway??'')&&r.tags.junction!=='roundabout';
const angle=(d)=>Math.atan2(d[1],d[0]);
const signedArea=(a,b,c)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
const tri=(a,b,c)=>signedArea(a,b,c)<0?[...a,...b,...c]:[...a,...c,...b];
function rowAt(p,s){
 const t=clamp((s-p.station)/p.length,0,1),v=p.vertices;
 return [mix(v.slice(0,3),v.slice(6,9),t),mix(v.slice(3,6),v.slice(15,18),t)];
}
function slice(p,a,b){
 const [l0,r0]=rowAt(p,a),[l1,r1]=rowAt(p,b),f=(a-p.station)/p.length,t=(b-p.station)/p.length;
 const laneLayout=p.laneLayout?{...p.laneLayout,start:Object.fromEntries(['left','right'].map(k=>[k,p.laneLayout.start[k]+(p.laneLayout.end[k]-p.laneLayout.start[k])*f])),end:Object.fromEntries(['left','right'].map(k=>[k,p.laneLayout.start[k]+(p.laneLayout.end[k]-p.laneLayout.start[k])*t]))}:null;
 return {...p,laneLayout,station:a,length:b-a,centre:[(l0[0]+r0[0]+l1[0]+r1[0])/4,(l0[2]+r0[2]+l1[2]+r1[2])/4],vertices:[...l0,...r0,...l1,...l1,...r0,...r1]};
}
export function junctionSurfaceHeight(junction,x,z){
 const vertices=junction.vertices;
 for(let i=0;i<vertices.length;i+=9){const a=vertices.slice(i,i+3),b=vertices.slice(i+3,i+6),c=vertices.slice(i+6,i+9),den=signedArea(a,b,c);if(Math.abs(den)<1e-6)continue;
  const q=[x,0,z],u=signedArea(q,b,c)/den,v=signedArea(a,q,c)/den,w=1-u-v;
  if(Math.min(u,v,w)>=-.00001)return u*a[1]+v*b[1]+w*c[1];}
 return null;
}

// A source-connected endpoint may meet the interior of a through road even
// when there is insufficient room for a full junction fan (e.g. two mapped
// driveways close together). Trim the endpoint approach at the real host
// edge and interpolate only its retained apron. Never alter the host road,
// infer a connection from XY overlap, or join different grades.
export function weldEndpointAprons(roads,pieces,junctions=[]){
 const covered=new Set(junctions.map(p=>String(p.junctionId))),nodes=new Map(),byRoad=new Map();
 for(const p of pieces){if(!byRoad.has(p.roadId))byRoad.set(p.roadId,[]);byRoad.get(p.roadId).push(p);}
 for(const r of roads){if(!eligible(r))continue;let s=0;for(let i=0;i<r.points.length;i++){if(i)s+=dist(r.points[i-1],r.points[i]);const k=String(r.nodes[i]);if(!nodes.has(k))nodes.set(k,[]);nodes.get(k).push({r,i,s,point:r.points[i]});}}
 const removed=new Set(),replacements=new Map();
 for(const [id,rows] of nodes){if(covered.has(id))continue;
  const hosts=rows.filter(q=>q.i>0&&q.i<q.r.points.length-1&&q.r.tags.highway!=='service');
  if(hosts.length!==1)continue;const host=hosts[0],hostPieces=(byRoad.get(host.r.id)??[]).filter(p=>!removed.has(p)&&!p.structure&&!p.tunnel&&p.layer===0&&p.station<=host.s+24&&p.station+p.length>=host.s-24);
  if(!hostPieces.length)continue;
  const streetY=(x,z)=>{let ys=[];for(const p of hostPieces){const y=junctionSurfaceHeight(p,x,z);if(y!==null)ys.push(y);}return ys.length?Math.max(...ys):null;};
  for(const child of rows){if(child===host||child.r.id===host.r.id||child.i!==0&&child.i!==child.r.points.length-1)continue;
   const sign=child.i===0?1:-1,other=child.r.points[child.i+sign],v=unit(child.point,other),h0=unit(host.r.points[host.i-1],host.point),h1=unit(host.point,host.r.points[host.i+1]);
   // Ordinary transverse connections only; no uncertain shallow merging,
   // ramps, or sharp host bend. The graph remains exactly as mapped.
   if(Math.abs(v[0]*h0[0]+v[1]*h0[1])>.83||Math.abs(v[0]*h1[0]+v[1]*h1[1])>.83||h0[0]*h1[0]+h0[1]*h1[1]<.92)continue;
   const list=(byRoad.get(child.r.id)??[]).filter(p=>!removed.has(p)&&!p.structure&&!p.tunnel&&p.layer===0).sort((a,b)=>sign*(a.station-b.station));
   if(!list.length)continue;const innerS=p=>sign>0?p.station:p.station+p.length,outerS=p=>sign>0?p.station+p.length:p.station;
   if(Math.abs(innerS(list[0])-child.s)>.001)continue;
   const start=rowAt(list[0],innerS(list[0]));if(start.some(p=>streetY(p[0],p[2])===null))continue;
   const exits=[null,null];let outer=null,outerStation=null,used=[],previousStation=child.s;
   for(const p of list){if(Math.abs(innerS(p)-previousStation)>.001||Math.abs(outerS(p)-child.s)>24)break;
    used.push(p);const a=rowAt(p,innerS(p)),b=rowAt(p,outerS(p));
    for(let k=0;k<2;k++)if(!exits[k]&&streetY(a[k][0],a[k][2])!==null&&streetY(b[k][0],b[k][2])===null){let lo=0,hi=1;
     for(let i=0;i<40;i++){const mid=(lo+hi)/2,q=mix(a[k],b[k],mid);if(streetY(q[0],q[2])===null)hi=mid;else lo=mid;}
     const q=mix(a[k],b[k],lo);q[1]=streetY(q[0],q[2]);exits[k]={q,s:innerS(p)+(outerS(p)-innerS(p))*lo};
    }
    previousStation=outerS(p);
    if(exits.every(Boolean)&&b.every(q=>streetY(q[0],q[2])===null)&&Math.abs(previousStation-(exits[0].s+exits[1].s)/2)>1.0&&b.every((q,k)=>Math.abs(q[1]-exits[k].q[1])<=.22*Math.hypot(q[0]-exits[k].q[0],q[2]-exits[k].q[2]))){outer=b;outerStation=previousStation;break;}
   }
   if(!outer||!exits.every(Boolean))continue;
   const next=list[used.length];if(!next||Math.abs(innerS(next)-outerStation)>.001)continue;
   const [left,right]=exits.map(e=>e.q),seamStation=(exits[0].s+exits[1].s)/2,length=Math.abs(outerStation-seamStation);
   if(length>12||length<1||Math.abs(exits[0].s-exits[1].s)>3.0)continue;
   // Trace the host's actual edge polyline, including taper/crossfall break
   // vertices, rather than a chord that can float over a curved road edge.
   const ordered=hostPieces.slice().sort((a,b)=>a.station-b.station),edgeRows=[0,1].map(k=>ordered.map(p=>({a:rowAt(p,p.station)[k],b:rowAt(p,p.station+p.length)[k],station:p.station,length:p.length})));
   const project=(q,edges)=>{let best=null;for(let i=0;i<edges.length;i++){const e=edges[i],dx=e.b[0]-e.a[0],dz=e.b[2]-e.a[2],len=dx*dx+dz*dz;if(len<1e-8)continue;const t=clamp(((q[0]-e.a[0])*dx+(q[2]-e.a[2])*dz)/len,0,1),p=mix(e.a,e.b,t),d=Math.hypot(p[0]-q[0],p[2]-q[2]);if(!best||d<best.d)best={p,i,t,d};}return best;};
   let seam=null;for(const edges of edgeRows){const a=project(left,edges),b=project(right,edges);if(!a||!b||a.d>.015||b.d>.015)continue;const forward=a.i<b.i||a.i===b.i&&a.t<=b.t,lo=forward?a:b,hi=forward?b:a,chain=[lo.p];let connected=true;
    for(let k=lo.i;k<hi.i;k++){if(Math.hypot(edges[k].b[0]-edges[k+1].a[0],edges[k].b[2]-edges[k+1].a[2])>.002||Math.abs(edges[k].b[1]-edges[k+1].a[1])>.002){connected=false;break;}chain.push(edges[k].b);}
    if(!connected)continue;chain.push(hi.p);seam=forward?chain:chain.reverse();break;}
   if(!seam)continue;
   const widths=seam.map((p,i)=>i?Math.hypot(p[0]-seam[i-1][0],p[2]-seam[i-1][2]):0),totalWidth=widths.reduce((s,w)=>s+w,0);if(totalWidth<.5||totalWidth>laneSpec(child.r.tags).width*1.8)continue;
   let along=0;const rows=seam.map((p,i)=>({p,t:(along+=widths[i])/totalWidth}));
   // Validate full traced edge and fan interior; no overlap or unsupported
   // boundary. Sample each actual edge segment, not an approximate chord.
   let valid=true;for(let i=1;i<rows.length&&valid;i++){const a=rows[i-1],b=rows[i],n=Math.max(2,Math.ceil(widths[i]/.2));for(let j=0;j<=n;j++){
    const f=j/n,t=a.t+(b.t-a.t)*f,q=mix(a.p,b.p,f),out=mix(outer[0],outer[1],t),inside=streetY(q[0]-v[0]*.025,q[2]-v[1]*.025),outside=streetY(q[0]+v[0]*.025,q[2]+v[1]*.025),y=streetY(q[0],q[2]);
    if(Math.abs(out[1]-q[1])>.22*Math.hypot(out[0]-q[0],out[2]-q[2])||inside===null||outside!==null||y!==null&&Math.abs(y-q[1])>.012||Math.abs(inside-q[1])>.02){valid=false;break;}
    for(const u of [.05,.25,.5,.75,1]){const a=mix(q,out,u);if(streetY(a[0],a[2])!==null){valid=false;break;}}
    if(!valid)break;
   }}
   if(!valid)continue;
   const first=sign>0?[seam[0],seam.at(-1)]:outer,last=sign>0?outer:[seam[0],seam.at(-1)],startStation=Math.min(seamStation,outerStation),template=used.at(-1);
   const layoutAt=s=>{const p=used.find(p=>s>=p.station-.001&&s<=p.station+p.length+.001);if(!p?.laneLayout)return null;const t=clamp((s-p.station)/p.length,0,1);return Object.fromEntries(['left','right'].map(k=>[k,p.laneLayout.start[k]+(p.laneLayout.end[k]-p.laneLayout.start[k])*t]));};
   const l0=layoutAt(startStation),l1=layoutAt(startStation+length),laneLayout=l0&&l1?{...template.laneLayout,start:l0,end:l1}:null;
   const [a,b]=first,[c,d]=last;let vertices=[...a,...b,...c,...c,...b,...d],extra={};
   // Kinked/tapered host edges are represented by an actual shared-boundary
   // apron plate. Ordinary strips retain the existing 6-vertex contract.
   if(rows.length>2){vertices=[];for(let i=1;i<rows.length;i++){const a=rows[i-1],b=rows[i],c=mix(outer[0],outer[1],a.t),d=mix(outer[0],outer[1],b.t);vertices.push(...tri(a.p,b.p,c),...tri(b.p,d,c));}
    extra={junction:true,junctionId:'apron:'+id+':'+child.r.id,boundaryEdges:[[seam[0],outer[0]],[seam.at(-1),outer[1]]],mouths:[{roadId:child.r.id,station:outerStation,ends:outer}],paint:[]};}
   const welded={...template,...extra,laneLayout,station:startStation,length,centre:[(a[0]+b[0]+c[0]+d[0])/4,(a[2]+b[2]+c[2]+d[2])/4],vertices,joinedApron:true,apronHost:host.r.id,apronNode:id,apronSeam:seam,apronOuter:outer};
   for(const p of used)removed.add(p);replacements.set(used[0],welded);
  }
 }
 return pieces.flatMap(p=>replacements.has(p)?[replacements.get(p)]:removed.has(p)?[]:[p]);
}

// Exact positive-area test in XZ, not a centreline guess. A shared edge
// has zero area. Service fans must not introduce a second road surface
// over an unrelated or untrimmed same-level road.
function triangleOverlapArea(subject,clip){
 let poly=subject,sign=Math.sign(signedArea(...clip));if(!sign)return 0;
 for(let i=0;i<3&&poly.length;i++){
  const a=clip[i],b=clip[(i+1)%3],out=[];
  for(let k=0;k<poly.length;k++){const p=poly[k],q=poly[(k+1)%poly.length],u=signedArea(a,b,p)*sign,v=signedArea(a,b,q)*sign;
   if(u>=-1e-9)out.push(p);if(u>1e-9&&v<-1e-9||u<-1e-9&&v>1e-9)out.push(mix(p,q,u/(u-v)));
  }poly=out;
 }
 return Math.abs(poly.reduce((a,p,i)=>a+p[0]*poly[(i+1)%poly.length][2]-p[2]*poly[(i+1)%poly.length][0],0))/2;
}
const triangleBounds=t=>[Math.min(...t.map(p=>p[0])),Math.min(...t.map(p=>p[2])),Math.max(...t.map(p=>p[0])),Math.max(...t.map(p=>p[2]))];
const pieceTriangles=p=>Array.from({length:p.vertices.length/9},(_,i)=>[p.vertices.slice(i*9,i*9+3),p.vertices.slice(i*9+3,i*9+6),p.vertices.slice(i*9+6,i*9+9)]);
const boundsMeet=(a,b)=>a[0]<b[2]+1e-8&&a[2]>b[0]-1e-8&&a[1]<b[3]+1e-8&&a[3]>b[1]-1e-8;
export function joinRoadJunctions(roads,pieces,controls=[],{serviceJunctionNodes=new Set(),reservedServiceWays=null}={}){
 const nodes=new Map(),byRoad=new Map(),stations=new Map(),crossingByNode=new Map(controls.map(c=>[String(c.id),c]));
 for(const p of pieces){if(!byRoad.has(p.roadId))byRoad.set(p.roadId,[]);byRoad.get(p.roadId).push(p);}
 for(const r of roads){let s=0;const ss=[];for(let i=0;i<r.points.length;i++){if(i)s+=dist(r.points[i-1],r.points[i]);ss.push(s)}stations.set(r.id,ss);
  for(let i=0;i<r.points.length;i++){const id=String(r.nodes[i]);if(!nodes.has(id))nodes.set(id,[]);nodes.get(id).push({r,i,s:ss[i],point:r.points[i],total:s});}
 }
 const proposed=[];
 for(const [id,rows] of nodes){
  const arms=[];
  for(const q of rows)for(const sign of [-1,1]){
   const n=q.i+sign;if(n<0||n>=q.r.points.length)continue;const next=q.r.points[n];if(dist(q.point,next)<.02)continue;
   arms.push({...q,sign,d:unit(q.point,next),width:laneSpec(q.r.tags).width});
  }
  // Only shared source nodes between distinct service ways. Ordinary
  // streets retain precedence over additional parking-aisle fans.
  const services=arms.every(a=>a.r.tags.highway==='service');
  // Dedicated measured grade/edge solvers own their source strips.
  // Do not cut them into a generic fan before that solver runs.
  if(services&&reservedServiceWays&&arms.some(a=>reservedServiceWays.has(String(a.r.osmWay??a.r.id))))continue;
  if(arms.length<(services?2:3)||arms.length>6||services&&(serviceJunctionNodes&&!serviceJunctionNodes.has(id)||new Set(arms.map(a=>a.r.id)).size<2))continue;
  const layer=elevatedLayer(arms[0].r),elevated=layer>0&&arms.every(a=>elevatedLayer(a.r)===layer);
  // The new service-only interface is explicitly at grade. Existing
  // reviewed ordinary bridge fan behavior remains untouched.
  if(services&&elevated)continue;
  if(!elevated&&arms.some(a=>!eligible(a.r)))continue;
  if(elevated){
   // Restrict to vetted public road surfaces with bounded, source-derived
   // deck widths. Do not infer a plate at arbitrary grade-separated ramps.
   if(arms.some(a=>!Number.isFinite(a.r.tags.swimReferenceDeckWidth)))continue;
  }
  arms.sort((a,b)=>angle(a.d)-angle(b.d));let minGap=2*Math.PI;
  for(let i=0;i<arms.length;i++)minGap=Math.min(minGap,(angle(arms[(i+1)%arms.length].d)-angle(arms[i].d)+2*Math.PI)%(2*Math.PI));
  // Acute channelized merges deserve their own geometry. Do not invent a
  // broad junction plate spanning an ambiguous traffic island.
  if(minGap<Math.PI/4)continue;
  let radius=Math.max(...arms.map(a=>elevated?Math.max(a.width+1.1,a.r.tags.swimReferenceDeckWidth)/2:a.width/2))/Math.tan(minGap/2)+1.4;
  // Include mapped perimeter crosswalks close to the junction, then end
  // longitudinal lane paint beyond them. Do not stretch to distant crossings.
  for(const a of arms){const ss=stations.get(a.r.id);for(let i=0;i<ss.length;i++){
   const dx=ss[i]-a.s,t=crossingByNode.get(String(a.r.nodes[i]))?.tags;
   if(Math.sign(dx)===a.sign&&Math.abs(dx)<=18&&t?.highway==='crossing'&&t.crossing!=='unmarked'&&t['crossing:markings']!=='no')radius=Math.max(radius,Math.abs(dx)+1.5);
  }}
  if(radius>23||arms.some(a=>a.sign>0?a.total-a.s<radius+.08:a.s<radius+.08))continue;
  proposed.push({id,point:rows[0].point,arms,radius,elevated,services,layer:elevated?layer:0});
 }
 // Do not merge adjacent short intersections into an invented super-junction.
 // Deterministic highest-degree/traffic-signal priority; remaining close
 // junctions retain their prior strips rather than creating a gap.
 const cuts=new Map(),junctions=[];
 // Lazily index ordinary ground faces by actual projected bounds. This is
 // only used when a service-only candidate reaches the final geometry gate.
 const guardCells=new Map(),cell=16,key=(x,z)=>x+','+z;
 const eachCell=(b,fn)=>{for(let x=Math.floor(b[0]/cell);x<=Math.floor(b[2]/cell);x++)for(let z=Math.floor(b[1]/cell);z<=Math.floor(b[3]/cell);z++)fn(key(x,z));};
 let guardReady=false;
 const indexGround=()=>{if(guardReady)return;guardReady=true;for(const p of pieces){if(p.layer!==0||p.structure||p.tunnel)continue;const ts=pieceTriangles(p),xs=ts.flat().map(v=>v[0]),zs=ts.flat().map(v=>v[2]);eachCell([Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],k=>{if(!guardCells.has(k))guardCells.set(k,[]);guardCells.get(k).push(p);});}};
 const safeServiceFan=(vertices,ranges)=>{
  indexGround();const fs=pieceTriangles({vertices}),bounds=fs.map(triangleBounds),near=new Set();for(const b of bounds)eachCell(b,k=>{for(const p of guardCells.get(k)??[])near.add(p);});
  const conflicts=p=>pieceTriangles(p).some(t=>{const b=triangleBounds(t);return fs.some((f,i)=>boundsMeet(b,bounds[i])&&triangleOverlapArea(t,f)>1e-5);});
  for(const p of near){
   const r=[...(cuts.get(p.roadId)??[]),...ranges.filter(c=>c.road===p.roadId).map(c=>c.range)];
   let intervals=[[p.station,p.station+p.length]];for(const [a,b] of r)intervals=intervals.flatMap(([u,v])=>b<=u||a>=v?[[u,v]]:[...(a>u?[[u,a]]:[]),...(b<v?[[b,v]]:[])]);
   for(const [a,b] of intervals)if(b-a>1e-5&&conflicts(a===p.station&&b===p.station+p.length?p:slice(p,a,b)))return false;
  }
  return !junctions.some(p=>p.layer===0&&!p.structure&&!p.tunnel&&conflicts(p));
 };

 proposed.sort((a,b)=>Number(a.services)-Number(b.services)||b.arms.length-a.arms.length||Number(crossingByNode.get(b.id)?.tags.highway==='traffic_signals')-Number(crossingByNode.get(a.id)?.tags.highway==='traffic_signals')||a.id.localeCompare(b.id));
 const sample=(r,s,elevated=false)=>{const p=(byRoad.get(r.id)??[]).find(p=>s>=p.station-1e-5&&s<=p.station+p.length+1e-5);return p&&!p.tunnel&&(elevated?p.structure?.kind==='bridge'&&p.structure.thickness===1.05:!p.structure)?rowAt(p,s):null};
 for(const j of proposed){const mouths=[],ranges=[],centerHeights=[];
  let bad=false;
  for(const a of j.arms){
   const target=a.s+a.sign*j.radius,range=[Math.min(a.s,target),Math.max(a.s,target)];
   if((cuts.get(a.r.id)??[]).some(c=>range[0]<c[1]+.05&&range[1]>c[0]-.05)){bad=true;break}
   const ends=sample(a.r,target,j.elevated),center=sample(a.r,a.s,j.elevated);
   if(!ends||!center){bad=true;break}

   // If a road curves so sharply that its mouth crosses another, retain
   // its original strips. The fan is intended for genuine ordinary streets.
   mouths.push({a,target,ends});ranges.push({road:a.r.id,range});centerHeights.push((center[0][1]+center[1][1])/2);
  }
  if(bad)continue;
  const center=[j.point[0],centerHeights.reduce((s,v)=>s+v,0)/centerHeights.length,j.point[1]];
  if(Math.max(...centerHeights)-Math.min(...centerHeights)>.10)continue;
  // Low-speed service connections still need a bounded physical grade;
  // do not use a fan to span an unresolved height discontinuity.
  if(j.services&&mouths.some(m=>m.ends.some(v=>Math.abs(v[1]-center[1])>.22*Math.hypot(v[0]-center[0],v[2]-center[2]))))continue;
  const rim=mouths.flatMap((m,i)=>m.ends.map(v=>({v,i,angle:angle([v[0]-center[0],v[2]-center[2]])}))).sort((a,b)=>a.angle-b.angle);
  if(mouths.some((_,i)=>{const inds=rim.flatMap((r,k)=>r.i===i?[k]:[]);return inds.length!==2||!(inds[1]-inds[0]===1||inds[0]===0&&inds[1]===rim.length-1)}))continue;
  const vertices=[],boundaryEdges=[];
  for(let i=0;i<rim.length;i++){const a=rim[i],b=rim[(i+1)%rim.length];vertices.push(...tri(center,a.v,b.v));if(a.i!==b.i)boundaryEdges.push([a.v,b.v]);}
  if(j.services&&!safeServiceFan(vertices,ranges))continue;
  const paint=[],marked=new Set();
  for(const m of mouths){
   const a=m.a,ss=stations.get(a.r.id);
   for(let i=0;i<ss.length;i++){
    const s=ss[i],node=String(a.r.nodes[i]),control=crossingByNode.get(node),tag=control?.tags??{};
    if(marked.has(node)||Math.abs(s-a.s)<1||Math.sign(s-a.s)!==a.sign||Math.abs(s-a.s)>j.radius-.75)continue;
    const style=crosswalkStyle(control),crossing=!!style;
    const spec=laneSpec(a.r.tags),incoming=spec.oneWay===-a.sign;
    const stop=tag.highway==='stop'&&incoming;
    if(!crossing&&!stop)continue;
    // Source style shared with the strip painter, bounded by the same
    // receiving road cross-section and the actual junction triangle heights.
    const middle=sample(a.r,s,j.elevated);if(!middle)continue;
    const width=Math.hypot(middle[1][0]-middle[0][0],middle[1][2]-middle[0][2]);
    const reviewed=crossing?buildReviewedCrosswalk({control,junction:j.id,roadWay:a.r.osmWay??a.r.id,layer:j.layer,elevated:j.elevated,style,sample:offset=>sample(a.r,s+offset,j.elevated),vertices}):null;
    if(reviewed){paint.push({colour:'white',...reviewed,node,kind:'mapped-crosswalk',style:style.kind,styleSource:style.source});marked.add(node);continue;}
    const n=Math.max(1,Math.ceil(width/.45)),stopBand={lo:-.13,hi:.13,across:Array.from({length:n},(_,i)=>[.018+.964*i/n,.018+.964*(i+1)/n])};
    const bands=crossing?crosswalkBands(style,width):[stopBand],mark=[];
    for(const band of bands){const l=sample(a.r,s+band.lo,j.elevated),r=sample(a.r,s+band.hi,j.elevated);if(!l||!r)continue;
     for(const [u,v] of band.across){
      const corners=[mix(l[0],l[1],u),mix(l[0],l[1],v),mix(r[0],r[1],u),mix(r[0],r[1],v)];
      let usable=true;for(const v of corners){const h=junctionSurfaceHeight({vertices},v[0],v[2]);if(h==null){usable=false;break}v[1]=h+.026}
      if(usable)mark.push(...tri(corners[0],corners[1],corners[2]),...tri(corners[1],corners[3],corners[2]));
     }
    }
    if(mark.length){paint.push({colour:'white',vertices:mark,node,kind:crossing?'mapped-crosswalk':'mapped-stop-line',...(crossing?{style:style.kind,styleSource:style.source}:{})});marked.add(node);}
   }
  }
  if(j.id==='69228746'){
   const revised=reviewedAlignedCrosswalk({control:crossingByNode.get('5996555215'),road:j.arms.find(a=>a.r.id==='311764308')?.r,junction:j.id,layer:j.layer,elevated:j.elevated,vertices,paint});
   if(revised)paint[paint.findIndex(m=>m.node===revised.node)]=revised;
  }
  for(const {road,range} of ranges){if(!cuts.has(road))cuts.set(road,[]);cuts.get(road).push(range)}
  junctions.push({junction:true,serviceJunction:j.services||undefined,junctionId:j.id,roadId:'junction:'+j.id,way:null,highway:'junction',centre:j.point,width:j.radius*2,vertices,layer:j.layer,structure:j.elevated?{kind:'elevated-junction',thickness:1.05}:null,paint,boundaryEdges,mouths:mouths.map(m=>({roadId:m.a.r.id,station:m.target,ends:m.ends,...(j.elevated?{deckExtra:(Math.max(m.a.width+1.1,m.a.r.tags.swimReferenceDeckWidth)-m.a.width)/2}:{})}))});
 }
 const result=[];
 for(const p of pieces){const ranges=cuts.get(p.roadId);if(!ranges?.length){result.push(p);continue}
  let intervals=[[p.station,p.station+p.length]];
  for(const [a,b] of ranges)intervals=intervals.flatMap(([u,v])=>b<=u||a>=v?[[u,v]]:[...(a>u?[[u,a]]:[]),...(b<v?[[b,v]]:[])]);
  for(const [a,b] of intervals)if(b-a>1e-5)result.push(a===p.station&&b===p.station+p.length?p:slice(p,a,b));
 }
 // Two real opposite driveway junctions on this Midtown block are just
 // 1.6 m apart. The priority fan deliberately retained only the western
 // junction; the other raw driveway strip then overlapped its main road
 // at a different grade. Trim the overlapping public street edge by its
 // actual surface, rather than enlarge or merge either mapped junction.
 const street=result.filter(p=>p.way==='959690884'&&Math.abs(p.centre[1]+2816.63)<15);
 const nearbyJunctions=junctions.filter(p=>p.junctionId==='9561221585');
 const host=[...street,...nearbyJunctions];
 if(host.length){
  const streetY=(x,z)=>{let height=null;for(const p of host){const q=junctionSurfaceHeight(p,x,z);if(q!=null)height=height==null?q:Math.max(height,q);}return height;};
  const child=result.find(p=>p.way==='1038078362'&&p.station<.001);
  if(child){
   const v=child.vertices,l0=v.slice(0,3),r0=v.slice(3,6),l1=v.slice(6,9),r1=v.slice(15,18);
   const edge=(a,b)=>{if(streetY(a[0],a[2])==null||streetY(b[0],b[2])!=null)return null;
    let lo=0,hi=1;for(let i=0;i<32;i++){const t=(lo+hi)/2,q=mix(a,b,t);if(streetY(q[0],q[2])!=null)lo=t;else hi=t;}
    const q=mix(a,b,lo);q[1]=streetY(q[0],q[2]);return {q,t:lo};};
   const l=edge(l0,l1),r=edge(r0,r1);
   if(l&&r&&Math.max(l.t,r.t)<.99){
    const start=(l.t+r.t)/2,old=child.length;
    child.station+=old*start;child.length*=1-start;
    const next=result.find(p=>p!==child&&p.roadId===child.roadId&&Math.abs(p.station-child.station-child.length)<.001);
    if(next){
     const a=next.vertices.slice(6,9),b=next.vertices.slice(15,18);
     const smooth=(q,mid,end)=>{const u=Math.hypot(mid[0]-q[0],mid[2]-q[2])/Math.max(.001,Math.hypot(end[0]-q[0],end[2]-q[2]));mid[1]=q[1]+(end[1]-q[1])*clamp(u,0,1);};
     smooth(l.q,l1,a);smooth(r.q,r1,b);
     next.vertices=[...l1,...r1,...a,...a,...r1,...b];
    }
    child.vertices=[...l.q,...r.q,...l1,...l1,...r.q,...r1];
    child.centre=[(l.q[0]+r.q[0]+l1[0]+r1[0])/4,(l.q[2]+r.q[2]+l1[2]+r1[2])/4];
    child.joinedApron=true;
   }
  }
 }
 return {pieces:weldEndpointAprons(roads,result,junctions),junctions};
}
