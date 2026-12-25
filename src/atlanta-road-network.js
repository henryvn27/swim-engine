import {measuredRoadProfile} from './atlanta-measured-road-grade.js';
import {pcmRoadBaseElevation} from './atlanta-pcm-site.js';
import {HILL_PROMENADE_WIDTH} from './atlanta-hill-paving.js';
import {laneSpec,grade,offsetPolyline} from './atlanta-world-geometry.js';
import {joinRoadJunctions} from './atlanta-road-junctions.js';
import {buildLaneLayouts,laneLayoutAt} from './atlanta-lane-layout.js';
import {isVarsityServiceWay,regradeVarsityServicePieces} from './atlanta-varsity-site.js';
// Coarse public roadway/deck measurements from county's 2024 aerial. Use
// only where source width/lane count is absent; preserve current OSM direction.
const publicBridgeWidths=Object.freeze({
 '40868318':{road:19,deck:24,lanes:4},
 '1051353373':{road:19,deck:25,lanes:4},
 '1528183216':{road:20,deck:25,lanes:4}
});
const hillRoads=roads=>roads.map(r=>{
 const id=String(r.osmWay??r.id),width=HILL_PROMENADE_WIDTH[id],bridge=publicBridgeWidths[id];
 if(bridge)return {...r,tags:{...r.tags,...(!r.tags.width?{swimReferenceWidth:bridge.road}:{}),...(!r.tags.lanes&&!r.tags['lanes:forward']&&!r.tags['lanes:backward']?{swimReferenceLanes:bridge.lanes}:{}),swimReferenceDeckWidth:bridge.deck}};
 return width&&!r.tags.width?{...r,tags:{...r.tags,swimReferenceWidth:width}}:r;
});
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const key=(x,z,s)=>Math.floor(x/s)+','+Math.floor(z/s);
const mix=(a,b,t)=>a+(b-a)*t;
const xy=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)];
class Heap{
 constructor(){this.a=[]}
 push(v){let i=this.a.length;this.a.push(v);while(i){let p=(i-1)>>1;if(this.a[p].cost<=v.cost)break;this.a[i]=this.a[p];i=p;this.a[i]=v}}
 pop(){if(!this.a.length)return null;const top=this.a[0],v=this.a.pop();if(this.a.length){let i=0;this.a[0]=v;while(2*i+1<this.a.length){let j=2*i+1;if(j+1<this.a.length&&this.a[j+1].cost<this.a[j].cost)j++;if(this.a[j].cost>=v.cost)break;this.a[i]=this.a[j];i=j;this.a[i]=v}}return top}
}
const namedFifth=r=>r.tags.name==='Fifth Street Northwest'&&r.points.some(p=>p[0]<-290&&p[0]>-460&&Math.abs(p[1]+3085)<25);
// GDOT/ARCADIS published physical dimensions, not surveyed height.
// 256'6" x 223'3", roadway 48', 74" concrete bulb tee + approximate slab.
export const FIFTH_STREET_DIMENSIONS=Object.freeze({length:78.1812,width:68.0466,roadway:14.6304,depth:2.08,span1:41.7576,span2:36.4236});
const hasBridge=r=>r.tags.bridge&&r.tags.bridge!=='no';
const hasTunnel=r=>r.tags.tunnel&&r.tags.tunnel!=='no';
const relativeLayer=r=>{const g=grade(r.tags).layer;return g===0?hasBridge(r)?1:hasTunnel(r)?-1:0:g};
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
function intersect(a,b){
 const p=a.a,q=b.a,r=[a.b[0]-p[0],a.b[1]-p[1]],s=[b.b[0]-q[0],b.b[1]-q[1]],det=cross(r,s);
 if(Math.abs(det)<1e-6)return null;
 const qp=[q[0]-p[0],q[1]-p[1]],t=cross(qp,s)/det,u=cross(qp,r)/det;
 if(t<0||t>1||u<0||u>1)return null;
 // Shared source nodes are connections, not grade separated crossings.
 const node=(seg,f)=>f<1e-6?seg.na:f>1-1e-6?seg.nb:null;
 if(node(a,t)&&node(a,t)===node(b,u))return null;
 return {t,u,point:xy(p,a.b,t),sin:Math.abs(det)/(a.len*b.len)};
}
function segTiles(s,step=64){
 const out=[];for(let x=Math.floor(Math.min(s.a[0],s.b[0])/step);x<=Math.floor(Math.max(s.a[0],s.b[0])/step);x++)for(let z=Math.floor(Math.min(s.a[1],s.b[1])/step);z<=Math.floor(Math.max(s.a[1],s.b[1])/step);z++)out.push(x+','+z);
 return out;
}
function prepare(roads,paths=[]){
 const byRoad=new Map(),segments=[],bucket=new Map();
 for(const r of roads){
  const segs=[];let station=0;
  for(let i=1;i<r.points.length;i++){
   const a=r.points[i-1],b=r.points[i],len=dist(a,b);
   if(len<.01){station+=len;continue}
   const seg={id:segments.length,road:r,i:i-1,a,b,na:r.nodes[i-1],nb:r.nodes[i],len,station,layer:relativeLayer(r),cuts:[0,1]};
   segments.push(seg);segs.push(seg);station+=len;
   for(const k of segTiles(seg)){if(!bucket.has(k))bucket.set(k,[]);bucket.get(k).push(seg)}
  }
  byRoad.set(r.id,{r,segs,length:station,spans:[]});
 }
 const bridgePaths=[];
 for(const r of paths)if(hasBridge(r)||Number(r.tags.layer)>0)for(let i=1;i<r.points.length;i++){
  const a=r.points[i-1],b=r.points[i],len=dist(a,b);if(len>.01)bridgePaths.push({a,b,len})
 }
 const hits=[],seen=new Set();
 for(const a of segments){
  if(a.layer===0)continue;
  for(const k of segTiles(a))for(const b of bucket.get(k)||[]){
   if(a.road.id===b.road.id||a.layer===b.layer)continue;
   const pair=a.id<b.id?a.id+':'+b.id:b.id+':'+a.id;
   if(seen.has(pair))continue;seen.add(pair);
   const hit=intersect(a,b);if(!hit)continue;
   // Very shallow angle overlaps are normally diverging/merging geometry;
   // an actual crossing must have meaningful transverse overlap.
   if(hit.sin<.15)continue;
   const [upper,lower,uf,lf]=a.layer>b.layer?[a,b,hit.t,hit.u]:[b,a,hit.u,hit.t];
   upper.cuts.push(uf);lower.cuts.push(lf);
   const width=laneSpec(lower.road.tags).width;
   const center=upper.station+upper.len*uf;
   const thickness=namedFifth(upper.road)?FIFTH_STREET_DIMENSIONS.depth:1.05;
   // GDOT design target; actual clearance unknown absent field measurement.
   const clearance=lower.road.tags.tunnel==='building_passage'?3.3:lower.road.tags.highway==='service'?4.0:/^(motorway|trunk)/.test(lower.road.tags.highway)?5.18:5.11;
   hits.push({upper,lower,uf,lf,center,point:hit.point,sin:hit.sin,clearance,thickness});
   byRoad.get(upper.road.id).spans.push({start:center-width/(2*hit.sin)-3,end:center+width/(2*hit.sin)+3,thickness,kind:namedFifth(upper.road)?'fifth-plaza':'bridge'});
  }
 }
 for(const info of byRoad.values()){
  const {r,segs,length}=info;
  if(hasBridge(r))info.spans.push({start:0,end:length,thickness:1.05,kind:'bridge'});
  const plaza=info.spans.filter(v=>v.kind==='fifth-plaza');
  if(plaza.length){
   const center=hits.filter(h=>h.upper.road.id===r.id).reduce((a,h)=>a+h.center,0)/hits.filter(h=>h.upper.road.id===r.id).length;
   info.spans=info.spans.filter(v=>v.kind!=='fifth-plaza');
   info.spans.push({start:center-FIFTH_STREET_DIMENSIONS.length/2,end:center+FIFTH_STREET_DIMENSIONS.length/2,thickness:FIFTH_STREET_DIMENSIONS.depth,kind:'fifth-plaza',width:FIFTH_STREET_DIMENSIONS.width});
  }
  info.spans.sort((a,b)=>a.start-b.start);
  const merged=[];
  for(const span of info.spans){
   const s={...span,start:Math.max(0,span.start),end:Math.min(length,span.end)};
   const a=merged.at(-1);
   if(a&&a.kind===s.kind&&s.start-a.end<7)a.end=Math.max(s.end,a.end);else merged.push(s);
  }
  // Preserve mapped side-walk/footway bridges at their real positions. Their
  // parallel centreline offsets supply a deck envelope rather than drawing
  // them as detached ribbons on bare earth below the roadway.
  for(const s of merged)if(s.kind!=='fifth-plaza'){
   const roadWidth=laneSpec(r.tags).width;
   if(r.tags.swimReferenceDeckWidth){s.width=Math.max(roadWidth+1.1,r.tags.swimReferenceDeckWidth);s.widthSource='public aerial envelope estimate';continue;}
   let half=roadWidth/2+.55;
   for(const roadSeg of segs){
    if(s.end<roadSeg.station||s.start>roadSeg.station+roadSeg.len)continue;
    const a=roadSeg.a,b=roadSeg.b,dx=b[0]-a[0],dz=b[1]-a[1];
    for(const path of bridgePaths){
     const px=(path.a[0]+path.b[0])/2,pz=(path.a[1]+path.b[1])/2;
     const along=((px-a[0])*dx+(pz-a[1])*dz)/(roadSeg.len*roadSeg.len);
     if(along<-.15||along>1.15)continue;
     const parallel=Math.abs((path.b[0]-path.a[0])*dx+(path.b[1]-path.a[1])*dz)/(roadSeg.len*path.len);
     if(parallel<.86)continue;
     const lateral=Math.abs((px-a[0])*dz-(pz-a[1])*dx)/roadSeg.len;
     if(lateral>roadWidth/2+12)continue;
     half=Math.max(half,lateral+1.25);
    }
   }
   if(half>roadWidth/2+.56){s.width=half*2;s.widthSource='mapped adjacent bridge path envelope'}
  }
  info.spans=merged;
  for(const seg of segs){
   // Sample deck profile across the actual span, not just endpoint elevations.
   for(const s of merged)if(s.end>=seg.station&&s.start<=seg.station+seg.len){
    for(const bound of [s.start,s.end])if(bound>seg.station&&bound<seg.station+seg.len)seg.cuts.push((bound-seg.station)/seg.len);
    for(let t=10;t<seg.len;t+=10)if(seg.station+t>s.start&&seg.station+t<s.end)seg.cuts.push(t/seg.len);
   }
  }
 }
 const sampleId=(seg,t)=>t<1e-7?seg.na:t>1-1e-7?seg.nb:'@'+seg.road.id+':'+seg.i+':'+Math.round(t*1e8);
 return {byRoad,hits,sampleId};
}
// Compatibility for numeric-profile callers without a terrain sampler.
function legacyProfiles(roads,maxRampGrade){
 const graph=new Map(),positive=new Map(),negative=new Map(),coords=new Map();
 const edge=(a,b,d)=>{if(!graph.has(a))graph.set(a,[]);graph.get(a).push({to:b,d})};
 for(const r of roads){const g=grade(r.tags).deckOffset;for(let i=0;i<r.nodes.length;i++){const id=r.nodes[i],p=r.points[i];coords.set(id,p);if(g>0)positive.set(id,Math.max(positive.get(id)||0,g));if(g<0)negative.set(id,Math.max(negative.get(id)||0,-g));if(i){const d=dist(r.points[i-1],p);edge(r.nodes[i-1],id,d);edge(id,r.nodes[i-1],d)}}}
 function spread(seeds){const best=new Map(seeds),q=new Heap();for(const [id,h] of best)q.push({id,cost:-h});for(let v;(v=q.pop());){const h=-v.cost;if(h<(best.get(v.id)||0)-1e-8)continue;for(const e of graph.get(v.id)||[]){const nh=h-maxRampGrade*e.d;if(nh>0&&nh>(best.get(e.to)||0)+1e-8){best.set(e.to,nh);q.push({id:e.to,cost:-nh})}}}return best}
 const up=spread(positive),down=spread(negative),offsets=new Map();for(const id of coords.keys()){const a=up.get(id)||0,b=down.get(id)||0;offsets.set(id,a>=b?a:-b)}
 return {offsets,coords};
}
// DEM is bare earth: use it as the lower-road baseline rather than subtracting
// an arbitrary layer offset. Raise only mapped higher spans sufficiently for
// clearance; a maximum-grade envelope propagates into connected approaches.
export function buildGradeProfiles(roads,{maxRampGrade=null,elevation=null,paths=[]}={}){
 roads=hillRoads(roads);
 if(!elevation)return legacyProfiles(roads,maxRampGrade??.06);
 maxRampGrade??=.045;
 const {byRoad,hits,sampleId}=prepare(roads,paths),base=new Map(),height=new Map(),coords=new Map(),graph=new Map(),samples=new Map();
 function add(id,p,road){coords.set(id,p);if(!base.has(id)){const h=pcmRoadBaseElevation(road,p,elevation);if(h!==null&&Number.isFinite(h)){base.set(id,h);height.set(id,h)}}}
 function edge(a,b,d){if(!graph.has(a))graph.set(a,[]);graph.get(a).push({to:b,d})}
 for(const info of byRoad.values()){
  const row=[];
  for(const seg of info.segs){
   const cuts=[...new Set(seg.cuts.map(t=>Math.round(t*1e8)/1e8))].sort((a,b)=>a-b);
   for(let j=0;j<cuts.length;j++){
    const t=cuts[j],id=sampleId(seg,t),p=xy(seg.a,seg.b,t);
    add(id,p,info.r);
    if(row.length&&row.at(-1).id===id)continue;
    if(row.length){const prev=row.at(-1),d=dist(prev.point,p);edge(prev.id,id,d);edge(id,prev.id,d)}
    row.push({id,point:p,station:seg.station+t*seg.len});
   }
  }
  samples.set(info.r.id,row);
 }
 const spread=seeds=>{
  const heap=new Heap();
  for(const [id,h] of seeds)if(base.has(id)&&h>(height.get(id)??-Infinity)+1e-6){height.set(id,h);heap.push({id,cost:-h})}
  for(let q;(q=heap.pop());){const h=-q.cost;if(h<height.get(q.id)-1e-6)continue;
   for(const e of graph.get(q.id)||[]){if(!base.has(e.to))continue;const nh=h-maxRampGrade*e.d;if(nh>height.get(e.to)+1e-6){height.set(e.to,nh);heap.push({id:e.to,cost:-nh})}}
  }
 };
 // Marked bridge over an unmapped obstruction/water gets a modest estimated
 // central rise, not a flat layer*height cliff at every original node.
 const genericSeeds=[];
 for(const info of byRoad.values())if(hasBridge(info.r)&&!hits.some(h=>h.upper.road.id===info.r.id)){
  const row=samples.get(info.r.id),mid=info.length/2;
  if(row.length){const best=row.reduce((a,b)=>Math.abs(a.station-mid)<Math.abs(b.station-mid)?a:b);const h=base.get(best.id);if(h!=null)genericSeeds.push([best.id,h+2.5+5*Math.max(0,relativeLayer(info.r)-1)])}
 }
 spread(genericSeeds);
 // Re-evaluate stacked crossings in grade order; ensure clearance over the
 // entire transverse lower road segment, including bridge slab thickness.
 const at=(row,s)=>{
  if(!row.length)return -Infinity;
  if(s<=row[0].station)return height.get(row[0].id)??-Infinity;
  for(let i=1;i<row.length;i++)if(s<=row[i].station){let a=row[i-1],b=row[i];return mix(height.get(a.id)??-Infinity,height.get(b.id)??-Infinity,(s-a.station)/Math.max(.001,b.station-a.station))}
  return height.get(row.at(-1).id)??-Infinity;
 };
 const maxLower=c=>{
  const row=samples.get(c.lower),a=c.lowerStations[0],b=c.lowerStations[1];
  return Math.max(at(row,a),at(row,b),...row.filter(v=>v.station>=a&&v.station<=b).map(v=>height.get(v.id)??-Infinity))
 };
 const apply=c=>{const required=maxLower(c)+c.clearance+c.thickness;if(Number.isFinite(required))spread(c.upperNodes.map(id=>[id,required]))};
 const constraints=[];
 for(const h of hits.sort((a,b)=>a.upper.layer-b.upper.layer)){
  const up=sampleId(h.upper,h.uf),lo=sampleId(h.lower,h.lf);if(!height.has(up)||!height.has(lo))continue;
  const upRow=samples.get(h.upper.road.id),loWidth=laneSpec(h.lower.road.tags).width,upWidth=byRoad.get(h.upper.road.id).spans.find(s=>h.center>=s.start&&h.center<=s.end)?.width??laneSpec(h.upper.road.tags).width+1;
  const half=loWidth/(2*h.sin)+.8,lowerCenter=h.lower.station+h.lower.len*h.lf,lowerHalf=upWidth/(2*h.sin)+.5;
  const left=upRow.filter(v=>v.station<h.center-half).at(-1),right=upRow.find(v=>v.station>h.center+half);
  const upperNodes=[...new Set([up,...upRow.filter(v=>v.station>=h.center-half&&v.station<=h.center+half).map(v=>v.id),...(left?[left.id]:[]),...(right?[right.id]:[])])];
  const c={upper:h.upper.road.id,lower:h.lower.road.id,upperNode:up,lowerNode:lo,upperNodes,lowerStations:[lowerCenter-lowerHalf,lowerCenter+lowerHalf],point:h.point,clearance:h.clearance,thickness:h.thickness};
  apply(c);constraints.push(c);
 }
 // Grade envelope also smooths sharp DEM dips/peaks within structural spans.
 // Only spans, not all urban hills, get the grade constrained smoothing.
 for(const info of byRoad.values())if(info.spans.length){
  const row=samples.get(info.r.id),inSpan=row.filter(v=>info.spans.some(s=>v.station>=s.start-.001&&v.station<=s.end+.001));
  const heapSeeds=[];
  for(const v of inSpan){if(!height.has(v.id))continue;const h=height.get(v.id);for(const e of graph.get(v.id)||[]){if(height.has(e.to)&&height.get(e.to)<h-maxRampGrade*e.d)heapSeeds.push([e.to,h-maxRampGrade*e.d])}}
  spread(heapSeeds);
 }
 // Reapply clearance if a lower bridge approach changed during smoothing.
 for(let i=0;i<2;i++)for(const c of constraints)apply(c);
 for(const c of constraints)c.estimatedClearance=Math.min(...c.upperNodes.map(id=>height.get(id)))-maxLower(c)-c.thickness;
 const offsets=new Map();for(const [id,h] of height)offsets.set(id,h-base.get(id));
 return {offsets,coords,height,samples,spans:new Map([...byRoad].map(([id,v])=>[id,v.spans])),crossings:constraints};
}
export function buildRoadSurfaces(roads,elevation,{tileSize=256,step=5,profiles=null,paths=[],controls=[],serviceJunctionNodes=null,reservedServiceWays=null}={}){
 roads=hillRoads(roads);
 const p=profiles??buildGradeProfiles(roads,{elevation,paths}),{offsets,coords}=p;
 const pieces=[],tiles=new Map(),laneLayouts=buildLaneLayouts(roads);
 const insert=(piece)=>{
  const idx=pieces.push(piece)-1, v=piece.vertices,xs=[],zs=[];
  for(let i=0;i<v.length;i+=3){xs.push(v[i]);zs.push(v[i+2])}
  for(let i=Math.floor(Math.min(...xs)/tileSize);i<=Math.floor(Math.max(...xs)/tileSize);i++)for(let j=Math.floor(Math.min(...zs)/tileSize);j<=Math.floor(Math.max(...zs)/tileSize);j++){
   const k=i+','+j;if(!tiles.has(k))tiles.set(k,[]);tiles.get(k).push(idx)
  }
 };
 for(const r of roads){
  if(r.points.length<2)continue;
  const spec=laneSpec(r.tags),{width}=spec;
  let station=0;
  const src=p.samples?.get(r.id)??r.points.map((point,i)=>{if(i)station+=dist(r.points[i-1],point);return {id:r.nodes[i],point,station}});
  const row=src.filter((v,i)=>i===0||dist(v.point,src[i-1].point)>1e-5);
  const points=row.map(v=>v.point),layout=laneLayouts.get(r.id),total=row.at(-1).station;
  let left=offsetPolyline(points,-width/2),right=offsetPolyline(points,width/2),layoutRows=null;
  if(layout){const leftUnit=offsetPolyline(points,-1),rightUnit=offsetPolyline(points,1);layoutRows=row.map(v=>laneLayoutAt(layout,v.station,total));
   const make=(side,units)=>points.map((q,i)=>{let normal=[units[i][0]-q[0],units[i][1]-q[1]],shared=i===0?layout.startNormal:i===points.length-1?layout.endNormal:null;
    if(shared)normal=side==='left'?shared.map(x=>-x):shared;
    return [q[0]+normal[0]*layoutRows[i][side],q[1]+normal[1]*layoutRows[i][side]];});
   left=make('left',leftUnit);right=make('right',rightUnit);
  }
  if(left.length!==row.length||right.length!==row.length)continue;
  const spans=p.spans?.get(r.id)??[];
  const heights=row.map(v=>p.height?.get(v.id)??((elevation(...v.point)??NaN)+(offsets.get(v.id)||0)));
  const slopes=heights.slice(1).map((h,j)=>(h-heights[j])/Math.max(.001,dist(row[j].point,row[j+1].point)));
  const tangent=i=>{
   if(i===0)return slopes[0]||0;if(i===row.length-1)return slopes.at(-1)||0;
   const a=slopes[i-1],b=slopes[i];if(!Number.isFinite(a)||!Number.isFinite(b)||a*b<=0)return 0;
   return 2*a*b/(a+b);
  };
  const segmentGrade=i=>{
   const a=row[i-1],b=row[i],len=dist(a.point,b.point),ha=heights[i-1],hb=heights[i];
   const smooth=p.height&&((offsets.get(a.id)||0)>.01||(offsets.get(b.id)||0)>.01||hasTunnel(r));
   const m0=tangent(i-1)*len,m1=tangent(i)*len;
   return u=>smooth?((2*u*u*u-3*u*u+1)*ha+(u*u*u-2*u*u+u)*m0+(-2*u*u*u+3*u*u)*hb+(u*u*u-u*u)*m1):mix(ha,hb,u);
  };
  const measured=spans.length?null:measuredRoadProfile(r,s=>{let i=1;while(i<row.length-1&&s>row[i].station)i++;return segmentGrade(i)(Math.max(0,Math.min(1,(s-row[i-1].station)/(row[i].station-row[i-1].station))));});
  for(let i=1;i<row.length;i++){
   const a=row[i-1],b=row[i],len=dist(a.point,b.point);if(len<.01)continue;
   const ha=heights[i-1],hb=heights[i];if(!Number.isFinite(ha)||!Number.isFinite(hb))continue;
   const heightAt=segmentGrade(i);
   const count=Math.ceil(len/((isVarsityServiceWay(r.osmWay)||measured?.intersects(a.station,b.station))?Math.min(step,1):step));
   for(let j=0;j<count;j++){
    const f=j/count,t=(j+1)/count,m=(f+t)/2,st=mix(a.station,b.station,m);
    const gradeAt=u=>{const base=heightAt(u);return measured?measured.evaluate(mix(a.station,b.station,u),base):base;};
    const point=(v,w,u)=>{const pos=xy(v,w,u);return [pos[0],gradeAt(u)+.06,pos[1]]};
    const l0=point(left[i-1],left[i],f),r0=point(right[i-1],right[i],f),l1=point(left[i-1],left[i],t),r1=point(right[i-1],right[i],t);
    const centre=xy(a.point,b.point,m),structure=spans.find(s=>st>=s.start-.001&&st<=s.end+.001);
    const layoutAt=u=>layoutRows?{left:mix(layoutRows[i-1].left,layoutRows[i].left,u),right:mix(layoutRows[i-1].right,layoutRows[i].right,u)}:null;
    const laneLayout=layout?{start:layoutAt(f),end:layoutAt(t),laneWidth:layout.step}:null;
    pieces.push({laneLayout,way:r.osmWay,roadId:r.id,tunnel:hasTunnel(r)||relativeLayer(r)<0,layer:relativeLayer(r),highway:r.tags.highway,spec,station:mix(a.station,b.station,f),length:len*(t-f),vertices:[...l0,...r0,...l1,...l1,...r0,...r1],centre,width,structure:structure??null,terrainGap:gradeAt(m)-(elevation(...centre)??gradeAt(m))});
   }
  }
 }
 regradeVarsityServicePieces(pieces,elevation);
 const joined=joinRoadJunctions(roads,pieces,controls,{serviceJunctionNodes,reservedServiceWays});pieces.length=0;tiles.clear();for(const piece of [...joined.pieces,...joined.junctions])insert(piece);
 function nearby(x,z,radius=128){const ids=new Set();for(let i=Math.floor((x-radius)/tileSize);i<=Math.floor((x+radius)/tileSize);i++)for(let j=Math.floor((z-radius)/tileSize);j<=Math.floor((z+radius)/tileSize);j++)for(const id of tiles.get(i+','+j)||[])ids.add(id);return [...ids].map(i=>pieces[i]).filter(p=>dist([x,z],p.centre)<=radius+p.width+step)}
 return {pieces,tiles,nearby,offsets,coords,tileSize,profiles:p,junctions:joined.junctions};
}
export function mergeSurfaceTriangles(pieces){
 const vertices=new Float32Array(pieces.reduce((sum,p)=>sum+p.vertices.length,0)),indices=Uint32Array.from({length:vertices.length/3},(_,i)=>i);
 let i=0;for(const p of pieces){vertices.set(p.vertices,i);i+=p.vertices.length}
 return {vertices,indices};
}
