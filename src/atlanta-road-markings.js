import {grade,laneSpec} from './atlanta-world-geometry.js';
// Illustrative markings based on tagged lane counts/directions, not surveyed
// paint. Uses the exact rendered/physical road triangles instead of a second
// approximate road path. No input to perception depends on these metadata.
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
function segment(piece,f0,f1,c,half){
 const v=piece.vertices,l0=v.slice(0,3),r0=v.slice(3,6),l1=v.slice(6,9),r1=v.slice(15,18);
 const line=(f,side)=>{const d=typeof c==='function'?c(f):c,delta=typeof half==='function'?half(f):half;const sideA=lerp(l0,l1,f),sideB=lerp(r0,r1,f),p=lerp(sideA,sideB,d+side*delta);p[1]+=.025;return p};
 const a=line(f0,-1),b=line(f0,1),d=line(f1,-1),e=line(f1,1);
 return [...a,...b,...d,...d,...b,...e];
}
export function roadMarkings(piece,cuts=[],suppressed=null){
 if(piece.junction)return (piece.paint??[]).filter(m=>!suppressed?.has(String(m.node)));
 const {spec,highway,length,station}=piece;
 if(!spec||length<=0||!highway||!(/^(motorway|trunk|primary|secondary|tertiary)/.test(highway)))return [];
 const marks=[],layout=piece.laneLayout;
 const widths=f=>layout?{left:layout.start.left+(layout.end.left-layout.start.left)*f,right:layout.start.right+(layout.end.right-layout.start.right)*f}:null;
 const half=layout?f=>{const w=widths(f);return .07/(w.left+w.right)}:.07/spec.width;
 const add=(colour,centre,solid)=>{
  const emit=(a,b)=>{let ranges=[[a,b]];for(const [lo,hi] of cuts)ranges=ranges.flatMap(([x,y])=>hi<=x||lo>=y?[[x,y]]:[...(lo>x?[[x,lo]]:[]),...(hi<y?[[hi,y]]:[])]);for(const [x,y] of ranges)if(y-x>1e-5)marks.push({colour,vertices:segment(piece,(x-station)/length,(y-station)/length,centre,half)});};
  if(solid){emit(station,station+length);return;}
  const period=12,paint=3,first=Math.floor(station/period)*period;
  for(let a=first;a<station+length;a+=period){const f0=Math.max(station,a),f1=Math.min(station+length,a+paint);if(f1>f0)emit(f0,f1);}
 };
 if(layout){
  const frac=(offset)=>f=>{const w=widths(f);return (w.left+offset)/(w.left+w.right)};
  add('yellow',frac(-.10),true);add('yellow',frac(.10),true);
  for(let n=1;n<spec.backward;n++){const offset=-n*layout.laneWidth;if(Math.min(layout.start.left,layout.end.left)>-offset+.22)add('white',frac(offset),false);}
  for(let n=1;n<spec.forward;n++){const offset=n*layout.laneWidth;if(Math.min(layout.start.right,layout.end.right)>offset+.22)add('white',frac(offset),false);}
  if(/^(motorway|trunk)/.test(highway)){add('white',f=>{const w=widths(f);return .15/(w.left+w.right)},true);add('white',f=>{const w=widths(f);return 1-.15/(w.left+w.right)},true);}
  return marks;
 }
 if(spec.lanes>1){
  for(let n=1;n<spec.lanes;n++){
   // Left/right are defined in source way direction and US right-hand traffic.
   const opposing=spec.oneWay===0&&(n===spec.backward||spec.shared>0&&n===spec.backward+spec.shared);
   if(opposing){add('yellow',n/spec.lanes-.1/spec.width,true);add('yellow',n/spec.lanes+.1/spec.width,true)}
   else add('white',n/spec.lanes,false);
  }
 }
 if(/^(motorway|trunk)/.test(highway)){
  add(spec.oneWay===1?'yellow':'white',.15/spec.width,true);add(spec.oneWay===-1?'yellow':'white',1-.15/spec.width,true);
 }
 return marks;
}

// Mapped pedestrian crossings on ordinary road strips, including junctions
// whose fan could not be built. The junction painter owns its own markings;
// do not duplicate them. Interpolate exact strip edges and heights.
export function mappedStripCrossings(roads,pieces,controls=[],suppressed=null){
 const eligible=new Map(controls.filter(c=>c.connected&&c.tags.highway==='crossing'&&c.tags.crossing!=='no'&&c.tags.crossing!=='unmarked'&&c.tags['crossing:markings']!=='no').map(c=>[String(c.id),c]));
 const painted=new Set([...(suppressed??[]),...pieces.flatMap(p=>p.junction?(p.paint??[]).filter(m=>m.kind==='mapped-crosswalk').map(m=>String(m.node)):[])]);
 const byRoad=new Map(),out=[];
 for(const p of pieces)if(!p.junction&&!p.structure&&!p.tunnel&&p.spec){if(!byRoad.has(p.roadId))byRoad.set(p.roadId,[]);byRoad.get(p.roadId).push(p);}
 for(const r of roads){const strips=byRoad.get(r.id);if(!strips?.length||!r.nodes)continue;let station=0;
  const row=s=>{const p=strips.find(p=>s>=p.station-1e-5&&s<=p.station+p.length+1e-5);if(!p)return null;const f=Math.max(0,Math.min(1,(s-p.station)/p.length)),v=p.vertices;return [lerp(v.slice(0,3),v.slice(6,9),f),lerp(v.slice(3,6),v.slice(15,18),f)];};
  for(let i=0;i<r.nodes.length;i++){
   if(i)station+=Math.hypot(r.points[i][0]-r.points[i-1][0],r.points[i][1]-r.points[i-1][1]);
   const id=String(r.nodes[i]),cross=eligible.get(id);if(!cross||painted.has(id))continue;
   const tags=cross.tags,zebra=tags.crossing==='zebra'||/zebra|ladder/.test(tags['crossing:markings']??''),depth=zebra?.8:.13,vertices=[];
   const bands=zebra?[0]:[-.75,.75];
   if(!bands.every(offset=>row(station+offset-depth)&&row(station+offset)&&row(station+offset+depth)))continue;
   for(const offset of bands){const centre=station+offset,l=row(centre-depth),m=row(centre),q=row(centre+depth);if(!l||!m||!q)continue;
    const n=Math.ceil(Math.hypot(m[1][0]-m[0][0],m[1][2]-m[0][2])/.45);
    const corner=(a,f)=>{const v=lerp(a[0],a[1],f);v[1]+=.031;return v;};
    for(let j=0;j<n;j++){if(zebra&&j%2)continue;const f0=.018+.964*j/n,f1=.018+.964*(j+1)/n;
     for(const [a,b] of [[l,m],[m,q]]){const c0=corner(a,f0),c1=corner(a,f1),c2=corner(b,f0),c3=corner(b,f1);vertices.push(...c0,...c1,...c2,...c2,...c1,...c3);}
    }
   }
   if(vertices.length){out.push({colour:'white',vertices,node:id,kind:'mapped-crosswalk'});painted.add(id);}
  }
 }
 return out;
}

// fallback junctions retain overlapping strips for physics. Remove only
// longitudinal paint around *connected* at-grade signal intersections,
// bounded by actual mapped approach crossings when present. Never treat
// unrelated geometrically crossing bridges as a signalized intersection.
export function signalPaintExclusions(roads,controls=[]){
 const signals=new Set(controls.filter(c=>c.connected&&c.tags.highway==='traffic_signals').map(c=>String(c.id))),crossings=new Set(controls.filter(c=>c.connected&&c.tags.highway==='crossing'&&c.tags.crossing!=='no'&&c.tags.crossing!=='unmarked'&&c.tags['crossing:markings']!=='no').map(c=>String(c.id))),nodes=new Map(),out=new Map();
 for(const road of roads){const t=road.tags;if(!road.nodes||grade(t).layer!==0||t.bridge&&t.bridge!=='no'||t.tunnel&&t.tunnel!=='no'||/motorway|_link/.test(t.highway??''))continue;
  const stations=[0];for(let i=1;i<road.points.length;i++)stations.push(stations[i-1]+Math.hypot(road.points[i][0]-road.points[i-1][0],road.points[i][1]-road.points[i-1][1]));
  for(let i=0;i<road.nodes.length;i++){const id=String(road.nodes[i]);if(!signals.has(id))continue;const list=nodes.get(id)??[];list.push({road,i,stations,width:laneSpec(t).width});nodes.set(id,list);}
 }
 for(const list of nodes.values()){
  const arms=list.reduce((n,q)=>n+(q.i>0?1:0)+(q.i<q.road.nodes.length-1?1:0),0);if(arms<3||list.length<2)continue;
  for(const q of list){const base=q.stations[q.i],otherWidth=Math.max(...list.filter(r=>r!==q).map(r=>r.width)),radius=Math.min(16,otherWidth/2+1),bounds=[base-radius,base+radius];
   for(const sign of [-1,1])for(let i=q.i+sign;i>=0&&i<q.stations.length;i+=sign){const s=q.stations[i];if(Math.abs(s-base)>18)break;if(crossings.has(String(q.road.nodes[i]))){const k=sign<0?0:1;bounds[k]=sign<0?Math.min(bounds[k],s-1.05):Math.max(bounds[k],s+1.05);break;}}
   const ranges=out.get(q.road.id)??[];ranges.push(bounds);out.set(q.road.id,ranges);
  }
 }
 return out;
}
