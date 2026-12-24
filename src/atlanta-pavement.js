// OSM mapped footways and exact road edges form a shared render/physics mesh.
// No invented walkways on an unmapped street. Widths, curb height and ramps
// are modeled; mapped coordinates and the road surface determine attachment.
import {ShapeUtils,Vector2} from 'three';
import {HILL_PATH_STYLE,HILL_PAVEMENT_CONNECTORS,HILL_AUTHORED_STAIRS,hillPathAnchors,hillApproachHeight,hillPathProfile,hillBand,hillSitePolygons,hillPathEndpointJoins,hillShapeGrade} from './atlanta-hill-paving.js';
import {grade,offsetPolyline} from './atlanta-world-geometry.js';
import {bridgeSurfaceHeight} from './atlanta-bridge-geometry.js';
const EPS=1e-5,grid=12;
const xz=p=>[p[0],p[2]],mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const len=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const area=(a,b,c)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
const tri=(a,b,c)=>area(a,b,c)<0?[a,b,c]:[a,c,b];
const polygonArea=p=>Math.abs(p.reduce((s,v,i)=>s+v[0]*p[(i+1)%p.length][2]-v[2]*p[(i+1)%p.length][0],0))/2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const bounds=p=>[Math.min(...p.map(v=>v[0])),Math.min(...p.map(v=>v[2])),Math.max(...p.map(v=>v[0])),Math.max(...p.map(v=>v[2]))];
const intersects=(a,b)=>a[0]<b[2]-EPS&&a[2]>b[0]+EPS&&a[1]<b[3]-EPS&&a[3]>b[1]+EPS;
// Convex polygon difference via half-plane decomposition. Each fragment
// retains interpolated world elevation and shares its exact clipping edge.
function split(poly,a,b,sign){
 const inside=[],outside=[],d=p=>area(a,b,p)*sign;
 for(let i=0;i<poly.length;i++){
  const p=poly[i],q=poly[(i+1)%poly.length],u=d(p),v=d(q);
  (u>=-EPS?inside:outside).push(p);
  if((u>EPS&&v<-EPS)||(u<-EPS&&v>EPS)){const s=mix(p,q,u/(u-v));inside.push(s);outside.push(s);}
  else if(Math.abs(u)<=EPS&&v<-EPS)outside.push(p);
  else if(u<-EPS&&Math.abs(v)<=EPS){outside.push(q);}
 }
 return [inside,outside];
}
function subtract(poly,clip){
 let remain=poly;const fragments=[],sign=area(...clip)>0?1:-1;
 for(let i=0;i<3&&remain.length>=3;i++){
  const [inside,outside]=split(remain,clip[i],clip[(i+1)%3],sign);
  if(outside.length>=3&&polygonArea(outside)>EPS)fragments.push(outside);remain=inside;
 }
 // Merely touching a boundary requires no fragmentation.
 if(remain.length<3||polygonArea(remain)<EPS)return [poly];
 return fragments;
}
class Spatial{
 constructor(){this.cells=new Map();}
 add(item,b){item.box=b;for(let x=Math.floor(b[0]/grid);x<=Math.floor(b[2]/grid);x++)for(let z=Math.floor(b[1]/grid);z<=Math.floor(b[3]/grid);z++){const k=x+','+z;if(!this.cells.has(k))this.cells.set(k,[]);this.cells.get(k).push(item)}}
 query(b){const out=new Set();for(let x=Math.floor(b[0]/grid);x<=Math.floor(b[2]/grid);x++)for(let z=Math.floor(b[1]/grid);z<=Math.floor(b[3]/grid);z++)for(const item of this.cells.get(x+','+z)??[])out.add(item);return out}
}
const project=(a,b,x,z)=>{const dx=b[0]-a[0],dz=b[2]-a[2],d2=dx*dx+dz*dz,t=clamp(((x-a[0])*dx+(z-a[2])*dz)/Math.max(EPS,d2),0,1),p=mix(a,b,t);return {p,d:Math.hypot(x-p[0],z-p[2]),t};};
const isGroundPath=r=>grade(r.tags).layer===0&&(!r.tags.bridge||r.tags.bridge==='no')&&(!r.tags.tunnel||r.tags.tunnel==='no');
const isCrossing=r=>r.tags.crossing&&r.tags.crossing!=='no'||r.tags.footway==='crossing';
export function isRoadsidePiece(p){
 return !p.structure&&!p.tunnel&&p.layer===0&&(p.hillPromenade||p.junction||!(/motorway|_link/.test(p.highway))&&!(p.highway==='trunk'&&p.spec?.oneWay!==0)&&p.highway!=='service')&&(p.terrainGap??0)<2.2;
}
const groundRoad=p=>!p.structure&&!p.tunnel&&p.layer===0;
function edgeData(piece){
 if(piece.junction)return piece.boundaryEdges;
 const v=piece.vertices;return [[v.slice(0,3),v.slice(6,9)],[v.slice(3,6),v.slice(15,18)]];
}
const xyzKey=p=>p.map(v=>Math.round(v*1000)).join(',');
function sidewalkWidth(r){const ref=HILL_PATH_STYLE[String(r.osmWay??r.id)];if(ref)return ref.width;const tags=r.tags,m=/^\s*(\d+(?:\.\d+)?)\s*m?\s*$/.exec(tags.width??'');return m?clamp(+m[1],.8,4.5):tags.highway==='cycleway'?2.3:1.6;}
const terrainGround=(elev,x,z)=>(elev(x,z)??0)-.85;
export function sampleDistrictGround(elev,cx,cz,radius,spacing=10,offset=-.85){
 const x0=cx-radius,z0=cz-radius;
 return (x,z)=>{
  const ix=Math.floor((x-x0)/spacing),iz=Math.floor((z-z0)/spacing),u=(x-x0)/spacing-ix,v=(z-z0)/spacing-iz;
  const a=(elev(x0+ix*spacing,z0+iz*spacing)??-20)+offset,b=(elev(x0+(ix+1)*spacing,z0+iz*spacing)??-20)+offset,c=(elev(x0+ix*spacing,z0+(iz+1)*spacing)??-20)+offset,d=(elev(x0+(ix+1)*spacing,z0+(iz+1)*spacing)??-20)+offset;
  return u+v<=1?a*(1-u-v)+b*u+c*v:b*(1-v)+c*(1-u)+d*(u+v-1);
 };
}
function pathSamples(r,spacing=1.5){
 const p=[];
 for(let i=0;i<r.points.length;i++){
  const q=r.points[i];if(i===0){p.push(q);continue;}const a=r.points[i-1],l=Math.hypot(q[0]-a[0],q[1]-a[1]);if(l<EPS)continue;
  for(let j=1,n=Math.ceil(l/spacing);j<=n;j++)p.push(mix(a,q,j/n));
 }return p;
}
export function buildAtlantaPavements(pieces,paths,elev,{groundAt=(x,z)=>terrainGround(elev,x,z),reservedMeshes=[]}={}){
 const occupied=new Spatial(),roadEdges=new Spatial(),sidePaths=new Spatial(),ramps=new Spatial(),edges=[],nodes=new Map();
 const sidewalk=[],curb=[],verge=[],walkway=[],bridgeWalkway=[],brickWalkway=[],concreteWalkway=[],stairWalls=[],sitePlant=[],siteBorder=[],promenadeVerge=[],siteSeam=[],stats={matchedEdges:0,sidewalkTriangles:0,clippedPieces:0,hillStairFlights:0,hillRisers:0,hillSitePolygons:0,hillSeams:0};
 const track=(idx,p)=>idx.add({p},bounds(p));
 // Ordinary road footprints are authoritative. Exclude distinct grade levels.
 for(const p of pieces)if(groundRoad(p))for(let i=0;i<p.vertices.length;i+=9){const t=[p.vertices.slice(i,i+3),p.vertices.slice(i+3,i+6),p.vertices.slice(i+6,i+9)];if(Math.abs(area(...t))>EPS)track(occupied,t);}
 // Explicit reference-modeled frontage/driveway meshes take priority.
 // Use their real triangles (not a brittle special-site bounding rectangle).
 for(const mesh of reservedMeshes)if(mesh)for(let i=0;i<mesh.indices.length;i+=3){
  const t=[0,1,2].map(j=>Array.from(mesh.vertices.slice(mesh.indices[i+j]*3,mesh.indices[i+j]*3+3)));
  if(Math.abs(area(...t))>EPS)track(occupied,t);
 }
 const pathsGround=paths.filter(isGroundPath);
 for(const r of pathsGround){
  const crossing=isCrossing(r);
  for(let i=1;i<r.points.length;i++){const a=[r.points[i-1][0],0,r.points[i-1][1]],b=[r.points[i][0],0,r.points[i][1]],l=len(a,b);if(l<EPS)continue;
   if(!crossing&&r.tags.highway!=='steps'&&!HILL_PAVEMENT_CONNECTORS.has(String(r.osmWay??r.id)))sidePaths.add({a,b,width:sidewalkWidth(r),path:r.id},bounds([a,b]));else if(crossing){const box=bounds([a,b]);ramps.add({a,b},[box[0]-2.5,box[1]-2.5,box[2]+2.5,box[3]+2.5]);}
  }
 }
 for(const p of pieces)if(isRoadsidePiece(p)){
  for(const [a,b] of edgeData(p)){const l=len(a,b);if(l<EPS)continue;
   const tangent=[(b[0]-a[0])/l,(b[2]-a[2])/l],mid=mix(a,b,.5),out=[-tangent[1],tangent[0]];
   if(out[0]*(mid[0]-p.centre[0])+out[1]*(mid[2]-p.centre[1])<0){out[0]*=-1;out[1]*=-1}
   const e={a,b,out,tangent,piece:p};edges.push(e);roadEdges.add(e,bounds([a,b]));for(const v of [a,b]){const k=xyzKey(v);if(!nodes.has(k))nodes.set(k,[]);nodes.get(k).push(e);}
  }
 }
 const matched=(v,out,tangent)=>{
  let best=null;
  for(const s of sidePaths.query([v[0]-4.2,v[2]-4.2,v[0]+4.2,v[2]+4.2])){
   const q=project(s.a,s.b,v[0],v[2]);if(q.d>4.2)continue;
   const dx=q.p[0]-v[0],dz=q.p[2]-v[2],outward=dx*out[0]+dz*out[1],sl=len(s.a,s.b),alignment=Math.abs(((s.b[0]-s.a[0])*tangent[0]+(s.b[2]-s.a[2])*tangent[1])/sl);
   if(outward<-.35||alignment<.72||Math.abs(dx*tangent[0]+dz*tangent[1])>1.7)continue;
   const score=q.d+(1-alignment)*2;if(!best||score<best.score)best={width:clamp(outward+s.width/2,1.25,4.9),score,path:s.path};
  }
  return best;
 };
 const rampFactor=(x,z)=>{let d=Infinity;for(const r of ramps.query([x-.01,z-.01,x+.01,z+.01]))d=Math.min(d,project(r.a,r.b,x,z).d);return clamp((d-.85)/1.35,0,1);};
 const cache=new Map();
 const sample=(v,e,isEnd=false)=>{
  const k=xyzKey(v);if(isEnd&&cache.has(k))return cache.get(k);
  const incident=isEnd?nodes.get(k)??[e]:[e];
  let out=e.out;
  if(incident.length===2){const [u,w]=incident.map(x=>x.out),l=Math.hypot(u[0]+w[0],u[1]+w[1]);if(l>.35){const n=[(u[0]+w[0])/l,(u[1]+w[1])/l],d=Math.max(.7,n[0]*out[0]+n[1]*out[1]);out=[n[0]/d,n[1]/d]}}
  const candidates=incident.map(s=>matched(v,s.out,s.tangent)).filter(Boolean).sort((a,b)=>a.score-b.score),m=candidates[0],h=m?.width&&!incident.some(q=>q.piece.hillPromenade)? .12*rampFactor(v[0],v[2]):0;
  const curbWidth=m?.width? .13:0,walkWidth=m?.width??0,pt=(d,y)=>[v[0]+out[0]*d,y,v[2]+out[1]*d];
  const c=pt(curbWidth,v[1]+h),outer=pt(walkWidth,v[1]+h-.015*(m?1:0));
  const rise=Math.abs(outer[1]-groundAt(outer[0],outer[2])),width=clamp(rise*2.3,.7,3.2);
  const toe=pt(walkWidth+width,0);toe[1]=groundAt(toe[0],toe[2])+.008;
  const row={road:v,curb:c,outer,toe,mapped:!!m,h,material:m&&HILL_PATH_STYLE[String(m.path)]?.material};
  if(isEnd)cache.set(k,row);return row;
 };
 const emit=(dest,t,block=occupied,register=true)=>{
  if(Math.abs(area(...t))<EPS)return;let polys=[t];const box=bounds(t);
  for(const item of block.query(box)){if(!intersects(box,item.box))continue;polys=polys.flatMap(p=>intersects(bounds(p),item.box)?subtract(p,item.p):[p]);if(!polys.length)break;}
  if(polys.length!==1||polys[0]!==t)stats.clippedPieces++;
  for(const p of polys)for(let i=1;i<p.length-1;i++){const q=tri(p[0],p[i],p[i+1]);if(Math.abs(area(...q))<EPS)continue;dest.push(...q.flat());if(register)track(occupied,q);}
 };
 const quad=(dest,a,b,c,d)=>{emit(dest,tri(a,b,c));emit(dest,tri(c,b,d));};
 const toeRows=[];
 for(const e of edges){
  // A mapped sidewalk has enough local samples to follow curb ramps, while
  // the bare graded shoulder is just a continuous road-edge strip.
  const first=sample(e.a,e,true),last=sample(e.b,e,true),mid=sample(mix(e.a,e.b,.5),e);
  const smooth=[first,last,mid].every(v=>v.mapped===first.mapped&&Math.abs(v.h-first.h)<.004&&Math.abs(len(v.road,v.outer)-len(first.road,first.outer))<.12);
  const n=smooth?1:Math.ceil(len(e.a,e.b)/1.5),rows=[first];for(let i=1;i<n;i++)rows.push(sample(mix(e.a,e.b,i/n),e));rows.push(last);
  for(let i=1;i<rows.length;i++){const a=rows[i-1],b=rows[i];if(a.mapped||b.mapped){stats.matchedEdges++;quad(curb,a.road,b.road,a.curb,b.curb);quad(a.material==='brick'&&b.material==='brick'?brickWalkway:sidewalk,a.curb,b.curb,a.outer,b.outer);}toeRows.push([a,b,e.piece.hillPromenade]);}
 }
 // Remaining mapped paths keep their source centerline. Exact clipping
 // prevents a footway from painting over the road or sitting on top of a
 // previously generated sidewalk. Bridge paths retain their mapped deck.
 const structures=pieces.filter(p=>p.structure);
 const nearRoad=(x,z)=>{let best=null;for(const e of roadEdges.query([x-4,z-4,x+4,z+4])){const q=project(e.a,e.b,x,z);if(q.d<=4&&(!best||q.d<best.d))best={...q,e};}return best;};
 const anchors=hillPathAnchors(paths),hill=paths.some(r=>String(r.osmWay??r.id)==='240798169');
 const liftBase=(x,z)=>{const ground=groundAt(x,z)+.04,q=nearRoad(x,z);if(!q)return ground;const target=q.p[1]+(q.e.piece.hillPromenade?0:.12*rampFactor(x,z)),weight=clamp((4-q.d)/2.5,0,1);return ground+(target-ground)*weight;};
 const liftHill=(x,z)=>{const h=hillApproachHeight(x,z,liftBase(x,z),anchors),r=nearRoad(x,z);if(!r?.e.piece.hillPromenade)return h;
  const t=clamp(r.d/.85,0,1);return r.p[1]+(h-r.p[1])*t;};
 const pathJoins=hillPathEndpointJoins(paths);
 const emitPath=(r,onlyStairs=false)=>{
  const id=String(r.osmWay??r.id),style=HILL_PATH_STYLE[id],width=sidewalkWidth(r);
  if(HILL_AUTHORED_STAIRS.has(id))return;
  const prof=style?hillPathProfile(r,isCrossing(r)?1.5:3.5):null,points=prof?.points??pathSamples(r,isCrossing(r)?1.5:3.5);if(points.length<2||onlyStairs&&!prof?.run)return;
  const a=offsetPolyline(points,-1),b=offsetPolyline(points,1);if(a.length!==b.length||a.length!==points.length)return;
  for(let i=0;i<points.length;i++){const point=points[i],s=prof?.station[i]??0,w=style?.startWidth?width+(style.startWidth-width)*clamp(1-s/4,0,1):width;for(const rows of [a,b])rows[i]=[point[0]+(rows[i][0]-point[0])*w/2,point[1]+(rows[i][1]-point[1])*w/2];}
  const j0=pathJoins.get(String(r.id)+':start'),j1=pathJoins.get(String(r.id)+':end');
  if(j0)[a[0],b[0]]=j0;if(j1)[a[a.length-1],b[b.length-1]]=j1;
  if(!isGroundPath(r)){
   if(onlyStairs)return;
   const lift=([x,z])=>[x,(bridgeSurfaceHeight(structures,x,z,r.tags)??elev(x,z)??0)+.04,z];
   for(let i=1;i<a.length;i++){const l0=lift(a[i-1]),r0=lift(b[i-1]),l1=lift(a[i]),r1=lift(b[i]);bridgeWalkway.push(...tri(l0,r0,l1).flat(),...tri(l1,r0,r1).flat());}
   return;
  }
  // Stair ends are exactly level with their landings. The local correction
  // fades into the underlying measured district, without changing building
  // anchors or any road/terrain elevations.
  const run=prof?.run;
  if(run&&onlyStairs)stats.hillStairFlights++;
  const lift=(p,s,center)=>{const x=p[0],z=p[1];let y=style||hill?liftHill(x,z):liftBase(x,z);
   const endpoint=anchors.find(a=>Math.hypot(a[0]-center[0],a[1]-center[1])<.025);if(endpoint&&(style||hill))y=endpoint[2];
   if(run){if(Math.abs(s-run.s0)<1e-5)y=run.y0;else if(Math.abs(s-run.s1)<1e-5)y=run.y1;}
   return [x,y,z];};
  const flat=(p,h)=>[p[0],h,p[1]];
  for(let i=1;i<a.length;i++){
   const s0=prof?.station[i-1]??0,s1=prof?.station[i]??0,mid=(s0+s1)/2;
   if(run&&mid>=run.s0&&mid<run.s1){
    if(!onlyStairs)continue;
    const n=Math.min(run.count-1,Math.floor((mid-run.s0)/run.tread)),u=run.y0+n*run.rise,v=u+run.rise;
    const l0=flat(a[i-1],u),r0=flat(b[i-1],u),l1=flat(a[i],u),r1=flat(b[i],u),l2=flat(a[i],v),r2=flat(b[i],v);
    const before=concreteWalkway.length;quad(concreteWalkway,l0,r0,l1,r1);
    if(concreteWalkway.length>before){stairWalls.push(...l1,...r1,...l2,...l2,...r1,...r2);stats.hillRisers++;}
   }else{
    if(onlyStairs)continue;
    const dest=style?.material==='brick'||style?.bands&&hillBand(mid)?brickWalkway:style?.material==='concrete'?concreteWalkway:walkway;
    quad(dest,lift(a[i-1],s0,points[i-1]),lift(b[i-1],s0,points[i-1]),lift(a[i],s1,points[i]),lift(b[i],s1,points[i]));
   }
  }
 };
 // Stair treads take precedence over the surrounding landings so an apron
 // cannot erase the last riser or leave a floating fragment over a flight.
 for(const r of paths)if(HILL_PATH_STYLE[String(r.osmWay??r.id)])emitPath(r,true);
 // Site polygons follow measured stair treads, then take priority over ordinary ribbons. Holes and the
 // four planted lobes remain off the paved radial paths.
 if(hill)for(const shape of hillSitePolygons()){
  const dest=shape.kind==='brick'?brickWalkway:shape.kind==='plant'?sitePlant:shape.kind==='border'?siteBorder:concreteWalkway;
  const outer=shape.outer.map(p=>new Vector2(...p)),holes=shape.holes.map(h=>h.map(p=>new Vector2(...p))),verts=[...shape.outer,...shape.holes.flat()];
  const elevAt=p=>[p[0],hillShapeGrade(shape,p[0],p[1],liftHill(p[0],p[1])+(shape.kind==='border'?.065:.018)),p[1]];
  // Exact shared ring vertices and original triangulated material patches.
  for(const ids of ShapeUtils.triangulateShape(outer,holes)){
   const t=tri(...ids.map(i=>elevAt(verts[i])));emit(dest,t);
  }
  stats.hillSitePolygons++;
 }
 for(const r of paths)emitPath(r);
 // Lowest priority apron fills the artificial terrain-road offset where no
 // actual sidewalk/path is present. Shared exact endpoints eliminate cracks.
 for(const [a,b,hillPromenade] of toeRows)quad(hillPromenade?promenadeVerge:verge,a.outer,b.outer,a.toe,b.toe);
 // The exact clipped road/path triangles meet a piecewise-linear ground
 // mesh. Where their *exposed* edge differs in grade, create an actual
 // sloped, wheel-supporting verge to the sampled ground. This is not a
 // painted cover or a substitute pavement: endpoints share the real edge,
 // toes sit on the exact underlying terrain, and all overlaps are clipped.
 if(hill){
  const inside=(p,x,z)=>{const q=[x,0,z],d=area(p[0],p[1],p[2]);if(Math.abs(d)<EPS)return false;return area(q,p[1],p[2])/d>=-1e-4&&area(p[0],q,p[2])/d>=-1e-4&&area(p[0],p[1],q)/d>=-1e-4;};
  const covered=(x,z)=>{for(const t of occupied.query([x-.01,z-.01,x+.01,z+.01]))if(inside(t.p,x,z))return true;return false;};
  // Bound work to the audited pedestrian core, not all city paths.
  const active=(x,z)=>x>=-742&&x<=-600&&z>=-2645&&z<=-2468;
  for(const batch of [brickWalkway,concreteWalkway,sitePlant,siteBorder,walkway]){
   for(let i=0;i<batch.length;i+=9){
    const t=[batch.slice(i,i+3),batch.slice(i+3,i+6),batch.slice(i+6,i+9)];
    for(let j=0;j<3;j++){
     const a=t[j],b=t[(j+1)%3],c=t[(j+2)%3],l=len(a,b);if(l<.025)continue;
     const m=mix(a,b,.5);if(!active(m[0],m[2]))continue;
     let nx=-(b[2]-a[2])/l,nz=(b[0]-a[0])/l;
     if(nx*(c[0]-m[0])+nz*(c[2]-m[2])>0){nx*=-1;nz*=-1;}
     for(let u=0,n=Math.ceil(l/.7);u<n;u++){
      const p=mix(a,b,u/n),q=mix(a,b,(u+1)/n),mid=mix(p,q,.5),x=mid[0],z=mid[2];
      // The actual authored building-stair toe and doorway are already
      // matched to the landing; do not excavate into the building footprint.
      if(nz<-.5&&(x>-690.7&&x<-683.2&&Math.abs(z+2570.93)<.23||x>-651.4&&x<-643.9&&Math.abs(z+2575.68)<.23))continue;
      if(covered(x+nx*.035,z+nz*.035))continue;
      const dh=Math.max(Math.abs(p[1]-groundAt(p[0],p[2])),Math.abs(q[1]-groundAt(q[0],q[2])));
      if(dh<.018)continue;
      const toe=v=>{const width=clamp(Math.abs(v[1]-groundAt(v[0],v[2]))*1.65,.14,1.65),px=v[0]+nx*width,pz=v[2]+nz*width;return [px,groundAt(px,pz)+.008,pz];};
      const before=siteSeam.length;quad(siteSeam,p,q,toe(p),toe(q));
      if(siteSeam.length>before)stats.hillSeams++;
     }
    }
   }
  }
 }
 stats.sidewalkTriangles=sidewalk.length/9;
 const batches=[sidewalk,curb,verge,promenadeVerge,walkway,brickWalkway,concreteWalkway,stairWalls,sitePlant,siteBorder,siteSeam],vertices=new Float32Array(batches.reduce((s,p)=>s+p.length,0));let i=0;for(const p of batches){vertices.set(p,i);i+=p.length;}
 return {sidewalk:new Float32Array(sidewalk),curb:new Float32Array(curb),walkway:new Float32Array(walkway),verge:new Float32Array(verge),bridgeWalkway:new Float32Array(bridgeWalkway),brickWalkway:new Float32Array(brickWalkway),concreteWalkway:new Float32Array(concreteWalkway),stairWalls:new Float32Array(stairWalls),sitePlant:new Float32Array(sitePlant),siteBorder:new Float32Array(siteBorder),siteSeam:new Float32Array(siteSeam),promenadeVerge:new Float32Array(promenadeVerge),promenadeRoad:new Float32Array(pieces.filter(p=>p.hillPromenade).flatMap(p=>p.vertices)),stats,physical:{vertices,indices:Uint32Array.from({length:vertices.length/3},(_,i)=>i)}};
}

// Cut only the portions of the existing ground that would otherwise sit on
// top of the surveyed/modelled paved surfaces. This avoids masking terrace
// stair treads with interpolated terrain or vegetation. Bridge walkways are
// intentionally excluded: the surface beneath an elevated bridge remains.
export function createPavementTerrainClipper(pavement,{west=-808,east=-586,north=-2750,south=-2450}={}){
 const index=new Spatial(),site=[west,north,east,south],types=['sidewalk','walkway','brickWalkway','concreteWalkway','stairWalls','siteBorder','sitePlant','curb','promenadeRoad','promenadeVerge','siteSeam'];
 for(const type of types){const a=pavement?.[type]??[];for(let i=0;i+8<a.length;i+=9){const p=[Array.from(a.slice(i,i+3)),Array.from(a.slice(i+3,i+6)),Array.from(a.slice(i+6,i+9))],box=bounds(p);if(Math.abs(area(...p))<EPS||!intersects(box,site))continue;index.add({p,minY:Math.min(...p.map(q=>q[1]))},box);}}
 return function clipMesh(mesh){
  const {vertices:v,indices:idx}=mesh,out=[],indices=[],uv=[],cache=new Map();let cuts=0;
  const vertex=p=>{const k=xyzKey(p);let i=cache.get(k);if(i===undefined){i=out.length/3;cache.set(k,i);out.push(...p);uv.push(p[0]/5,p[2]/5);}return i;};
  for(let i=0;i<idx.length;i+=3){const tri0=[idx[i],idx[i+1],idx[i+2]].map(j=>[v[j*3],v[j*3+1],v[j*3+2]]),box=bounds(tri0);let polys=[tri0];
   if(intersects(box,site)){const height=Math.max(...tri0.map(p=>p[1]));
    for(const other of index.query(box)){if(height<other.minY-.025||!intersects(box,other.box))continue;const next=[];for(const p of polys){const before=polygonArea(p),parts=subtract(p,other.p);if(parts.reduce((s,x)=>s+polygonArea(x),0)<before-EPS)cuts++;next.push(...parts);}polys=next;if(!polys.length)break;}
   }
   for(const p of polys)for(let j=1;j+1<p.length;j++){if(Math.abs(area(p[0],p[j],p[j+1]))<EPS)continue;indices.push(vertex(p[0]),vertex(p[j]),vertex(p[j+1]));}
  }
  return cuts?{vertices:new Float32Array(out),indices:new Uint32Array(indices),uv:new Float32Array(uv),terrainCuts:cuts}:mesh;
 };
}
