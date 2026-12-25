import {EDGEWOOD_537_FORECOURT_RING,EDGEWOOD_537_WALK_JOIN_RING,EDGEWOOD_537_PLANT_BEDS,EDGEWOOD_537_SIDE_PADS,EDGEWOOD_537_BRICK_MARGINS,edgewood537BedSoil,edgewood537BedRim,edgewood537BedPlane,edgewood537ObservedHeight,edgewood537SupportsPoint,edgewood537GroundBlend,repairEdgewood537Pavement} from './atlanta-edgewood-537-forecourt.js';
import {parkingPolygonGeometry} from './atlanta-parking-surface.js';
import {weldMeasuredWalkBoundary} from './atlanta-measured-walk-seam.js';
import {campusWalkGround} from './atlanta-campus-walk-ground.js';
import {repairEdgewood489Pavement,edgewoodObservedLotHeight,edgewoodPavingDepth,EDGEWOOD_489_CORNER_WALK,reconcileEdgewood489Corner} from './atlanta-edgewood-lot.js';
import {finishViewWork} from './atlanta-view-work.js';
import {northPathWidth,northPathDetailed} from './atlanta-north-path-ground.js';
import {NORTH_PEDESTRIAN_BRIDGE_WAYS} from './atlanta-north-pedestrian-bridge.js';
// OSM mapped footways and exact road edges form a shared render/physics mesh.
// No invented walkways on an unmapped street. Widths, curb height and ramps
// are modeled; mapped coordinates and the road surface determine attachment.
import {ShapeUtils,Vector2} from 'three';
import {HILL_PATH_STYLE,HILL_PAVEMENT_CONNECTORS,HILL_AUTHORED_STAIRS,hillPathAnchors,hillApproachHeight,hillPathProfile,hillBand,hillSitePolygons,hillPathEndpointJoins,hillShapeGrade} from './atlanta-hill-paving.js';
import {grade,offsetPolyline} from './atlanta-world-geometry.js';
import {bridgeSurfaceHeight,bridgeDeckTopTriangles} from './atlanta-bridge-geometry.js';
import {createReviewedBridgeTopMask} from './atlanta-bridge-deck-mask.js';
import {PCM_PUBLIC_PAVING,pcmGradeObservation} from './atlanta-pcm-site.js';
import {planPcmPublicVerge} from './atlanta-pcm-verge.js';
import {PCM_PLANTED_BEDS,PCM_BED_TIP_PAVING,PCM_MOUTH_TIES,PCM_WEST_TERRACE_BANDS,PCM_WEST_FORE_EDGE,PCM_WEST_SLOPE_RING,insetPcmBed} from './atlanta-pcm-public-islands.js';
import {PCM_UPPER_LOTS} from './atlanta-pcm-grade-data.js';
import {edgewood541WalkTarget,edgewood541WalkHeight,EDGEWOOD_541_WALK_BOUNDS,EDGEWOOD_541_WALL_RING,EDGEWOOD_541_SIDE_BOUNDS,edgewood541SideGrade,EDGEWOOD_541_SHOULDER_BOUNDS,edgewood541ShoulderGrade} from './atlanta-edgewood-541-frontage.js';
import {cafeFrontageTriangles,cafeFrontageGrade} from './atlanta-edgewood-cafe-frontage.js';
import {edgewood525Grade,edgewood525Triangles,edgewood525WalkTarget} from './atlanta-edgewood-525-frontage.js';
import {pcmLowerApronGrade} from './atlanta-pcm-apron-grade.js';
import {buildSpring760Apron} from './atlanta-spring760-site.js';
const publicCommercialGrade=(x,z)=>cafeFrontageGrade(x,z)??edgewood525Grade(x,z);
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
// Keep the part of a source ribbon that lies on a verified supportive
// deck triangle. Interpolated height comes from that exact deck plane.
function intersection(poly,face){
 const sign=area(...face)>0?1:-1;
 for(let i=0;i<3&&poly.length>=3;i++)poly=split(poly,face[i],face[(i+1)%3],sign)[0];
 return poly.length>=3&&polygonArea(poly)>EPS?poly:[];
}
function heightOn(face,x,z){
 const [a,b,c]=face,p=[x,0,z],d=area(a,b,c);if(Math.abs(d)<EPS)return null;
 return (area(p,b,c)*a[1]+area(a,p,c)*b[1]+area(a,b,p)*c[1])/d;
}
class Spatial{
 constructor(){this.cells=new Map();}
 add(item,b){item.box=b;for(let x=Math.floor(b[0]/grid);x<=Math.floor(b[2]/grid);x++)for(let z=Math.floor(b[1]/grid);z<=Math.floor(b[3]/grid);z++){const k=x+','+z;if(!this.cells.has(k))this.cells.set(k,[]);this.cells.get(k).push(item)}}
 query(b){const out=new Set();for(let x=Math.floor(b[0]/grid);x<=Math.floor(b[2]/grid);x++)for(let z=Math.floor(b[1]/grid);z<=Math.floor(b[3]/grid);z++)for(const item of this.cells.get(x+','+z)??[])out.add(item);return out}
}
const project=(a,b,x,z)=>{const dx=b[0]-a[0],dz=b[2]-a[2],d2=dx*dx+dz*dz,t=clamp(((x-a[0])*dx+(z-a[2])*dz)/Math.max(EPS,d2),0,1),p=mix(a,b,t);return {p,d:Math.hypot(x-p[0],z-p[2]),t};};
const isGroundPath=r=>grade(r.tags).layer===0&&(!r.tags.bridge||r.tags.bridge==='no')&&(!r.tags.tunnel||r.tags.tunnel==='no');
const isCrossing=r=>r.tags.crossing&&r.tags.crossing!=='no'||r.tags.footway==='crossing';
// Public ground-level concrete apron around the Fox/Georgian Terrace block.
// These mapped ways were visibly raised on straight foundation walls; their
// road edges can use the same clipped graded transition as an ordinary street.
// Public PCM approach crossings: same existing road and mapped footway
// geometry, graded together without widening the road or creating access.
const pcmCrossingPath='1387080007',pcmCrossingRoads=new Set(['334574750','334574752']);
const midtownApronWays=new Set(['1218234743','1341948166','1342535128','1341948168']);
export function isRoadsidePiece(p){
 return !p.structure&&!p.tunnel&&p.layer===0&&(p.hillMeasuredService||p.hillPromenade||p.junction||!(/motorway|_link/.test(p.highway))&&!(p.highway==='trunk'&&p.spec?.oneWay!==0)&&(p.highway!=='service'||midtownApronWays.has(String(p.way))))&&(p.terrainGap??0)<2.2;
}
// Exact ordinary public sidewalk and marked crossing ways belonging to the
// reviewed Centennial/Andrew Young elevated junction. Other bridges keep
// existing behavior until their own deck envelopes have been verified.
const reviewedElevatedPaths=new Set(['762954546','1047000873','1047000874','1047000875','1051353372','1388652524','1388652525','1388652526','1388652527','1391827908']);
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
const detailedMidtown=(x,z)=>x>=85&&x<=350&&z>=-2840&&z<=-2575;
const pcmPublicApproach=(x,z)=>x>=1977.4&&x<=2008&&z>=-2526&&z<=-2506;
const museumPublicApproach=(x,z)=>x>=1436&&x<=1506&&z>=-773&&z<=-722&&(z<=-746.4||x<=1463.5);
const edgewoodPublicApproach=(x,z)=>x>=1457.5&&x<=1505.5&&z>=-637.5&&z<=-618;
const campusDetailed=(x,z)=>(campusWalkGround(x,z)?.w??0)>.8;
const detailedPath=(x,z)=>northPathDetailed(x,z)||detailedMidtown(x,z)||pcmPublicApproach(x,z)||museumPublicApproach(x,z)||edgewoodPublicApproach(x,z);
function pathSamples(r,spacing=1.5){
 const p=[];
 for(let i=0;i<r.points.length;i++){
  const q=r.points[i];if(i===0){p.push(q);continue;}const a=r.points[i-1],l=Math.hypot(q[0]-a[0],q[1]-a[1]);if(l<EPS)continue;
  const local=detailedPath(...a)||detailedPath(...q)||detailedPath((a[0]+q[0])/2,(a[1]+q[1])/2)||campusDetailed(...a)||campusDetailed(...q)||campusDetailed((a[0]+q[0])/2,(a[1]+q[1])/2),step=local?Math.min(spacing,.7):spacing;
  for(let j=1,n=Math.ceil(l/step);j<=n;j++)p.push(mix(a,q,j/n));
 }return p;
}
export function buildAtlantaPavements(pieces,paths,elev,{groundAt=(x,z)=>terrainGround(elev,x,z),reservedMeshes=[],edgewood489Ground=null,edgewood537Ground=null,prior541GroundAt=null}={}){
 const occupied=new Spatial(),roadEdges=new Spatial(),crossingRoadEdges=new Spatial(),sidePaths=new Spatial(),ramps=new Spatial(),edges=[],nodes=new Map();
 const treePits=[],sidewalk=[],curb=[],verge=[],midtownAsphaltApron=[],pcmApproachApron=[],pcmPlant=[],pcmBedCurb=[],pcmTipAsphalt=[],pcmTipConcrete=[],pcmMouthConcrete=[],pcmTerraceLawn=[],pcmTerraceConcrete=[],pcmTerraceFaces=[],pcmTerraceHedge=[],pcmTerraceLower=[],pcmTerraceSlope=[],walkway=[],bridgeWalkway=[],brickWalkway=[],concreteWalkway=[],stairWalls=[],stairCheekTop=[],stairCheekWalls=[],sitePlant=[],siteBorder=[],promenadeVerge=[],siteSeam=[],pcmTurf=[],siteInterfaces=[],stats={matchedEdges:0,sidewalkTriangles:0,clippedPieces:0,elevatedRibbonClips:0,hillStairFlights:0,hillRisers:0,hillSitePolygons:0,hillSeams:0,pcmCrossingSeams:0,pcmRoadVergeStrips:0,pcmApproachApronTriangles:0,hillCheeks:0,hillInterfaces:0,circaTerraceRisers:0};
 const track=(idx,p,owner=null)=>idx.add({p,owner},bounds(p));
 const has541=paths.some(r=>String(r.osmWay??r.id)==='857688314')&&paths.some(r=>String(r.osmWay??r.id)==='1386577688');
 const wall541=EDGEWOOD_541_WALL_RING.map(([x,z])=>[x,0,z]),wall541Faces=[tri(wall541[0],wall541[1],wall541[2]),tri(wall541[0],wall541[2],wall541[3])],wall541Box=bounds(wall541);
 const [x0_541,z0_541,x1_541,z1_541]=EDGEWOOD_541_SIDE_BOUNDS,zone541=[[x0_541,0,z0_541],[x1_541,0,z0_541],[x1_541,0,z1_541],[x0_541,0,z1_541]],zone541Faces=[tri(zone541[0],zone541[1],zone541[2]),tri(zone541[0],zone541[2],zone541[3])],terminal541=[];
 const clip541Wall=polys=>{for(const mask of wall541Faces)polys=polys.flatMap(q=>subtract(q,mask));return polys;};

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
 // These service ribbons connect the mapped public crossing, but unlike
 // ordinary streets they do not justify automatic sidewalks on each edge.
 // Include their original edges only for the crossing's elevation solver.
 for(const p of pieces)if(groundRoad(p)&&!p.junction&&pcmCrossingRoads.has(String(p.way))){
  for(const [a,b] of edgeData(p))if(len(a,b)>EPS)crossingRoadEdges.add({a,b,piece:p},bounds([a,b]));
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
 const cache=new Map(),prior541Cache=new Map();
 const sample=(v,e,isEnd=false,prior541=false)=>{
  const samples=prior541?prior541Cache:cache,groundSampler=prior541&&prior541GroundAt?prior541GroundAt:groundAt,k=xyzKey(v);if(isEnd&&samples.has(k))return samples.get(k);
  const incident=isEnd?nodes.get(k)??[e]:[e];
  let out=e.out;
  if(incident.length===2){const [u,w]=incident.map(x=>x.out),l=Math.hypot(u[0]+w[0],u[1]+w[1]);if(l>.35){const n=[(u[0]+w[0])/l,(u[1]+w[1])/l],d=Math.max(.7,n[0]*out[0]+n[1]*out[1]);out=[n[0]/d,n[1]/d]}}
  const candidates=incident.map(s=>matched(v,s.out,s.tangent)).filter(Boolean).sort((a,b)=>a.score-b.score),m=candidates[0],h=m?.width&&!incident.some(q=>(q.piece.hillPromenade||q.piece.hillMeasuredService))? .12*rampFactor(v[0],v[2]):0;
  const curbWidth=m?.width? .13:0,walkWidth=m?.width??0,pt=(d,y)=>[v[0]+out[0]*d,y,v[2]+out[1]*d];
  const c=pt(curbWidth,v[1]+h),outer=pt(walkWidth,v[1]+h-.015*(m?1:0));
  // Mapped ordinary walks must meet their real emitted terrain, even where
  // the approximate road profile sits below a coarse terrain shoulder.
  // Do not change the original road, curb height, ramps or authored sites.
  const generic=!!m&&!HILL_PATH_STYLE[String(m.path)]&&!detailedPath(v[0],v[2])&&!incident.some(q=>q.piece.hillPromenade||q.piece.hillMeasuredService);
  if(generic)outer[1]=Math.max(outer[1],groundSampler(outer[0],outer[2])+.04);
  // In a directly measured lower public walk corridor, the outer
  // sidewalk edge follows the supported local ground even if the
  // curb follows a higher street grade. Leave the exact curb untouched.
  // The 0.45m bound is a simulator correction gate, not a survey norm.
  if(generic&&(campusWalkGround(outer[0],outer[2])?.w??0)>.8){const target=groundSampler(outer[0],outer[2])+.04;if(Math.abs(target-outer[1])<=.45)outer[1]=target;}
  const cafeOuter=publicCommercialGrade(outer[0],outer[2]),eastWalk=edgewood525WalkTarget(outer[0],outer[2]);if(m&&cafeOuter!=null)outer[1]=cafeOuter;else if(m&&eastWalk)outer[1]+=(eastWalk.h-outer[1])*eastWalk.w;
  const rise=Math.abs(outer[1]-groundSampler(outer[0],outer[2])),width=clamp(rise*2.3,.7,3.2);
  const toe=pt(walkWidth+width,0);toe[1]=groundSampler(toe[0],toe[2])+.008;
  // Preserve exact generic curb/road endpoints and existing horizontal
  // sidewalk/verge footprint. The former outer edge followed road crown
  // rather than the independently measured ground on this one lot side.
  // Regrade only endpoints with nearby source support; the local drape
  // below resolves finer triangles against the actual emitted land.
  const oldOuterY=outer[1],local=(x,z)=>edgewood489Ground&&x>=1506&&x<=1546&&z>=-624&&z<=-584&&edgewoodPavingDepth(x,z)>-7&&edgewoodObservedLotHeight(x,z)!=null;
  if(m&&local(outer[0],outer[2])){
   const measured=edgewoodObservedLotHeight(outer[0],outer[2]),target=Math.max(measured+.035,edgewood489Ground(outer[0],outer[2])+.045);
   const t=clamp((edgewoodPavingDepth(outer[0],outer[2])+7)/3,0,1),w=t*t*(3-2*t);
   outer[1]+=(target-outer[1])*w;
  }
  if(local(toe[0],toe[2]))toe[1]=edgewood489Ground(toe[0],toe[2])+.02;
  // Independently measured eastern commercial forecourt. The existing
  // curb/road endpoints and original toe width remain authoritative.
  const local537=(x,z)=>!!edgewood537Ground&&edgewood537SupportsPoint(x,z);
  if(m&&local537(outer[0],outer[2])){
   const measured=edgewood537ObservedHeight(outer[0],outer[2]),target=Math.max(measured+.035,edgewood537Ground(outer[0],outer[2])+.045),w=edgewood537GroundBlend(outer[0],outer[2]);
   outer[1]+=(target-outer[1])*w;
  }
  if(local537(toe[0],toe[2]))toe[1]=edgewood537Ground(toe[0],toe[2])+.02;
  if(!prior541&&m&&String(m.path)==='857688314')outer[1]=edgewood541WalkHeight(outer[0],outer[2],outer[1]);
  const row={road:v,curb:c,outer,toe,mapped:!!m,h,generic,oldOuterY,material:m&&HILL_PATH_STYLE[String(m.path)]?.material};
  if(isEnd)samples.set(k,row);return row;
 };
 const emit=(dest,t,block=occupied,register=true,weldMeasured=false,snap=null)=>{
  if(Math.abs(area(...t))<EPS)return;let polys=[t];const box=bounds(t);
  if(has541&&dest===verge&&intersects(box,wall541Box))polys=clip541Wall(polys);
  for(const item of block.query(box)){if(!intersects(box,item.box))continue;polys=polys.flatMap(p=>intersects(bounds(p),item.box)?subtract(p,item.p):[p]);if(!polys.length)break;}
  if(polys.length!==1||polys[0]!==t)stats.clippedPieces++;
  // When measured public walk support establishes one same-level site,
  // inherit the authoritative road-sidewalk plane at the exact shared cut
  // edge. The source path interior and XZ footprint remain unchanged.
  // Do not snap an uncertain grade-separated or large-height transition.
  if(weldMeasured)polys=polys.map(poly=>poly.map(v=>{const confidence=campusWalkGround(v[0],v[2])?.w??0;if(confidence<.5)return v;return weldMeasuredWalkBoundary(v,occupied.query([v[0]-.002,v[2]-.002,v[0]+.002,v[2]+.002]),confidence);}));
  for(const p of polys)for(let i=1;i<p.length-1;i++){const q=tri(p[0],p[i],p[i+1]);if(Math.abs(area(...q))<EPS)continue;if(snap)for(let j=0;j<q.length;j++)q[j]=snap(q[j]);dest.push(...q.flat());if(register)track(occupied,q,dest===sidewalk?'sidewalk':null);}
 };
 const quad=(dest,a,b,c,d,weldMeasured=false,snap=null)=>{emit(dest,tri(a,b,c),occupied,true,weldMeasured,snap);emit(dest,tri(c,b,d),occupied,true,weldMeasured,snap);};
 // Three Edgewood public storefronts: the 2024 overhead locates a
 // continuous concrete walk and its curb, the exterior photo confirms
 // thresholds directly on concrete (only isolated planting openings).
 // Do not invent tree pits, redefine travel lanes, or remove arbitrary
 // nearby grass. Preserve the original travel road's exact edge grade.
 if(paths.some(r=>String(r.osmWay??r.id)==='857688322')){
  const x0=1461.3,x1=1501.78,curbZ=x=>-632.84+(-633.27+632.84)*(x-x0)/(x1-x0),wallZ=x=>{
   if(x<1478.52)return -636.10+(-636.25+636.10)*(x-x0)/(1478.52-x0);
   if(x<1494.08)return -636.25+(-636.09+636.25)*(x-1478.52)/(1494.08-1478.52);
   return -636.09+(-636+636.09)*(x-1494.08)/(x1-1494.08);
  };
  const edgeAt=x=>{
   let best=null;
   for(const e of roadEdges.query([x-.015,-636,x+.015,-624])){
    if(String(e.piece.way)!=='44163840'&&!e.piece.junction||e.out[1]>-.45)continue;
    const dx=e.b[0]-e.a[0];if(Math.abs(dx)<EPS)continue;
    const t=(x-e.a[0])/dx;if(t<-.00001||t>1.00001)continue;
    const v=mix(e.a,e.b,clamp(t,0,1));if(!best||v[2]<best[2])best=v;
   }
   return best;
  };
  // The apron is generated from the exact authoritative road boundary,
  // not the estimated width. Existing asphalt still clips all overlaps.
  const xs=[x0,1478.52,1494.08,x1];
  for(const e of roadEdges.query([x0,-636,x1,-624])){
   if(String(e.piece.way)!=='44163840'&&!e.piece.junction||e.out[1]>-.45)continue;
   for(const p of [e.a,e.b])if(p[0]>x0&&p[0]<x1)xs.push(p[0]);
  }
  xs.sort((a,b)=>a-b);
  const samples=[];
  for(let i=1;i<xs.length;i++){let a=xs[i-1],b=xs[i];if(b-a<EPS)continue;const n=Math.ceil((b-a)/.45);for(let j=0;j<n;j++)samples.push(a+(b-a)*j/n);}
  samples.push(x1);
  const at=x=>{
   const base=edgeAt(x),z=curbZ(x),wall=wallZ(x);
   if(!base||z>base[2]+.01)return null;
   const curbTop=Math.max(base[1]+.12*rampFactor(x,z),groundAt(x,z)+.045);
   const roadCurb=Math.max(base[1],curbTop-.12*rampFactor(x,z));
   return {x,base,z,wall,roadCurb,curbTop,wallTop:groundAt(x,wall)+.045};
  };
  const roadV=(row,u)=>{const z=row.base[2]+(row.z-row.base[2])*u,y=row.base[1]+(row.roadCurb-row.base[1])*u;return [row.x,y,z];};
  const walkV=(row,u)=>{const z=row.z+(row.wall-row.z)*u,y=row.curbTop+(row.wallTop-row.curbTop)*u;return [row.x,Math.max(y,groundAt(row.x,z)+.04),z];};
  for(let i=1;i<samples.length;i++){
   const a=at(samples[i-1]),b=at(samples[i]);if(!a||!b)continue;
   // Equal transverse subdivisions share every boundary vertex.
   const ar=12,sw=9;
   for(let j=0;j<ar;j++)quad(midtownAsphaltApron,roadV(a,j/ar),roadV(b,j/ar),roadV(a,(j+1)/ar),roadV(b,(j+1)/ar));
   for(let j=0;j<sw;j++)quad(concreteWalkway,walkV(a,j/sw),walkV(b,j/sw),walkV(a,(j+1)/sw),walkV(b,(j+1)/sw));
   // These source curb points are beyond the exact existing road edge;
   // at the crossing fan the edge test above leaves the road primary.
   if(a.base[2]-a.z>.02&&b.base[2]-b.z>.02){
    const p=roadV(a,1),q=roadV(b,1),P=walkV(a,0),Q=walkV(b,0);
    if(Math.max(P[1]-p[1],Q[1]-q[1])>.003)curb.push(...p,...q,...P,...P,...q,...Q);
   }
  }
 }
 // The preserved public museum at Auburn/Boulevard has a continuously
 // concrete-paved public frontage. The 2024 Fulton aerial locates the
 // actual curb outside the narrower estimated travel-lane ribbons; the
 // NPS exterior photograph confirms sidewalk to facade rather than grass.
 // Add only source-traced exterior hardscape, never graph lanes or access.
 if(paths.some(r=>String(r.osmWay??r.id)==='824056081')){
  const frontageRoad=(x,z)=>{let best=null;for(const e of roadEdges.query([x-10,z-10,x+10,z+10])){
   if(!['9262788','507030160','525762027','563533861'].includes(String(e.piece.way)))continue;
   const q=project(e.a,e.b,x,z);if(!best||q.d<best.d)best=q;
  }return best?.p[1]??groundAt(x,z)+.03;};
  const strip=(a,b,c,d,dest,fn,divisions={})=>{
   const n=divisions.n??Math.max(1,Math.ceil(Math.max(Math.hypot(a[0]-b[0],a[1]-b[1]),Math.hypot(c[0]-d[0],c[1]-d[1]))/.5));
   const m=divisions.m??Math.max(1,Math.ceil(Math.max(Math.hypot(a[0]-c[0],a[1]-c[1]),Math.hypot(b[0]-d[0],b[1]-d[1]))/.5));
   const p=(t,u)=>{const [x,z]=mix(mix(a,b,t),mix(c,d,t),u);return [x,fn(x,z,u,t),z];};
   for(let i=0;i<n;i++)for(let j=0;j<m;j++)quad(dest,p(i/n,j/m),p((i+1)/n,j/m),p(i/n,(j+1)/m),p((i+1)/n,(j+1)/m));
  };
  const westCurb0=[1457.35,-747.27],westCurb1=[1457.25,-734.29],northCurb0=[1462.21,-752.0],northCurb1=[1484.51,-752.5];
  const westWall0=[1462.21,-747.27],westWall1=[1462.51,-734.29],northWall1=[1484.51,-747.8],corner=[1457.4,-752.0];
  const asphalt=(x,z)=>Math.max(frontageRoad(x,z),groundAt(x,z)+.025);
  strip([1453.8,-747.27],[1453.8,-734.29],westCurb0,westCurb1,midtownAsphaltApron,asphalt);
  strip([1462.21,-754.8],[1484.51,-755.2],northCurb0,northCurb1,midtownAsphaltApron,asphalt);
  strip([1453.8,-752.0],[1453.8,-747.27],corner,westCurb0,midtownAsphaltApron,asphalt);
  strip([1457.4,-754.8],[1462.21,-754.8],corner,northCurb0,midtownAsphaltApron,asphalt);
  // The curb is modeled at 12cm, lowering near mapped crosswalks.
  // The facade end follows the independently measured public ground.
  const concrete=(x,z,u)=>Math.max(groundAt(x,z)+.045,(frontageRoad(x,z)+.12*rampFactor(x,z))*(1-u)+(groundAt(x,z)+.045)*u);
  const div=(a,b,c,d)=>Math.ceil(Math.max(Math.hypot(a[0]-b[0],a[1]-b[1]),Math.hypot(c[0]-d[0],c[1]-d[1]))/.5);
  const westAcross=div(westCurb0,westWall0,westCurb1,westWall1),northAcross=div(northCurb0,westWall0,northCurb1,northWall1);
  strip(westCurb0,westCurb1,westWall0,westWall1,concreteWalkway,concrete,{m:westAcross});
  strip(northCurb0,northCurb1,westWall0,northWall1,concreteWalkway,concrete,{m:northAcross});
  // The corner has two inward directions. The shared edge of each
  // adjoining strip must use the same elevation parameter to avoid a
  // green diagonal seam where terrain shows through adjacent planes.
  strip(corner,northCurb0,westCurb0,westWall0,concreteWalkway,(x,z,u,t)=>concrete(x,z,Math.min(u,t)),{n:westAcross,m:northAcross});
  // Model the real vertical curb face, not just separated asphalt and
  // concrete top planes. Grade and crosswalk ramp height are the same
  // functions used by the original strip and are sampled at 0.5m.
  const curbRoadFaces=[];
  for(const piece of pieces)if(groundRoad(piece))for(let j=0;j<piece.vertices.length;j+=9){
   const t=[piece.vertices.slice(j,j+3),piece.vertices.slice(j+3,j+6),piece.vertices.slice(j+6,j+9)];
   if(Math.abs(area(...t))>EPS&&intersects(bounds(t),[1456,-754,1486,-732]))curbRoadFaces.push(t);
  }
  const subtractRoadIntervals=(a,b)=>{
   let ranges=[[0,1]];const p=[a[0],0,a[1]],q=[b[0],0,b[1]];
   for(const t of curbRoadFaces){
    const sign=area(...t)>0?1:-1;let lo=0,hi=1;
    for(let j=0;j<3;j++){
     const A=t[j],B=t[(j+1)%3],u=sign*area(A,B,p),v=sign*area(A,B,q);
     if(u<0&&v<0){lo=1;hi=0;break;}
     if(u<0)lo=Math.max(lo,u/(u-v));else if(v<0)hi=Math.min(hi,u/(u-v));
    }
    if(hi<=lo+EPS)continue;
    ranges=ranges.flatMap(([x,y])=>hi<=x||lo>=y?[[x,y]]:[...(lo>x?[[x,lo]]:[]),...(hi<y?[[hi,y]]:[])]);
    if(!ranges.length)break;
   }
   return ranges;
  };
  const closeCurb=(a,b,flip)=>{
   // Where the original junction extends past the traced curb, the
   // original road still takes precedence. Clip the *vertical* curb's
   // line to actual asphalt triangles before emitting any solid face.
   for(const [start,end] of subtractRoadIntervals(a,b)){
    const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*(end-start)/.5);
    for(let i=0;i<n;i++){const p=mix(a,b,start+(end-start)*i/n),q=mix(a,b,start+(end-start)*(i+1)/n),lo=[p[0],asphalt(...p),p[1]],hi=[p[0],concrete(...p,0),p[1]],lo2=[q[0],asphalt(...q),q[1]],hi2=[q[0],concrete(...q,0),q[1]];
     if(Math.max(hi[1]-lo[1],hi2[1]-lo2[1])<.003)continue;
     if(flip)curb.push(...lo,...hi,...lo2,...hi,...hi2,...lo2);
     else curb.push(...lo,...lo2,...hi,...hi,...lo2,...hi2);
    }
   }
  };
  closeCurb(westCurb0,westCurb1,false);closeCurb(northCurb0,northCurb1,true);
  closeCurb(corner,westCurb0,false);closeCurb(corner,northCurb0,true);
 }
 // In the public 2024 orthophoto the paved curbside area continues farther
 // than the two estimated travel lanes at the Third/Peachtree corner.
 // This original, bounded apron is not a new traffic lane: the route graph,
 // lane layout and lane paint still use the existing mapped way geometry.
 // Sample the physical existing road edge and match its height at each
 // longitudinal section; source-mapped sidewalk and road remain distinct.
 const lilliStreet=paths.some(r=>String(r.osmWay??r.id)==='1054088655');
 if(lilliStreet){
  const frontageRoad=(x,z)=>{let best=null;for(const e of roadEdges.query([x-10,z-10,x+10,z+10])){
    if(!['959690884','42507974','9246349'].includes(String(e.piece.way)))continue;
    const q=project(e.a,e.b,x,z);if(!best||q.d<best.d)best=q;
   }return best?.p[1]??groundAt(x,z)+.04;};
  const strip=(a,b,c,d,dest,lift)=>{
   const n=Math.max(1,Math.ceil(Math.max(Math.hypot(a[0]-b[0],a[1]-b[1]),Math.hypot(c[0]-d[0],c[1]-d[1]))/1.5));
   const across=Math.max(1,Math.ceil(Math.max(Math.hypot(a[0]-c[0],a[1]-c[1]),Math.hypot(b[0]-d[0],b[1]-d[1]))/.75));
   const q=(t,u)=>{const [xx,zz]=mix(mix(a,b,t),mix(c,d,t),u);return [xx,lift(xx,zz),zz];};
   for(let i=0;i<n;i++)for(let j=0;j<across;j++)quad(dest,q(i/n,j/across),q((i+1)/n,j/across),q(i/n,(j+1)/across),q((i+1)/n,(j+1)/across));
  };
  // The west curb edge is ~1.35m roadward of the mapped path centerline;
  // on Third the photo shows a continuous asphalt edge and concrete strip.
  // Ends lie at source path bends; no fake extensions into private property.
  const curbside=[
   [[230.9,-2737.8],[229.6,-2713.5],[235.98,-2737.8],[234.55,-2713.5]],
   [[237.2,-2745.0],[282.7,-2742.7],[237.3,-2740.55],[282.7,-2738.42]],
   [[230.9,-2742.6],[237.2,-2745.0],[235.98,-2737.8],[237.3,-2740.55]],
  ];
  for(const q of curbside)strip(...q,midtownAsphaltApron,(x,z)=>Math.max(frontageRoad(x,z),groundAt(x,z)+.025));
  const pedestrian=[
   [[235.98,-2737.8],[234.55,-2713.5],[240.95,-2736.79],[240.15,-2713.17]],
   [[237.3,-2740.55],[282.7,-2738.42],[240.95,-2736.79],[280.28,-2735.48]],
   [[234.3,-2740.6],[237.3,-2740.55],[235.98,-2737.8],[240.95,-2736.79]]
  ];
  for(const q of pedestrian)strip(...q,concreteWalkway,(x,z)=>Math.max(frontageRoad(x,z)+.08,groundAt(x,z)+.06));
  // Carter's public photos and county orthophoto establish concrete
  // frontage around 715 Peachtree on the two streets, not a large lawn.
  // Keep a narrow outer planting margin at the mapped public sidewalk.
  if(paths.some(r=>String(r.osmWay??r.id)==='1054088656')){
   const plaza715=[
    [[241.2,-2754.0],[243.2,-2811.6],[249.01,-2762.18],[251.28,-2811.23]],
    [[241.2,-2754.0],[312.7,-2751.0],[249.01,-2762.18],[313.11,-2759.25]]
   ];
   for(const q of plaza715)strip(...q,concreteWalkway,(x,z)=>Math.max(groundAt(x,z)+.06,frontageRoad(x,z)+.1));
  }
  // Across the intersection, the 2024 aerial and mapped concrete path
  // establish broad public paving on the Crest podium frontage. This is
  // the existing approximate curb line, not the proposed 2026 alteration.
  if(paths.some(r=>String(r.osmWay??r.id)==='1038078358')){
   const westAsphalt=[
    [[226.2,-2754.3],[230.0,-2810.4],[219.7,-2754.3],[222.8,-2810.4]],
    [[176.0,-2748.2],[219.1,-2748.6],[176.0,-2753.8],[219.1,-2752.8]],
    [[219.1,-2748.6],[226.2,-2754.3],[219.1,-2752.8],[219.7,-2754.3]]
   ];
   for(const q of westAsphalt)strip(...q,midtownAsphaltApron,(x,z)=>Math.max(frontageRoad(x,z),groundAt(x,z)+.025));
   const westConcrete=[
    [[219.7,-2754.3],[222.8,-2810.4],[217.03,-2757.05],[219.9,-2810.4]],
    [[176.0,-2753.8],[219.1,-2752.8],[175.93,-2759.23],[217.03,-2757.05]],
    [[219.1,-2752.8],[219.7,-2754.3],[217.03,-2757.05],[217.03,-2757.05]]
   ];
   for(const q of westConcrete)strip(...q,concreteWalkway,(x,z)=>Math.max(frontageRoad(x,z)+.08,groundAt(x,z)+.06));
  }
  // Tech Corner's recent public exterior and the county overhead show
  // a continuous paved public forecourt along Peachtree and Fourth,
  // bounded by a tree/planting strip instead of a fabricated broad lawn.
  if(paths.some(r=>String(r.osmWay??r.id)==='1345268672')){
   const east754=[
    [[224.56,-2901.69],[226.05,-2929.43],[227.8,-2901.4],[229.7,-2929.9]],
    [[227.8,-2901.4],[229.7,-2929.9],[232.0,-2901.1],[233.4,-2929.8]]
   ];
   // County 2024 orthophoto: a continuous concrete east frontage, with
   // individual trees in small curbside openings rather than a broad lawn.
   // Exact tree centers are mapped OSM nodes; pit width/depth are estimated.
   const frontHeight=(x,z)=>Math.max(groundAt(x,z)+.055,frontageRoad(x,z)+.065);
   for(const [id,x,z] of [['n12445683919',232.44,-2929.38],['n12445683920',231.91,-2920.2],['n12445683921',231.33,-2910.11]]){
    const h=frontHeight(x,z)-.035,ring=(half,floor)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{const px=x+a*half,pz=z+b*half;return [px,floor?h:frontHeight(px,pz),pz];});
    const outer=ring(.69,false),inner=ring(.56,true);
    quad(sitePlant,inner[0],inner[1],inner[3],inner[2]);
    for(let j=0;j<4;j++){const k=(j+1)%4;quad(sitePlant,inner[j],inner[k],outer[j],outer[k]);}
    treePits.push({id,x,z,y:h});
   }
   for(const q of east754)strip(...q,concreteWalkway,frontHeight);
   // Join the mapped frontage's east border to the exact west edge of the
   // existing Peachtree road cross section. Follow the actual road grade;
   // the road mesh stays authoritative, without adding navigation lanes.
   const roadEdgeAt=z=>{
    let best=null;
    for(const e of roadEdges.query([230,z-.1,245,z+.1])){
     if(String(e.piece.way)!=='959690884'||e.out[0]>-.5)continue;
     const dz=e.b[2]-e.a[2];if(Math.abs(dz)<EPS)continue;
     const t=(z-e.a[2])/dz;if(t<-.00001||t>1.00001)continue;
     const v=mix(e.a,e.b,clamp(t,0,1));if(!best||v[0]<best[0])best=v;
    }
    return best;
   };
   const from= -2929.8,to=-2901.1,n=Math.ceil((to-from)/.9);
   let prev=null;
   for(let i=0;i<=n;i++){
    const z=from+(to-from)*i/n,t=(z-from)/(to-from),x=233.4+(232-233.4)*t,r=roadEdgeAt(z);
    if(!r||r[0]-x<.25||r[0]-x>8){prev=null;continue;}
    const inner=[x,frontHeight(x,z),z],outer=[r[0]-.13,r[1]+.08,z],row={inner,outer,r};
    if(prev){quad(concreteWalkway,prev.inner,inner,prev.outer,outer);quad(curb,prev.outer,outer,prev.r,r);}
    prev=row;
   }
   const south754=[
    [[149.88,-2899.29],[209.67,-2896.11],[149.77,-2897.24],[209.7,-2894.0]],
    [[209.67,-2896.11],[224.56,-2901.69],[227.4,-2892.33],[229.2,-2901.4]]
   ];
   for(const q of south754)strip(...q,concreteWalkway,(x,z)=>groundAt(x,z)+.055);
  }
  // Rambler's published completed street photographs show a continuous
  // concrete public sidewalk and storefront hardscape around Fourth.
  // Connect the existing source path to the exterior; no private route
  // or extra travel lane is created.
  if(paths.some(r=>String(r.osmWay??r.id)==='1038078403')){
   const ramblerEast=[
    [[222.5,-2847.31],[223.95,-2874.85],[226.14,-2848.17],[227.35,-2875.95]],
    [[226.14,-2848.17],[227.35,-2875.95],[231.6,-2848.0],[233.24,-2876.45]]
   ];
   for(const q of ramblerEast)strip(...q,concreteWalkway,(x,z)=>Math.max(groundAt(x,z)+.055,frontageRoad(x,z)+.082));
   // Photo-backed narrow red brick public curbside strip joins the
   // concrete to the real road edge; the exact road clips its inner face.
   strip([231.6,-2848.0],[233.24,-2876.45],[232.8,-2848.0],[234.0,-2876.45],brickWalkway,(x,z)=>Math.max(groundAt(x,z)+.035,frontageRoad(x,z)+.075));
   const ramblerNorth=[
    [[108.35,-2880.83],[223.95,-2874.85],[109.35,-2882.48],[227.35,-2875.95]],
    [[109.35,-2882.48],[227.35,-2875.95],[108.6,-2884.25],[227.45,-2877.9]]
   ];
   for(const q of ramblerNorth)strip(...q,concreteWalkway,(x,z)=>groundAt(x,z)+.06);
  }
  // The public Circa frontage photo shows a broad hard plaza, not
  // disconnected ribbons on turf. Match the mapped sidewalk and coarse
  // LiDAR terrace grade; exact stair fixtures remain a separate detail.
  if(paths.some(r=>String(r.osmWay??r.id)==='1343480966')){
   const topA=[221.59,-2818.75],topB=[222.71,-2838.21],bottomA=[224.45,-2818.61],bottomB=[225.56,-2838.09];
   const terrace=(elev(234,-2833)??groundAt(234,-2833))+.045;
   const upper=()=>terrace;
   const lower=(x,z)=>terrace-(.22+.20*clamp((-z-2819)/19,0,1));
   const circaPlaza=[
    [[214.0,-2820.9],[215.1,-2840.0],[219.0,-2819.8],[220.1,-2838.4]],
    [[219.0,-2819.8],[220.1,-2838.4],topA,topB]
   ];
   for(const q of circaPlaza)strip(...q,concreteWalkway,upper);
   // Four broad treads between the two mapped stair centerlines. Public
   // photo confirms the form; rise is estimated from measured terrace and
   // street grades. Treads and risers share the physical pavement batch.
   for(let k=0;k<4;k++){
    const a=mix(topA,bottomA,k/4),b=mix(topB,bottomB,k/4),c=mix(topA,bottomA,(k+1)/4),d=mix(topB,bottomB,(k+1)/4);
    const zt=z=>clamp((z-topA[1])/(topB[1]-topA[1]),0,1);
    const h=(z,n)=>{const t=zt(z),u=mix(topA,topB,t),v=mix(bottomA,bottomB,t);return upper(...u)+(lower(...v)-upper(...u))*n/4;};
    const lift=(x,z)=>h(z,k);
    strip(a,b,c,d,concreteWalkway,lift);
    for(let j=0;j<16;j++){
     const p=mix(c,d,j/16),q=mix(c,d,(j+1)/16),u=[p[0],lift(...p),p[1]],v=[q[0],lift(...q),q[1]],w=[p[0],h(p[1],k+1),p[1]],r=[q[0],h(q[1],k+1),q[1]];
     if(Math.max(u[1]-w[1],v[1]-r[1])>.007){stairWalls.push(...u,...v,...w,...w,...v,...r);stats.circaTerraceRisers++;}
    }
   }
  }
 }
 const toeRows=[],pcmWalkRange=[];
 for(const e of edges){
  // A mapped sidewalk has enough local samples to follow curb ramps, while
  // the bare graded shoulder is just a continuous road-edge strip.
  const first=sample(e.a,e,true),last=sample(e.b,e,true),mid=sample(mix(e.a,e.b,.5),e);
  const smooth=[first,last,mid].every(v=>v.mapped===first.mapped&&Math.abs(v.h-first.h)<.004&&Math.abs(len(v.road,v.outer)-len(first.road,first.outer))<.12)&&(![first,last,mid].some(v=>v.generic)||Math.abs(mid.oldOuterY-(first.oldOuterY+last.oldOuterY)/2)<.01);
  const n=smooth?1:Math.ceil(len(e.a,e.b)/1.5),rows=[first];for(let i=1;i<n;i++)rows.push(sample(mix(e.a,e.b,i/n),e));rows.push(last);
  for(let i=1;i<rows.length;i++){const a=rows[i-1],b=rows[i];if(a.mapped||b.mapped){stats.matchedEdges++;quad(curb,a.road,b.road,a.curb,b.curb);quad(a.material==='brick'&&b.material==='brick'?brickWalkway:sidewalk,a.curb,b.curb,a.outer,b.outer);}}
  // A new 541 toe endpoint must not retessellate the already accepted
  // west forecourt's verge triangle. Preserve existing intersecting
  // original road-edge strips; 541 hardscape clips their eastern part.
  let toes=rows;if(has541&&prior541GroundAt&&Math.min(e.a[0],e.b[0])<1658&&Math.max(e.a[0],e.b[0])>1653&&Math.max(e.a[2],e.b[2])>=-625&&Math.min(e.a[2],e.b[2])<=-617){
   const a=sample(e.a,e,true,true),b=sample(e.b,e,true,true),m=sample(mix(e.a,e.b,.5),e,false,true),linear=[a,b,m].every(v=>v.mapped===a.mapped&&Math.abs(v.h-a.h)<.004&&Math.abs(len(v.road,v.outer)-len(a.road,a.outer))<.12)&&(![a,b,m].some(v=>v.generic)||Math.abs(m.oldOuterY-(a.oldOuterY+b.oldOuterY)/2)<.01),count=linear?1:Math.ceil(len(e.a,e.b)/1.5);toes=[a];for(let i=1;i<count;i++)toes.push(sample(mix(e.a,e.b,i/count),e,false,true));toes.push(b);
  }
  for(let i=1;i<toes.length;i++)toeRows.push([toes[i-1],toes[i],(e.piece.hillPromenade||e.piece.hillMeasuredService)]);
 }
 // Remaining mapped paths keep their source centerline. Exact clipping
 // prevents a footway from painting over the road or sitting on top of a
 // previously generated sidewalk. Bridge paths retain their mapped deck.
 const structures=pieces.filter(p=>p.structure),reviewedRoad=new Spatial(),reviewedDeck=new Spatial(),reviewedVisual=new Spatial();
 const reviewedJunction=structures.find(p=>p.structure.kind==='elevated-junction'&&String(p.junctionId)==='69349913');
 if(reviewedJunction){
  const ways=new Set(reviewedJunction.mouths.map(m=>m.roadId)),mask=createReviewedBridgeTopMask(pieces);
  for(const p of structures)if(p===reviewedJunction||ways.has(p.roadId)&&p.layer===reviewedJunction.layer){
   for(let i=0;i<p.vertices.length;i+=9){const t=[p.vertices.slice(i,i+3),p.vertices.slice(i+3,i+6),p.vertices.slice(i+6,i+9)];if(Math.abs(area(...t))>EPS)track(reviewedRoad,t);}
   const v=bridgeDeckTopTriangles(p,mask);for(let i=0;i<v.length;i+=9){const t=[v.slice(i,i+3),v.slice(i+3,i+6),v.slice(i+6,i+9)];if(Math.abs(area(...t))>EPS)track(reviewedDeck,t);}
  }
 }
 function reviewedRibbon(t){
  const box=bounds(t);
  for(const face of reviewedDeck.query(box)){
   if(!intersects(box,face.box))continue;
   const supported=intersection(t,face.p);if(!supported.length)continue;
   // This is a flush visual inlay on the physical deck, not a raised
   // floating curb or a second physical surface beneath the same wheel.
   let polys=[supported.map(v=>[v[0],heightOn(face.p,v[0],v[2])+.012,v[2]])];
   for(const mask of [reviewedRoad,reviewedVisual])for(const item of mask.query(box)){
    if(!intersects(box,item.box))continue;
    polys=polys.flatMap(p=>intersects(bounds(p),item.box)?subtract(p,item.p):[p]);if(!polys.length)break;
   }
   for(const p of polys)for(let i=1;i<p.length-1;i++){const q=tri(p[0],p[i],p[i+1]);if(Math.abs(area(...q))<EPS)continue;bridgeWalkway.push(...q.flat());track(reviewedVisual,q);}
  }
  stats.elevatedRibbonClips++;
 }

 const nearRoad=(x,z,pcmCrossing=false)=>{let best=null;const box=[x-4,z-4,x+4,z+4];for(const e of pcmCrossing?[...roadEdges.query(box),...crossingRoadEdges.query(box)]:roadEdges.query(box)){const q=project(e.a,e.b,x,z);if(q.d<=4&&(!best||q.d<best.d))best={...q,e};}return best;};
 const cafeWalkEdges=occupied.query([1535,-625,1558,-598]),edgewood525WalkEdges=occupied.query([1614,-624,1635.7,-610]);
 const cafeNearest=(x,z)=>{
  let best=null;for(const {p} of x>1600?edgewood525WalkEdges:cafeWalkEdges)for(let i=0;i<p.length;i++){
   const q=project(p[i],p[(i+1)%p.length],x,z);
   if((x<=1600||q.p[0]<=1631.55||edgewood525WalkTarget(x,z)&&q.p[0]<=1635.55&&q.p[2]<=-619)&&q.d<1.5&&(!best||q.d<best.d))best={d:q.d,y:q.p[1]};
  }return best;
 };
 const cafeSnap=v=>{if(publicCommercialGrade(v[0],v[2])==null&&edgewood525WalkTarget(v[0],v[2])==null)return v;const q=cafeNearest(v[0],v[2]);return q&&q.d<.018?[v[0],q.y,v[2]]:v;};
 const anchors=hillPathAnchors(paths),hill=paths.some(r=>String(r.osmWay??r.id)==='240798169');
 const liftBase=(x,z,pcmCrossing=false)=>{const cafe=!pcmCrossing?publicCommercialGrade(x,z):null;if(cafe!=null){const n=cafeNearest(x,z),w=n?clamp(1-n.d/1.5,0,1):0;return cafe+(n?n.y-cafe:0)*w*w*(3-2*w);}const ground=groundAt(x,z)+.04,q=nearRoad(x,z,pcmCrossing);if(!q){const walk=!pcmCrossing?edgewood525WalkTarget(x,z):null;return walk?ground+(walk.h-ground)*walk.w:ground;}const target=q.p[1]+((q.e.piece.hillPromenade||q.e.piece.hillMeasuredService)?0:.12*rampFactor(x,z)),weight=clamp((4-q.d)/2.5,0,1);const original=ground+(target-ground)*weight,walk=!pcmCrossing?edgewood525WalkTarget(x,z):null;return walk?original+(walk.h-original)*walk.w:original;};
 const walk541Edges=occupied.query(EDGEWOOD_541_WALK_BOUNDS),walk541Nearest=(x,z)=>{
  let best=null;for(const {p} of walk541Edges)for(let i=0;i<p.length;i++){
   const q=project(p[i],p[(i+1)%p.length],x,z);
   if(q.d<1.5&&(!best||q.d<best.d))best={d:q.d,y:q.p[1]};
  }return best;
 };
 const walk541Lift=(x,z,y)=>{const q=edgewood541WalkTarget(x,z);if(!q)return y;const edge=walk541Nearest(x,z),target=edge?edge.y:q.h,blend=edge?clamp(1-edge.d/.95,0,1):0,base=edgewood541WalkHeight(x,z,y);return base+(target-base)*blend*blend*(3-2*blend);};
 // Resample interior clipping vertices before registration to ensure
 // subsequent neighboring patches see the exact same emitted plane.
 const walk541Snap=v=>{const [x,,z]=v;if(!edgewood541WalkTarget(x,z))return cafeSnap(v);const q=walk541Nearest(x,z);return [x,q&&q.d<.018?q.y:walk541Lift(x,z,liftBase(x,z)),z];};
 const liftHill=(x,z)=>{const h=hillApproachHeight(x,z,liftBase(x,z),anchors),r=nearRoad(x,z);if(!(r?.e.piece.hillPromenade||r?.e.piece.hillMeasuredService))return h;
  const t=clamp(r.d/.85,0,1);return r.p[1]+(h-r.p[1])*t;};
 const pathJoins=hillPathEndpointJoins(paths);
 const emitPath=(r,onlyStairs=false)=>{
  const id=String(r.osmWay??r.id),style=HILL_PATH_STYLE[id],width=sidewalkWidth(r),pcmCrossing=id===pcmCrossingPath&&isCrossing(r)&&isGroundPath(r);
  if(HILL_AUTHORED_STAIRS.has(id)||NORTH_PEDESTRIAN_BRIDGE_WAYS.has(id))return;
  const prof=style?hillPathProfile(r,isCrossing(r)?1.5:3.5):null,source=prof?.points??pathSamples(r,pcmCrossing ? .5 : isCrossing(r) ? 1.5 : 3.5);
  const walk541Path=id==='857688314',cafePath=!isCrossing(r)&&(walk541Path||r.points.some(([x,z])=>Math.hypot(x-1550,z+611)<23)||source.some(([x,z])=>x>=1614&&x<=1635.7&&z>=-624&&z<=-610));
  const points=cafePath&&!prof?source.flatMap((point,i)=>{
   if(i===0)return [point];const prior=source[i-1],near=p=>p[0]>=1536.0&&p[0]<=1555.18&&p[1]>=-624&&p[1]<=-599||p[0]>=1616&&p[0]<=1631.5&&p[1]>=-624&&p[1]<=-610||p[0]>1631.5&&p[0]<=1635.5&&p[1]>=-623&&p[1]<=-619;
   // The source way spans 501, 525, 537 and 541. Never retessellate an
   // already accepted western segment merely because its next sample is
   // near 541; require the entire original segment in its source band.
   const split541=walk541Path&&Math.min(prior[0],point[0])>=1658&&Math.max(prior[0],point[0])<=1670.5&&Math.min(prior[1],point[1])>=-624&&Math.max(prior[1],point[1])<=-619;
   if(!split541&&!near(point)&&!near(prior)&&!near(mix(prior,point,.5)))return [point];
   const n=Math.ceil(Math.hypot(point[0]-prior[0],point[1]-prior[1])/.5);
   return Array.from({length:n},(_,j)=>mix(prior,point,(j+1)/n));
  }):source;if(points.length<2||onlyStairs&&!prof?.run)return;
  const a=offsetPolyline(points,-1),b=offsetPolyline(points,1);if(a.length!==b.length||a.length!==points.length)return;
  for(let i=0;i<points.length;i++){const point=points[i],s=prof?.station[i]??0,referenceWidth=northPathWidth(id,point[0],point[1],width),w=style?.startWidth?referenceWidth+(style.startWidth-referenceWidth)*clamp(1-s/4,0,1):referenceWidth;for(const rows of [a,b])rows[i]=[point[0]+(rows[i][0]-point[0])*w/2,point[1]+(rows[i][1]-point[1])*w/2];}
  const j0=pathJoins.get(String(r.id)+':start'),j1=pathJoins.get(String(r.id)+':end');
  if(j0)[a[0],b[0]]=j0;if(j1)[a[a.length-1],b[b.length-1]]=j1;
  if(!isGroundPath(r)){
   if(onlyStairs)return;
   if(reviewedJunction&&reviewedElevatedPaths.has(id)){
    const flat=([x,z])=>[x,0,z];
    // Marked crossing paths identify actual crosswalks, which are already
    // rendered as mapped road paint. Do not cover them with concrete.
    // The same mask also removes triangular intrusions from curved walks.
    for(let i=1;i<a.length;i++){const l0=flat(a[i-1]),r0=flat(b[i-1]),l1=flat(a[i]),r1=flat(b[i]);reviewedRibbon(tri(l0,r0,l1));reviewedRibbon(tri(l1,r0,r1));}
    return;
   }
   const lift=([x,z])=>[x,(bridgeSurfaceHeight(structures,x,z,r.tags)??elev(x,z)??0)+.04,z];
   for(let i=1;i<a.length;i++){
    const l0=lift(a[i-1]),r0=lift(b[i-1]),l1=lift(a[i]),r1=lift(b[i]);
    for(const t of [tri(l0,r0,l1),tri(l1,r0,r1)]){
     if(!has541||id!=='1386577688'||!intersects(bounds(t),EDGEWOOD_541_SIDE_BOUNDS)){bridgeWalkway.push(...t.flat());continue;}
     // Keep actual original elevated ribbon unchanged outside exact local
     // public corner; inside, respect mapped wall and ordinary ground.
     let outside=[t];for(const mask of zone541Faces){const q=intersection(t,mask);if(q.length)for(const p of clip541Wall([q]))for(let j=1;j<p.length-1;j++)terminal541.push(tri(p[0],p[j],p[j+1]));outside=outside.flatMap(p=>subtract(p,mask));}
     for(const p of outside)for(let j=1;j<p.length-1;j++)bridgeWalkway.push(...tri(p[0],p[j],p[j+1]).flat());
    }
   }
   return;
  }
  // Stair ends are exactly level with their landings. The local correction
  // fades into the underlying measured district, without changing building
  // anchors or any road/terrain elevations.
  const run=prof?.run;
  if(run&&onlyStairs)stats.hillStairFlights++;
  const lift=(p,s,center)=>{const x=p[0],z=p[1];let y=pcmCrossing?liftBase(x,z,true):style||hill?liftHill(x,z):liftBase(x,z);
   if(!style&&!isCrossing(r)&&campusDetailed(x,z))y=groundAt(x,z)+.04;
   if(walk541Path)y=walk541Lift(x,z,y);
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
    if(concreteWalkway.length>before){
     stairWalls.push(...l1,...r1,...l2,...l2,...r1,...r2);stats.hillRisers++;
     // Aerial/photo-confirmed formal terrace stair flights have narrow stone
     // cheek margins, not grassy wedges on every individual riser. Build a
     // continuous sloping cheek top; its inner face connects exactly to each
     // tread and its outer face reaches the actual measured terrain.
     if(['44116562','552248716','43674713','43674714','43674715'].includes(id)){
      const w=id==='44116562'||id==='552248716'?.18:.13,offset=Math.max(0,-run.rise)+.035,ht0=u+offset,ht1=v+offset;
      const face=(p,q,r,s)=>stairCheekWalls.push(...p,...q,...r,...r,...q,...s);
      for(const [p0,p1,o0,o1] of [[l0,l1,r0,r1],[r0,r1,l0,l1]]){
       const side=(p,o,h)=>{const dx=p[0]-o[0],dz=p[2]-o[2],l=Math.hypot(dx,dz);return [p[0]+dx/l*w,h,p[2]+dz/l*w]};
       const a0=[p0[0],ht0,p0[2]],a1=[p1[0],ht1,p1[2]],b0=side(p0,o0,ht0),b1=side(p1,o1,ht1);
       const beforeCheek=stairCheekTop.length;quad(stairCheekTop,a0,a1,b0,b1);
       if(stairCheekTop.length>beforeCheek){
        face(p0,p1,a0,a1);
        const g0=[b0[0],groundAt(b0[0],b0[2]),b0[2]],g1=[b1[0],groundAt(b1[0],b1[2]),b1[2]];
        face(b0,b1,g0,g1);
        if(n===0)face(a0,b0,[a0[0],u,a0[2]],[b0[0],u,b0[2]]);
        if(n===run.count-1)face(a1,b1,[a1[0],v,a1[2]],[b1[0],v,b1[2]]);
        stats.hillCheeks++;
       }
      }
     }
    }
   }else{
    if(onlyStairs)continue;
    const dest=style?.material==='brick'||style?.bands&&hillBand(mid)?brickWalkway:style?.material==='concrete'?concreteWalkway:walkway;
    const start=dest.length;
    const campusPath=!style&&!isCrossing(r)&&(campusDetailed(...points[i-1])||campusDetailed(...points[i]));
    if(pcmCrossing||detailedPath(...points[i-1])&&detailedPath(...points[i])||campusPath){
     // Drape the local path on the actual refined terrain across its full
     // width. A single wide quad can cut through a 2m terrain crest even
     // though both edge vertices were correctly elevated.
     const n=Math.max(1,Math.ceil(Math.max(Math.hypot(a[i-1][0]-b[i-1][0],a[i-1][1]-b[i-1][1]),Math.hypot(a[i][0]-b[i][0],a[i][1]-b[i][1]))/.6));
     const sample=(k,f,s)=>{const p=mix(a[k],b[k],f),v=lift(p,s,points[k]),r=pcmCrossing?nearRoad(v[0],v[2],true):null;const ground=groundAt(v[0],v[2])+(pcmCrossing ? .045 : .065);if(!r)v[1]=Math.max(v[1],ground);else if(r.d>.12){const w=clamp((r.d-.12)/.7,0,1);v[1]+=Math.max(0,ground-v[1])*w;}return v;};
     for(let j=0;j<n;j++)quad(dest,sample(i-1,j/n,s0),sample(i-1,(j+1)/n,s0),sample(i,j/n,s1),sample(i,(j+1)/n,s1),campusPath);
    }else quad(dest,lift(a[i-1],s0,points[i-1]),lift(b[i-1],s0,points[i-1]),lift(a[i],s1,points[i]),lift(b[i],s1,points[i]),!style&&dest===walkway,walk541Path?walk541Snap:cafePath?cafeSnap:null);
    if(pcmCrossing)pcmWalkRange.push(...dest.slice(start));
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
 // 2024 public aerial shows the concrete pedestrian frontage continuous
 // between the already-mapped public sidewalk and the lilli tower's north
 // and west exterior lines. Fill only that visible strip; the clipping
 // pass keeps road and existing sidewalk triangles authoritative.
 if(lilliStreet){
  const frontage=[
   [[237.34,-2739.21],[282.72,-2737.08],[280.28,-2735.48],[240.95,-2736.79]],
   [[237.34,-2739.21],[235.91,-2713.3],[240.15,-2713.17],[240.95,-2736.79]]
  ];
  for(const ring of frontage){
   const points=ring.map(([x,z])=>[x,liftBase(x,z),z]);
   for(const ids of ShapeUtils.triangulateShape(ring.map(p=>new Vector2(...p)),[]))emit(concreteWalkway,tri(...ids.map(i=>points[i])));
  }
 }

 // Source-backed public entrance apron south of the existing crossing.
 // The 2024 overhead shows continuous pavement here, not the broad
 // artificial grass rectangles from the narrow OSM service ribbons.
 // Preserve the original roadway and mapped footway triangles: clipping
 // yields only the missing hardscape, no route links or added travel lane.
 if(pcmWalkRange.length){
  // Bounded inside the observed gray entrance pavement; approximate edge
  // coordinates from the already aligned Fulton overhead. At the crossing
  // retain the existing sidewalk; at North Ave the original road wins.
  const corners=[[1980.99,-2517.64],[2000.32,-2517.64],[1980.32,-2505.64],[2001.32,-2505.64]];
  const lift=(x,z)=>{
   const g=groundAt(x,z),src=pcmGradeObservation(x,z),base=Math.max(g+.024,src?.layer==='upper'?src.h-.02:g+.024),q=nearRoad(x,z,true);
   if(!q)return [x,base,z];const t=clamp(q.d/2.1,0,1),w=t*t*(3-2*t);
   return [x,q.p[1]+(base-q.p[1])*w,z];
  };
  const n=36,m=60,point=(u,v)=>{const p=mix(mix(corners[0],corners[1],u),mix(corners[2],corners[3],u),v);return lift(...p);};
  for(let j=0;j<n;j++)for(let i=0;i<m;i++)quad(pcmApproachApron,point(i/m,j/n),point((i+1)/m,j/n),point(i/m,(j+1)/n),point((i+1)/m,(j+1)/n));
  // Clipped intersection vertices inherit the exact neighboring road
  // elevation rather than the coarse pre-clipping triangle interpolation.
  for(let i=0;i<pcmApproachApron.length;i+=3){const q=nearRoad(pcmApproachApron[i],pcmApproachApron[i+2],true);if(q&&q.d<.06)pcmApproachApron[i+1]=q.p[1];}
  stats.pcmApproachApronTriangles=pcmApproachApron.length/9;
 }
 // The source-visible short public corner walk is continuous here. Join
 // only its missing portion: existing mapped road, curb, sidewalk, other
 // paths and frontage take precedence through the exact clipping pass.
 // Emit before the generic verge, so there is no second surface underneath.
 if(edgewood489Ground){
  const ring=EDGEWOOD_489_CORNER_WALK,P=ring.map(v=>new Vector2(...v)),faces=[];
  for(const dest of [sidewalk,walkway,concreteWalkway])for(let i=0;i<dest.length;i+=9){
   const t=[dest.slice(i,i+3),dest.slice(i+3,i+6),dest.slice(i+6,i+9)];
   if(intersects(bounds(t),[1522.8,-621.2,1530.2,-616.5]))faces.push(t);
  }
  const lift=(x,z)=>{
   let best=null;for(const t of faces)for(let i=0;i<3;i++){
    const q=project(t[i],t[(i+1)%3],x,z);if(!best||q.d<best.d)best=q;
   }
   const ground=edgewood489Ground(x,z)+.045;
   if(!best||best.d>=.65)return ground;
   const u=clamp(best.d/.65,0,1),w=u*u*(3-2*u);
   return Math.max(ground,best.p[1]+(ground-best.p[1])*w);
  };
  const start=walkway.length;
  const subdiv=(a,b,c)=>{
   if(Math.max(Math.hypot(a[0]-b[0],a[1]-b[1]),Math.hypot(b[0]-c[0],b[1]-c[1]),Math.hypot(c[0]-a[0],c[1]-a[1]))>.36){
    const u=mix(a,b,.5),v=mix(b,c,.5),w=mix(c,a,.5);subdiv(a,u,w);subdiv(u,b,v);subdiv(w,v,c);subdiv(u,v,w);return;
   }
   const pos=p=>[p[0],lift(...p),p[1]];emit(walkway,tri(pos(a),pos(b),pos(c)));
  };
  for(const [a,b,c] of ShapeUtils.triangulateShape(P,[]))subdiv(ring[a],ring[b],ring[c]);
  // Reconcile post-clipping vertices to the same measured or exact
  // neighboring plane, not the pre-clipping triangle approximation.
  for(let i=start;i<walkway.length;i+=3)walkway[i+1]=lift(walkway[i],walkway[i+2]);
  stats.edgewood489CornerWalkTriangles=(walkway.length-start)/9;
 }
 // Source-confirmed 501 Edgewood public forecourt. Preserve earlier
 // road, curb and mapped footway surfaces, and snap the clipped seam.
 if(edges.some(e=>Math.hypot(e.a[0]-1550,e.a[2]+611)<30)){
  const adjacent=occupied.query([1535,-625,1558,-598]);
  const closest=(x,z)=>{
   let best=null;
   for(const {p} of adjacent)for(let i=0;i<p.length;i++){
    const q=project(p[i],p[(i+1)%p.length],x,z);
    if(q.d>2.2||best&&q.d>=best.d)continue;
    best={d:q.d,y:q.p[1]};
   }
   return best;
  };
  const start=concreteWalkway.length;
  for(const t of cafeFrontageTriangles(closest))emit(concreteWalkway,tri(...t));
  for(let i=start;i<concreteWalkway.length;i+=3){
   const q=closest(concreteWalkway[i],concreteWalkway[i+2]);
   if(q&&q.d<.015)concreteWalkway[i+1]=q.y;
  }
  stats.cafeFrontageTriangles=(concreteWalkway.length-start)/9;
 }
 // 525 Edgewood's distinct lower public terrace (not adjacent 537).
 if(edges.some(e=>Math.hypot(e.a[0]-1624,e.a[2]+618)<35)){
  const adjacent=occupied.query([1614,-624,1631.7,-610]);
  const closest=(x,z)=>{
   let best=null;for(const {p} of adjacent)for(let i=0;i<p.length;i++){
    const q=project(p[i],p[(i+1)%p.length],x,z);
    if(q.p[0]>1631.55||q.d>1.8||best&&q.d>=best.d)continue;
    best={d:q.d,y:q.p[1]};
   }return best;
  };
  const start=concreteWalkway.length;
  for(const t of edgewood525Triangles(closest))emit(concreteWalkway,tri(...t));
  for(let i=start;i<concreteWalkway.length;i+=3){const q=closest(concreteWalkway[i],concreteWalkway[i+2]);if(q&&q.d<.015)concreteWalkway[i+1]=q.y;}
  stats.edgewood525FrontageTriangles=(concreteWalkway.length-start)/9;
 }
 // Public 537 exterior pavers, shape independently traced from the
 // current public overhead. Reuse the shared adaptive surface tessellator
 // then clip it to already emitted travel and pedestrian surfaces. This
 // creates only the missing exterior concrete, no driveway or route.
 if(edgewood537Ground){
  const level=(x,z)=>edgewood537Ground(x,z)+.048;level.detailAt=(p,q,r)=>[p,q,r].some(v=>v[1]<-618.2&&v[0]>=1640.9&&v[0]<=1648);level.supportAt=edgewood537Ground;
  const joinLevel=(x,z)=>{
   const g=level(x,z);let best=null;
   for(const item of occupied.query([x-.85,z-.85,x+.85,z+.85]))if(item.owner==='sidewalk')for(let i=0;i<3;i++){
    const q=project(item.p[i],item.p[(i+1)%3],x,z);if(q.d<=.85&&(!best||q.d<best.d))best=q;
   }
   if(!best||Math.abs(best.p[1]-g)>.25)return g;
   const t=clamp(1-best.d/.85,0,1),w=t*t*(3-2*t);return Math.max(edgewood537Ground(x,z)+.035,g+(best.p[1]-g)*w);
  };joinLevel.detailAt=()=>true;joinLevel.supportAt=edgewood537Ground;
  const marginLevel=(bed)=>(x,z)=>{
   // The actual broad brick strip at each planted margin is continuous
   // between the old road sidewalk and the low photo-supported planter.
   // Distribute the old sidewalk-height discrepancy across its full width,
   // rather than dropping abruptly into the approximate measured soil.
   let best=null;for(const item of occupied.query([x-2.5,z-2.5,x+2.5,z+2.5]))if(item.owner==='sidewalk')for(let i=0;i<3;i++){
    const q=project(item.p[i],item.p[(i+1)%3],x,z);if(!best||q.d<best.d)best=q;
   }
   const g=edgewood537Ground(x,z)+.035,target=Math.max(edgewood537BedPlane(bed,x,bed.z0)+.035,edgewood537Ground(x,bed.z0)+.035),v=Math.max(0,bed.z0-z),y=best&&best.d+v>EPS?(best.p[1]*v+target*best.d)/(best.d+v):target;
   const central=bed.name==='west'?1641.6-x:x-1647.35,t=clamp(central/.6,0,1),w=t*t*(3-2*t);
   return Math.max(g,joinLevel(x,z)*(1-w)+y*w);
  };
  const margins=EDGEWOOD_537_BRICK_MARGINS.map((r,i)=>{const grade=marginLevel(EDGEWOOD_537_PLANT_BEDS[i]);grade.detailAt=()=>true;grade.supportAt=edgewood537Ground;return [r,brickWalkway,'edgewood537BrickMarginTriangles',grade];});
  for(const [ring,dest,key,gradeAt] of [[EDGEWOOD_537_FORECOURT_RING,concreteWalkway,'edgewood537ForecourtTriangles',level],...EDGEWOOD_537_SIDE_PADS.map(r=>[r,concreteWalkway,'edgewood537SidePadTriangles',level]),[EDGEWOOD_537_WALK_JOIN_RING,brickWalkway,'edgewood537WalkJoinTriangles',joinLevel],...margins]){
   const g=parkingPolygonGeometry({outer:ring,holes:[]},elev,{surfaceHeight:gradeAt,spacing:1.6,fineSpacing:dest===brickWalkway?.65:.42}),a=g.attributes.position,index=g.index.array,start=dest.length;
   for(let i=0;i<index.length;i+=3){const t=[0,1,2].map(j=>{const k=index[i+j];return [a.getX(k),a.getY(k),a.getZ(k)];});emit(dest,tri(...t));}
   g.dispose();
   // Shared 537 exterior sidewalk boundary: same-level photo-supported
   // plane only; the owner sidewalk and all road/curb triangles are fixed.
   if(dest===brickWalkway)for(let i=start;i<dest.length;i+=3){const v=dest.slice(i,i+3),p=weldMeasuredWalkBoundary(v,occupied.query([v[0]-.002,v[2]-.002,v[0]+.002,v[2]+.002]),1);dest[i+1]=p[1];}
   stats[key]=(stats[key]??0)+(dest.length-start)/9;
  }
  // Actual photo-supported shallow planted strips with low concrete edging.
  // Grade is a regularized fit to adjacent direct class2 returns plus a
  // modest visually estimated post-renovation soil/rim lift. No new wall
  // between 525 and 537; the measured lower terrace remains distinct.
  for(const bed of EDGEWOOD_537_PLANT_BEDS){
   const outer=[[bed.x0,bed.z0],[bed.x1,bed.z0],[bed.x1,bed.z1],[bed.x0,bed.z1]],e=.15,inner=[[bed.x0+e,bed.z0+e],[bed.x1-e,bed.z0+e],[bed.x1-e,bed.z1-e],[bed.x0+e,bed.z1-e]];
   const soil=(x,z)=>edgewood537BedSoil(bed,x,z);soil.detailAt=()=>true;
   const g=parkingPolygonGeometry({outer:inner,holes:[]},elev,{surfaceHeight:soil,fineSpacing:1.0}),a=g.attributes.position,ids=g.index.array,plantStart=sitePlant.length;
   for(let i=0;i<ids.length;i+=3){const t=[0,1,2].map(j=>{const k=ids[i+j];return [a.getX(k),a.getY(k),a.getZ(k)];});emit(sitePlant,tri(...t));}g.dispose();
   stats.edgewood537PlantTriangles=(stats.edgewood537PlantTriangles??0)+(sitePlant.length-plantStart)/9;
   const rim=p=>[p[0],edgewood537BedRim(bed,...p),p[1]],soilAt=p=>[p[0],edgewood537BedSoil(bed,...p),p[1]],bottom=p=>[p[0],edgewood537Ground(...p),p[1]];
   for(let i=0;i<4;i++){
    const j=(i+1)%4,n=Math.ceil(Math.hypot(outer[i][0]-outer[j][0],outer[i][1]-outer[j][1])/.5);
    for(let k=0;k<n;k++){
     const A=mix(outer[i],outer[j],k/n),B=mix(outer[i],outer[j],(k+1)/n),C=mix(inner[i],inner[j],k/n),D=mix(inner[i],inner[j],(k+1)/n),a=rim(A),b=rim(B),c=rim(C),d=rim(D),lo=bottom(A),hi=bottom(B),s=soilAt(C),t=soilAt(D);
     quad(siteBorder,a,b,c,d);
     // A low, original cast-concrete edging closes the observed planter
     // border; no speculative tall retaining wall. Record the actual rise
     // so the site can be held if measured/visual support is insufficient.
     const rise=Math.max(a[1]-lo[1],b[1]-hi[1]);stats.edgewood537MaxBorderRise=Math.max(stats.edgewood537MaxBorderRise??0,rise);
     if(rise>.004&&rise<=.32)siteBorder.push(...a,...lo,...b,...b,...lo,...hi);
     if(Math.min(c[1]-s[1],d[1]-t[1])>.004)siteBorder.push(...c,...d,...s,...d,...t,...s);
    }
   }
  }
 }
 // At the documented 541 brick facade, the mapped walk physically runs
 // to the threshold. Fill only the source-visible missing strip between
 // existing clipped public paving and the mapped building wall.
 if(paths.some(r=>String(r.osmWay??r.id)==='857688314')&&edges.some(e=>Math.hypot(e.a[0]-1665,e.a[2]+622)<20)){
  const adjacent=occupied.query(EDGEWOOD_541_WALK_BOUNDS),closest=(x,z)=>{let best=null;for(const {p} of adjacent)for(let i=0;i<p.length;i++){const q=project(p[i],p[(i+1)%p.length],x,z);if(q.d<1.2&&(!best||q.d<best.d))best={d:q.d,y:q.p[1]};}return best;};
  const pos=(u,v)=>{const x=1660.60+8.77*u,z0=-621.72-.085*u,z1=-619.94-.09*u,z=z0+(z1-z0)*v,q=edgewood541WalkTarget(x,z),h=q?.h??17.82,e=closest(x,z),t=e?clamp(1-e.d/.40,0,1):0;return [x,h+(e?e.y-h:0)*t*t*(3-2*t),z];};
  const start=brickWalkway.length,snap=v=>{const q=closest(v[0],v[2]);return q&&q.d<.012?[v[0],q.y,v[2]]:v;};
  for(let i=0;i<24;i++)for(let j=0;j<6;j++)quad(brickWalkway,pos(i/24,j/6),pos((i+1)/24,j/6),pos(i/24,(j+1)/6),pos((i+1)/24,(j+1)/6),false,snap);
  stats.edgewood541Walk=(brickWalkway.length-start)/9;
 }
 // The source layer-tagged terminal is visibly an ordinary same-level
 // Howell public sidewalk here. Emit only its measured local original
 // ribbon outside actual wall/road/earlier paving, with exact endpoint
 // boundary support. No other tagged path is reclassified.
 if(terminal541.length){
  const around=occupied.query(EDGEWOOD_541_SIDE_BOUNDS),closest=(x,z)=>{let best=null;for(const {p} of around)for(let i=0;i<p.length;i++){const q=project(p[i],p[(i+1)%p.length],x,z);if(q.d<.8&&(!best||q.d<best.d))best={d:q.d,y:q.p[1]};}return best;};
  const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);},lift=v=>{const [x,old,z]=v,n=edgewood541WalkTarget(x,z),g=edgewood541SideGrade(x,z),w=smooth((-599-z)/1.25),h=n?.h??g??old,e=closest(x,z),f=e?smooth(1-e.d/.55):0,y=old+(h-old)*w;return [x,y+(e?e.y-y:0)*f,z];};
  const snap=v=>{const e=closest(v[0],v[2]);return e&&e.d<.012?[v[0],e.y,v[2]]:v;};
  const start=walkway.length,sub=t=>{if(Math.max(len(t[0],t[1]),len(t[1],t[2]),len(t[2],t[0]))<.5){emit(walkway,tri(...t.map(lift)),occupied,true,false,snap);return;}const [a,b,c]=t,u=mix(a,b,.5),v=mix(b,c,.5),w=mix(c,a,.5);for(const q of [[a,u,w],[u,b,v],[w,v,c],[u,v,w]])sub(q);};
  for(const t of terminal541)sub(t);stats.edgewood541SideWalk=(walkway.length-start)/9;
 }
 // Direct 2024 aerial and public street photograph establish ordinary
 // continuous hardscape across this public shoulder. The narrow mapped
 // ribbon above stays in place; only its visible uncovered surround is
 // filled, clipped to the real current road and existing pavement.
 if(terminal541.length){
  const box=EDGEWOOD_541_SHOULDER_BOUNDS,adjacent=occupied.query(box),closest=(x,z)=>{let best=null;for(const {p} of adjacent)for(let i=0;i<p.length;i++){const q=project(p[i],p[(i+1)%p.length],x,z);if(q.d<.8&&(!best||q.d<best.d))best={d:q.d,y:q.p[1],p:q.p};}return best;};
  const edgeAt=z=>{let best=null;for(const e of roadEdges.query([1669,z-.015,1675,z+.015])){if(e.out[0]>-.25||String(e.piece.way)!=='9270206'&&!e.piece.junction)continue;const dz=e.b[2]-e.a[2];if(Math.abs(dz)<EPS)continue;const t=(z-e.a[2])/dz;if(t<-.00001||t>1.00001)continue;const v=mix(e.a,e.b,clamp(t,0,1));if(v[0]<1670||v[0]>1673.2001)continue;if(!best||v[0]<best[0])best=v;}return best;};
  const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);},wallAt=z=>1669.37+(1669.73-1669.37)*clamp((z+620.03)/20.58,0,1);
  const row=z=>{const e=edgeAt(z);if(!e)return null;const wall=wallAt(z),x0=wall,x1=e[0];return Array.from({length:13},(_,i)=>{const x=x0+(x1-x0)*i/12,source=edgewood541ShoulderGrade(x,z);if(source==null)return null;const width=x1-1672,tieStart=1672-.50*smooth((.90-width)/.90),t=clamp((x-tieStart)/Math.max(.001,x1-tieStart),0,1),h=source+(e[1]-source)*t,q=closest(x,z),s=q&&q.p?.[0]<1672?smooth(1-q.d/.45):0;return [x,h+(q?q.y-h:0)*s,z];});};
  const start=walkway.length,snap=v=>{const q=closest(v[0],v[2]);return q&&q.d<.012?[v[0],q.y,v[2]]:v;};
  let prev=null;for(let k=0;k<=56;k++){const z=box[1]+(box[3]-box[1])*k/56,p=row(z);if(!p||p.some(v=>!v)){prev=null;continue;}if(prev)for(let j=0;j+1<p.length;j++)quad(walkway,prev[j],prev[j+1],p[j],p[j+1],false,snap);prev=p;}
  stats.edgewood541Shoulder=(walkway.length-start)/9;
 }
 // Lowest priority apron fills the artificial terrain-road offset where no
 // actual sidewalk/path is present. Shared exact endpoints eliminate cracks.
 for(const [a,b,hillPromenade] of toeRows)quad(hillPromenade?promenadeVerge:verge,a.outer,b.outer,a.toe,b.toe);
 // The exact clipped road/path triangles meet a piecewise-linear ground
 // mesh. Where their *exposed* edge differs in grade, create an actual
 // sloped, wheel-supporting verge to the sampled ground. This is not a
 // painted cover or a substitute pavement: endpoints share the real edge,
 // toes sit on the exact underlying terrain, and all overlaps are clipped.
 if(hill||pcmWalkRange.length){
  // Only the surveyed existing PCM approach paving envelopes mask the
  // graded turf. Their asphalt is already physically supplied by the
  // parking mesh. Do not add a second surface over it.
  if(pcmWalkRange.length)for(const f of PCM_PUBLIC_PAVING)for(const {outer,holes} of f.polygons){
   const ring=outer.slice(0,-1),inners=holes.map(h=>h.slice(0,-1)),verts=[...ring,...inners.flat()];
   for(const t of ShapeUtils.triangulateShape(ring.map(p=>new Vector2(...p)),inners.map(h=>h.map(p=>new Vector2(...p)))))track(occupied,t.map(i=>[verts[i][0],0,verts[i][1]]));
  }
  // Three source-traced planted beds north of the mapped public crossing.
  // Existing road, footway and previously traced paving have priority.
  // A 14cm nominal concrete curb surrounds a mulched top, following the
  // actual adjacent physical road elevation, not a flat extruded slab.
  if(pcmWalkRange.length)for(const outer of PCM_PLANTED_BEDS){
   const inner=insetPcmBed(outer),collar=insetPcmBed(outer,-.27);
   const level=([x,z])=>{const g=groundAt(x,z),q=nearRoad(x,z,true);return Math.max(g+.016,Math.min(g+.20,q?.p[1]??g+.016));};
   const at=(p,raise)=>[p[0],level(p)+raise,p[1]],sample=(ring,i,t)=>mix(ring[i],ring[(i+1)%ring.length],t);
   // Continuous source-adjacent paving apron closes the toe to the curb;
   // clip it against existing lane/paving and the mapped footway.
   for(let i=0;i<outer.length;i++){
    const j=(i+1)%outer.length,n=Math.ceil(Math.max(Math.hypot(...outer[i].map((v,k)=>v-outer[j][k])),Math.hypot(...collar[i].map((v,k)=>v-collar[j][k])))/.45);
    for(let k=0;k<n;k++){
     const t=k/n,u=(k+1)/n,a=sample(outer,i,t),b=sample(outer,i,u),c=sample(collar,i,t),d=sample(collar,i,u),A=sample(inner,i,t),B=sample(inner,i,u);
     const ground=p=>[p[0],groundAt(...p)+.016,p[1]],collarStart=concreteWalkway.length;
     quad(concreteWalkway,ground(c),ground(d),at(a,0),at(b,0));
     for(let j=collarStart;j<concreteWalkway.length;j+=3){const q=nearRoad(concreteWalkway[j],concreteWalkway[j+2],true);if(q&&q.d<.035)concreteWalkway[j+1]=q.p[1];}
     const before=pcmBedCurb.length;quad(pcmBedCurb,at(a,.12),at(b,.12),at(A,.12),at(B,.12));
     // Only vertical faces on surviving, unclipped perimeter pieces.
     // Do not introduce curb walls into an original roadway/footway.
     for(let j=before;j<pcmBedCurb.length;j+=9){
      const face=[pcmBedCurb.slice(j,j+3),pcmBedCurb.slice(j+3,j+6),pcmBedCurb.slice(j+6,j+9)];
      for(let l=0;l<3;l++){const p=face[l],q=face[(l+1)%3],edgeA=[a[0],0,a[1]],edgeB=[b[0],0,b[1]];
       if(project(edgeA,edgeB,p[0],p[2]).d>.0001||project(edgeA,edgeB,q[0],q[2]).d>.0001||len(p,q)<.005)continue;
       // Face extends to precisely the collar elevation at the same edge.
       const P=[p[0],p[1]-.12,p[2]],Q=[q[0],q[1]-.12,q[2]];
       siteBorder.push(...P,...Q,...p,...p,...Q,...q);
      }
     }
    }
   }
   // Sweep the narrow convex bed with bounded 0.45m rows, retaining
   // every source vertex. Avoid four-way recursion on long skinny faces.
   const cuts=[...new Set(inner.map(p=>p[1]))].sort((a,b)=>a-b),rows=[];
   for(let i=1;i<cuts.length;i++){const n=Math.ceil((cuts[i]-cuts[i-1])/.45);for(let j=0;j<n;j++)rows.push(cuts[i-1]+(cuts[i]-cuts[i-1])*j/n);}rows.push(cuts.at(-1));
   const span=z=>{const xs=[];for(let i=0;i<inner.length;i++){const a=inner[i],b=inner[(i+1)%inner.length];if(Math.abs(a[1]-z)<1e-8)xs.push(a[0]);if((a[1]<z&&b[1]>z)||(a[1]>z&&b[1]<z))xs.push(a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]));}return [Math.min(...xs),Math.max(...xs)];};
   const m=Math.ceil((Math.max(...inner.map(p=>p[0]))-Math.min(...inner.map(p=>p[0])))/.45);
   const row=z=>{const [a,b]=span(z);return Array.from({length:m+1},(_,j)=>at([a+(b-a)*j/m,z],.095));};
   let a=row(rows[0]);for(const z of rows.slice(1)){const b=row(z);for(let j=0;j<m;j++)quad(pcmPlant,a[j],a[j+1],b[j],b[j+1]);a=b;}
  }
  // The orthophoto shows paved nose connections, not grass strips.
  // Retain exact existing footway/road/bed/paving triangles. Adaptively
  // subdivide the source quadrilateral and snap its clipped road edges.
  if(pcmWalkRange.length)for(const shape of [...PCM_BED_TIP_PAVING,...PCM_MOUTH_TIES]){
   const {material,ring}=shape,mouth=PCM_MOUTH_TIES.includes(shape);
   const dest=mouth?pcmMouthConcrete:material==='asphalt'?pcmTipAsphalt:pcmTipConcrete,start=dest.length;
   const lift=([x,z])=>{const g=groundAt(x,z)+.018,q=nearRoad(x,z,true),src=pcmGradeObservation(x,z),target=src?.layer==='upper'?Math.max(g,src.h-.025):g;
    const t=q?clamp(q.d/2.1,0,1):1,w=t*t*(3-2*t);return [x,mouth?g+.018:q?q.p[1]+(target-q.p[1])*w:target,z];};
   // Also clip against the existing *mapped* upper parking polygon,
   // in addition to the supplemental paving already registered.
   const block=new Spatial(),box=bounds(ring.map(p=>[p[0],0,p[1]]));
   for(const t of occupied.query(box))block.add(t,t.box);
   for(const lot of PCM_UPPER_LOTS){const r=lot.slice(0,-1);
    for(const ids of ShapeUtils.triangulateShape(r.map(p=>new Vector2(...p)),[]))track(block,ids.map(i=>[r[i][0],0,r[i][1]]));}
   const n=mouth?40:12,m=mouth?36:66,p=(u,v)=>lift(mix(mix(ring[0],ring[1],u),mix(ring[3],ring[2],u),v));
   for(let j=0;j<n;j++)for(let i=0;i<m;i++){
    const a=p(i/m,j/n),b=p((i+1)/m,j/n),c=p(i/m,(j+1)/n),d=p((i+1)/m,(j+1)/n);emit(dest,tri(a,b,c),block,false);emit(dest,tri(c,b,d),block,false);
   }
   for(let i=start;i<dest.length;i+=3){const q=nearRoad(dest[i],dest[i+2],true);if(q&&q.d<.035)dest[i+1]=q.p[1];else dest[i+1]=Math.max(dest[i+1],groundAt(dest[i],dest[i+2])+.018);}
   for(let i=start;i<dest.length;i+=9)track(occupied,[dest.slice(i,i+3),dest.slice(i+3,i+6),dest.slice(i+6,i+9)]);
  }
  // Source-confirmed grass and low raised concrete dividers share the
  // measured upper surface. Preserve lower road and mapped pavement;
  // low divider height is a nominal visual estimate from 2023 photo.
  if(pcmWalkRange.length)for(const {material,ring,rise} of PCM_WEST_TERRACE_BANDS){
   const dest=material==='lawn'?pcmTerraceLawn:pcmTerraceConcrete,start=dest.length,block=new Spatial(),box=bounds(ring.map(p=>[p[0],0,p[1]]));
   for(const t of occupied.query(box))block.add(t,t.box);
   for(const lot of PCM_UPPER_LOTS){const r=lot.slice(0,-1);for(const ids of ShapeUtils.triangulateShape(r.map(p=>new Vector2(...p)),[]))track(block,ids.map(i=>[r[i][0],0,r[i][1]]));}
   const p=(u,v)=>{const [x,z]=mix(mix(ring[0],ring[1],u),mix(ring[3],ring[2],u),v);return [x,groundAt(x,z)+.035+rise,z];},m=48,n=Math.ceil(Math.max(len([ring[0][0],0,ring[0][1]],[ring[3][0],0,ring[3][1]]),len([ring[1][0],0,ring[1][1]],[ring[2][0],0,ring[2][1]]))/.4);
   for(let j=0;j<n;j++)for(let i=0;i<m;i++){const a=p(i/m,j/n),b=p((i+1)/m,j/n),c=p(i/m,(j+1)/n),d=p((i+1)/m,(j+1)/n);emit(dest,tri(a,b,c),block,false);emit(dest,tri(c,b,d),block,false);}
   // Emit narrow concrete side faces only along surviving original
   // strip edges adjacent to source lawns, never across clipped road/lot.
   const sides=[[ring[0],ring[1]],[ring[3],ring[2]]],on=(p,a,b)=>Math.abs((b[0]-a[0])*(p[2]-a[1])-(b[1]-a[1])*(p[0]-a[0]))/Math.hypot(b[0]-a[0],b[1]-a[1])<1e-6;
   if(rise)for(let i=start;i<dest.length;i+=9){
    const t=[dest.slice(i,i+3),dest.slice(i+3,i+6),dest.slice(i+6,i+9)];
    for(let j=0;j<3;j++){const a=t[j],b=t[(j+1)%3];if(len(a,b)<.001||!sides.some(([u,v])=>on(a,u,v)&&on(b,u,v)))continue;
     const c=[a[0],a[1]-rise,a[2]],d=[b[0],b[1]-rise,b[2]];
     pcmTerraceFaces.push(...a,...b,...c,...c,...b,...d);
    }
   }
   for(let i=start;i<dest.length;i+=9)track(occupied,[dest.slice(i,i+3),dest.slice(i+3,i+6),dest.slice(i+6,i+9)]);
  }
  // The source shows one vegetated crest and a distinct pale lower
  // apron. Follow the existing physical terrain; no new connection or
  // grade replacement. At the actual lower road edge, use its exact
  // local sampled plane (only where the clipped geometry touches it).
  if(pcmWalkRange.length)for(const {material,ring} of PCM_WEST_FORE_EDGE){
   const hedge=material==='hedge',dest=hedge?pcmTerraceHedge:pcmTerraceLower,start=dest.length,block=new Spatial(),box=bounds(ring.map(p=>[p[0],0,p[1]]));
   for(const t of occupied.query(box))block.add(t,t.box);
   for(const lot of PCM_UPPER_LOTS){const r=lot.slice(0,-1);for(const ids of ShapeUtils.triangulateShape(r.map(p=>new Vector2(...p)),[]))track(block,ids.map(i=>[r[i][0],0,r[i][1]]));}
   const m=48,n=Math.ceil(Math.max(len([ring[0][0],0,ring[0][1]],[ring[3][0],0,ring[3][1]]),len([ring[1][0],0,ring[1][1]],[ring[2][0],0,ring[2][1]]))/.25);
   const grade=hedge?null:pcmLowerApronGrade(pieces);
   if(!hedge&&(!grade||ring.some(([x,z])=>!Number.isFinite(grade(x,z)))))continue;
   const lift=(x,z)=>hedge?groundAt(x,z)+.060:grade(x,z);
   const p=(u,v)=>{const [x,z]=mix(mix(ring[0],ring[1],u),mix(ring[3],ring[2],u),v);return [x,lift(x,z),z];};
   for(let j=0;j<n;j++)for(let i=0;i<m;i++){const a=p(i/m,j/n),b=p((i+1)/m,j/n),c=p(i/m,(j+1)/n),d=p((i+1)/m,(j+1)/n);emit(dest,tri(a,b,c),block,false);emit(dest,tri(c,b,d),block,false);}
   if(!hedge)for(let i=start;i<dest.length;i+=3)dest[i+1]=lift(dest[i],dest[i+2]);
   for(let i=start;i<dest.length;i+=9)track(occupied,[dest.slice(i,i+3),dest.slice(i+3,i+6),dest.slice(i+6,i+9)]);
  }
  // Source-traced vegetated grade break. Join the actual crest support
  // to the road-anchored lower apron, without a coarse terrain cliff.
  // Interpolation is intentionally a continuous grade estimate, not a
  // surveyed retaining wall, and only within the observed grass outline.
  if(pcmTerraceLower.length&&pcmTerraceHedge.length){
   const ring=PCM_WEST_SLOPE_RING,grade=pcmLowerApronGrade(pieces),block=new Spatial(),box=bounds(ring.map(p=>[p[0],0,p[1]]));
   for(const t of occupied.query(box))block.add(t,t.box);
   for(const lot of PCM_UPPER_LOTS){const r=lot.slice(0,-1);for(const ids of ShapeUtils.triangulateShape(r.map(p=>new Vector2(...p)),[]))track(block,ids.map(i=>[r[i][0],0,r[i][1]]));}
   const m=64,n=20,smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
   const row=u=>{const a=mix(ring[0],ring[1],u),b=mix(ring[3],ring[2],u);return {a,b,hi:groundAt(...a)+.060,lo:grade(...b)};};
   const rows=Array.from({length:m+1},(_,i)=>row(i/m));
   const p=(i,t)=>{const {a,b,hi,lo}=rows[i],[x,z]=mix(a,b,t),u=i/m,target=hi+(lo-hi)*smooth(t),g=groundAt(x,z),side=smooth(Math.min(u,1-u)*16),endpoint=smooth(Math.max(0,1-Math.min(t,1-t)*5)),w=Math.max(side,endpoint);return [x,g+(target-g)*w,z];};
   for(let j=0;j<n;j++)for(let i=0;i<m;i++){const a=p(i,j/n),b=p(i+1,j/n),c=p(i,(j+1)/n),d=p(i+1,(j+1)/n);emit(pcmTerraceSlope,tri(a,b,c),block,false);emit(pcmTerraceSlope,tri(c,b,d),block,false);}
   for(let i=0;i<pcmTerraceSlope.length;i+=9)track(occupied,[pcmTerraceSlope.slice(i,i+3),pcmTerraceSlope.slice(i+3,i+6),pcmTerraceSlope.slice(i+6,i+9)]);
  }
  const inside=(p,x,z)=>{const q=[x,0,z],d=area(p[0],p[1],p[2]);if(Math.abs(d)<EPS)return false;return area(q,p[1],p[2])/d>=-1e-4&&area(p[0],q,p[2])/d>=-1e-4&&area(p[0],p[1],q)/d>=-1e-4;};
  const covered=(x,z)=>{for(const t of occupied.query([x-.01,z-.01,x+.01,z+.01]))if(inside(t.p,x,z))return true;return false;};
  // Bound work to the audited pedestrian core, not all city paths.
  const active=(x,z)=>x>=-742&&x<=-600&&z>=-2645&&z<=-2468;
  for(const batch of [...(hill?[brickWalkway,concreteWalkway,sitePlant,siteBorder,walkway]:[]),...(pcmWalkRange.length?[pcmWalkRange]:[])]){
   for(let i=0;i<batch.length;i+=9){
    const t=[batch.slice(i,i+3),batch.slice(i+3,i+6),batch.slice(i+6,i+9)];
    for(let j=0;j<3;j++){
     const a=t[j],b=t[(j+1)%3],c=t[(j+2)%3],l=len(a,b);if(l<.025)continue;
     const m=mix(a,b,.5),pcm=batch===pcmWalkRange;if(!pcm&&!active(m[0],m[2]))continue;
     let nx=-(b[2]-a[2])/l,nz=(b[0]-a[0])/l;
     if(nx*(c[0]-m[0])+nz*(c[2]-m[2])>0){nx*=-1;nz*=-1;}
     for(let u=0,n=Math.ceil(l/.7);u<n;u++){
      const p=mix(a,b,u/n),q=mix(a,b,(u+1)/n),mid=mix(p,q,.5),x=mid[0],z=mid[2];
      // The actual authored building-stair toe and doorway are already
      // matched to the landing; do not excavate into the building footprint.
      if(nz<-.5&&(x>-690.7&&x<-683.2&&Math.abs(z+2570.93)<.23||x>-651.4&&x<-643.9&&Math.abs(z+2575.68)<.23))continue;
      if(covered(x+nx*.035,z+nz*.035))continue;
      const dh=Math.max(Math.abs(p[1]-groundAt(p[0],p[2])),Math.abs(q[1]-groundAt(q[0],q[2])));
      if(dh<(pcm ? .10 : .018))continue;
      const toe=v=>{const width=clamp(Math.abs(v[1]-groundAt(v[0],v[2]))*1.65,.14,1.65),px=v[0]+nx*width,pz=v[2]+nz*width;return [px,groundAt(px,pz)+.008,pz];};
      const target=pcm?pcmTurf:siteSeam,before=target.length;quad(target,p,q,toe(p),toe(q));
      if(target.length>before)stats[pcm?'pcmCrossingSeams':'hillSeams']++;
     }
    }
   }
  }
 }
 // The public PCM service ribbons are correctly excluded from the generic
 // sidewalk planner; their exposed road foundation still needs a source-
 // constrained graded turf transition. Existing pavement, lots and path
 // seams have priority. These approximate slopes share the physical batch,
 // not an expanded road or a new route.
 if(pcmWalkRange.length)for(const {a,b,c,d} of planPcmPublicVerge(pieces,groundAt)){
  const before=pcmTurf.length;quad(pcmTurf,a,b,c,d);if(pcmTurf.length>before)stats.pcmRoadVergeStrips++;
 }
 // Lower stair-to-promenade joins two independently measured planes.
 // There can be a few centimetres of vertical difference at their exact
 // shared footprint boundary. Close that physical joint using the actual
 // neighboring plane, never a blanket strip or fabricated flat pavement.
 if(hill){
  const keySet=new Set(),inArea=(x,z)=>x>=-689.6&&x<=-684.0&&z>=-2541.05&&z<=-2539.3;
  const weight=(t,x,z)=>{const d=area(...t),p=[x,0,z];if(Math.abs(d)<EPS)return null;const a=area(p,t[1],t[2])/d,b=area(t[0],p,t[2])/d;return [a,b,1-a-b];};
  const contains=(t,x,z)=>{const w=weight(t,x,z);return w&&Math.min(...w)>-1e-5;};
  const height=(t,x,z)=>weight(t,x,z).reduce((s,w,i)=>s+w*t[i][1],0);
  const pathAndRoad=[concreteWalkway,...pieces.filter(p=>p.hillPromenade||p.hillMeasuredService).map(p=>p.vertices)];
  for(const batch of pathAndRoad)for(let i=0;i<batch.length;i+=9){const t=[batch.slice(i,i+3),batch.slice(i+3,i+6),batch.slice(i+6,i+9)];
   for(let j=0;j<3;j++){
    const a=t[j],b=t[(j+1)%3],c=t[(j+2)%3],l=len(a,b);if(l<.005)continue;
    const m=mix(a,b,.5);if(!inArea(m[0],m[2]))continue;
    let nx=-(b[2]-a[2])/l,nz=(b[0]-a[0])/l;if(nx*(c[0]-m[0])+nz*(c[2]-m[2])>0){nx*=-1;nz*=-1;}
    for(let k=0,n=Math.ceil(l/.20);k<n;k++){
     const p=mix(a,b,k/n),q=mix(a,b,(k+1)/n),mid=mix(p,q,.5),x=mid[0]+nx*.003,z=mid[2]+nz*.003;
     if(!inArea(mid[0],mid[2]))continue;
     const candidates=[...occupied.query([x-.001,z-.001,x+.001,z+.001])].filter(v=>contains(v.p,x,z));
     if(!candidates.length)continue;
     const other=candidates.reduce((best,v)=>!best||Math.abs(height(v.p,x,z)-mid[1])<Math.abs(height(best.p,x,z)-mid[1])?v:best,null).p;
     const P=[p[0],height(other,p[0],p[2]),p[2]],Q=[q[0],height(other,q[0],q[2]),q[2]],dh=Math.max(Math.abs(P[1]-p[1]),Math.abs(Q[1]-q[1]));
     if(dh<.003||dh>.25)continue;
     const key=[xyzKey(p),xyzKey(q),xyzKey(P),xyzKey(Q)].sort().join('|');if(keySet.has(key))continue;keySet.add(key);
     siteInterfaces.push(...p,...q,...P,...P,...q,...Q);stats.hillInterfaces++;
    }
   }
  }
 }
 // Local measured correction applies identically to visible and collider
 // triangles. The old road/curb geometry is still authoritative.
 if(edgewood489Ground)for(const [surface,clearance] of [[verge,.03],[sidewalk,.045],[walkway,.045]]){
  const corrected=repairEdgewood489Pavement(surface,edgewood489Ground,{clearance,oldGroundAt:groundAt});
  surface.length=0;for(const v of corrected)surface.push(v);
 }
 if(edgewood489Ground){
  // The two independently graded path ribbons meet here. Use one field
  // on both sides of their exact clipped interface, anchored toward the
  // existing curb and the measured fine land. The old road is too high
  // locally to claim a surveyed ramp; retain it and distribute the
  // difference rather than copy a 20cm step into the walk intersection.
  const cornerGrade=(x,z)=>{const g=edgewood489Ground(x,z)+.052,q=nearRoad(x,z);return Math.max(g,q?q.p[1]+.12*rampFactor(q.p[0],q.p[2])-.14*Math.max(0,q.d-.13):g);};
  for(const surface of [sidewalk,walkway,verge]){const corrected=reconcileEdgewood489Corner(surface,cornerGrade);surface.length=0;for(const v of corrected)surface.push(v);}
 }
 // 760 Spring: measured continuous concrete apron is a local replacement,
 // not a raised overlay. Compute exactly matched longitudinal ends from
 // the already-emitted generic ground/walk/verge, and then partition only
 // overlapping ground-level walk/verge triangles. Existing curb/road
 // surfaces are separate protected geometry.
 const spring760Apron=[];
 if(pieces.some(p=>String(p.way)==='234013259'&&!p.structure&&!p.tunnel&&p.layer===0)){
  const site=[-170,-2974,-154,-2904],local=box=>intersects(box,site);
  const oldIndex=new Spatial(),protectedIndex=new Spatial(),apronIndex=new Spatial();
  const groundBatches=[sidewalk,walkway,brickWalkway,concreteWalkway,verge];
  const scan=(batch,fn)=>{for(let i=0;i+8<batch.length;i+=9){
   const t=[Array.from(batch.slice(i,i+3)),Array.from(batch.slice(i+3,i+6)),Array.from(batch.slice(i+6,i+9))],box=bounds(t);
   if(local(box)&&Math.abs(area(...t))>EPS)fn(t,box);
  }};
  for(const batch of groundBatches)scan(batch,(t,box)=>oldIndex.add({p:t},box));
  scan(curb,(t,box)=>protectedIndex.add({p:t},box));
  for(const p of pieces)if(groundRoad(p))scan(p.vertices,(t,box)=>protectedIndex.add({p:t},box));
  for(const mesh of reservedMeshes)if(mesh)for(let i=0;i<mesh.indices.length;i+=3){
   const t=[0,1,2].map(j=>Array.from(mesh.vertices.slice(mesh.indices[i+j]*3,mesh.indices[i+j]*3+3))),box=bounds(t);
   if(local(box)&&Math.abs(area(...t))>EPS)protectedIndex.add({p:t},box);
  }
  const oldSurface=(x,z)=>{
   let h=groundAt(x,z);const box=[x-.001,z-.001,x+.001,z+.001],v=[x,0,z];
   for(const {p} of oldIndex.query(box)){const sign=area(...p)>0?1:-1;
    if(p.every((a,j)=>sign*area(a,p[(j+1)%3],v)>=-EPS))h=Math.max(h,heightOn(p,x,z));
   }
   return h;
  };
  const sectionBreaks=(z,west,east)=>{
   const out=[];
   for(const {p} of oldIndex.query([west,z-.001,east,z+.001]))for(let i=0;i<3;i++){
    const a=p[i],b=p[(i+1)%3];
    if(z<Math.min(a[2],b[2])-EPS||z>Math.max(a[2],b[2])+EPS)continue;
    if(Math.abs(b[2]-a[2])<EPS){out.push(a[0],b[0]);continue;}
    out.push(a[0]+(b[0]-a[0])*clamp((z-a[2])/(b[2]-a[2]),0,1));
   }
   return out;
  };
  const apron=buildSpring760Apron(pieces,groundAt,oldSurface,sectionBreaks);
  for(const [a,b,c] of apron.triangles)emit(spring760Apron,tri(a,b,c),protectedIndex,false);
  scan(spring760Apron,(t,box)=>apronIndex.add({p:t},box));
  if(spring760Apron.length){
   for(const batch of groundBatches){
    const replacement=[];
    for(let i=0;i+8<batch.length;i+=9){
     const t=[batch.slice(i,i+3),batch.slice(i+3,i+6),batch.slice(i+6,i+9)],box=bounds(t);
     if(!local(box)||Math.abs(area(...t))<EPS){replacement.push(...batch.slice(i,i+9));continue;}
     let polys=[t];
     for(const a of apronIndex.query(box)){if(!intersects(box,a.box))continue;polys=polys.flatMap(p=>intersects(bounds(p),a.box)?subtract(p,a.p):[p]);if(!polys.length)break;}
     if(polys.length===1&&polys[0]===t)replacement.push(...batch.slice(i,i+9));
     else for(const p of polys)for(let j=1;j<p.length-1;j++){const q=tri(p[0],p[j],p[j+1]);if(Math.abs(area(...q))>EPS)replacement.push(...q.flat());}
    }
    batch.length=0;for(const v of replacement)batch.push(v);
   }
   for(const v of spring760Apron)concreteWalkway.push(v);
   stats.spring760ApronTriangles=spring760Apron.length/9;stats.spring760UnsupportedRows=apron.unsupported;
  }
 }
 if(edgewood537Ground)for(const [surface,clearance] of [[verge,.03],[sidewalk,.045],[walkway,.045]]){
  const corrected=repairEdgewood537Pavement(surface,edgewood537Ground,prior541GroundAt??groundAt,clearance);surface.length=0;for(const v of corrected)surface.push(v);
 }
 stats.sidewalkTriangles=sidewalk.length/9;
 const batches=[sidewalk,curb,verge,midtownAsphaltApron,pcmApproachApron,pcmPlant,pcmBedCurb,pcmTipAsphalt,pcmTipConcrete,pcmMouthConcrete,pcmTerraceLawn,pcmTerraceConcrete,pcmTerraceFaces,pcmTerraceHedge,pcmTerraceLower,pcmTerraceSlope,promenadeVerge,walkway,brickWalkway,concreteWalkway,stairWalls,stairCheekTop,stairCheekWalls,sitePlant,siteBorder,siteSeam,pcmTurf,siteInterfaces],vertices=new Float32Array(batches.reduce((s,p)=>s+p.length,0));let i=0;for(const p of batches){vertices.set(p,i);i+=p.length;}
 return {spring760Apron:new Float32Array(spring760Apron),pcmMouthConcrete:new Float32Array(pcmMouthConcrete),pcmTerraceLawn:new Float32Array(pcmTerraceLawn),pcmTerraceConcrete:new Float32Array(pcmTerraceConcrete),pcmTerraceFaces:new Float32Array(pcmTerraceFaces),pcmTerraceHedge:new Float32Array(pcmTerraceHedge),pcmTerraceLower:new Float32Array(pcmTerraceLower),pcmTerraceSlope:new Float32Array(pcmTerraceSlope),pcmTipAsphalt:new Float32Array(pcmTipAsphalt),pcmTipConcrete:new Float32Array(pcmTipConcrete),pcmPlant:new Float32Array(pcmPlant),pcmBedCurb:new Float32Array(pcmBedCurb),pcmTurf:new Float32Array(pcmTurf),pcmApproachApron:new Float32Array(pcmApproachApron),treePits,midtownAsphaltApron:new Float32Array(midtownAsphaltApron),sidewalk:new Float32Array(sidewalk),curb:new Float32Array(curb),walkway:new Float32Array(walkway),verge:new Float32Array(verge),bridgeWalkway:new Float32Array(bridgeWalkway),brickWalkway:new Float32Array(brickWalkway),concreteWalkway:new Float32Array(concreteWalkway),stairWalls:new Float32Array(stairWalls),stairCheekTop:new Float32Array(stairCheekTop),stairCheekWalls:new Float32Array(stairCheekWalls),sitePlant:new Float32Array(sitePlant),siteBorder:new Float32Array(siteBorder),siteSeam:new Float32Array(siteSeam),siteInterfaces:new Float32Array(siteInterfaces),promenadeVerge:new Float32Array(promenadeVerge),promenadeRoad:new Float32Array(pieces.filter(p=>p.hillPromenade||p.hillMeasuredService).flatMap(p=>p.vertices)),stats,physical:{vertices,indices:Uint32Array.from({length:vertices.length/3},(_,i)=>i)}};
}

// Cut only the portions of the existing ground that would otherwise sit on
// top of the surveyed/modelled paved surfaces. This avoids masking terrace
// stair treads with interpolated terrain or vegetation. Bridge walkways are
// intentionally excluded: the surface beneath an elevated bridge remains.
export function* createPavementTerrainClipperWork(pavement,{west=-808,east=-586,north=-2750,south=-2450,closeEdges=true,forceClip=false,onlyTypes=null,exposedClosure=false,preserveVerticalOutsideSite=false,preserveAllVertical=false}={}){
 const index=new Spatial(),sites=[[west,north,east,south],...(pavement?.stats?.circaTerraceRisers?[[212,-2842,228,-2817]]:[]),...(pavement?.stats?.cafeFrontageTriangles?[[1536,-624,1558,-599]]:[]),...(pavement?.stats?.edgewood525FrontageTriangles?[[1614,-624,1631.7,-610]]:[]),...(pavement?.stats?.edgewood541Walk?[EDGEWOOD_541_WALK_BOUNDS]:[]),...(pavement?.stats?.edgewood541SideWalk?[EDGEWOOD_541_SIDE_BOUNDS]:[]),...(pavement?.stats?.edgewood541Shoulder?[EDGEWOOD_541_SHOULDER_BOUNDS]:[])],inSite=box=>sites.some(site=>intersects(box,site)),types=onlyTypes??['sidewalk','walkway','brickWalkway','concreteWalkway','stairWalls','stairCheekTop','siteBorder','sitePlant','curb','promenadeRoad','promenadeVerge','siteSeam'];
 // Reject out-of-site triangles using their identical numeric bounds before
 // allocating points/boxes. Yield bounded index construction in staged views;
 // synchronous physical terrain callers retain the same deterministic index.
 let triangles=0;
 for(const type of types){const a=pavement?.[type]??[];for(let i=0;i+8<a.length;i+=9){if(++triangles%512===0)yield;
  const loX=Math.min(a[i],a[i+3],a[i+6]),hiX=Math.max(a[i],a[i+3],a[i+6]),loZ=Math.min(a[i+2],a[i+5],a[i+8]),hiZ=Math.max(a[i+2],a[i+5],a[i+8]);
  if(!sites.some(b=>loX<b[2]-EPS&&hiX>b[0]+EPS&&loZ<b[3]-EPS&&hiZ>b[1]+EPS))continue;
  const p=[[a[i],a[i+1],a[i+2]],[a[i+3],a[i+4],a[i+5]],[a[i+6],a[i+7],a[i+8]]];if(Math.abs(area(...p))<EPS)continue;
  index.add({p,minY:Math.min(a[i+1],a[i+4],a[i+7])},[loX,loZ,hiX,hiZ]);
 }}
 function* clipMeshWork(mesh){
  const {vertices:v,indices:idx}=mesh,out=[],indices=[],uv=[],cache=new Map(),wallKeys=new Set();let cuts=0,terrainClosures=0;
  const vertex=p=>{const k=xyzKey(p);let i=cache.get(k);if(i===undefined){i=out.length/3;cache.set(k,i);out.push(...p);uv.push(p[0]/5,p[2]/5);}return i;};
  const weight=(t,x,z)=>{const d=area(...t),p=[x,0,z];if(Math.abs(d)<EPS)return null;const a=area(p,t[1],t[2])/d,b=area(t[0],p,t[2])/d;return [a,b,1-a-b];};
  const contains=(t,x,z)=>{const w=weight(t,x,z);return w&&Math.min(...w)>-1e-5;};
  const height=(t,x,z)=>{const w=weight(t,x,z);return w.reduce((s,v,i)=>s+v*t[i][1],0);};
  const cross2=(a,b)=>a[0]*b[1]-a[1]*b[0];
  // Within the measured café site, remove only terrain that actually
  // intersects or sits above the specific paved plane. Deleting the
  // entire projected overlap from a sloped terrain triangle can expose a
  // hole under the elevated part of that same paving along its edge.
  const cafeAbove=(poly,face)=>{
   const overlap=intersection(poly,face);if(!overlap.length)return [poly];
   const distance=p=>p[1]-height(face,p[0],p[2])+.018,cut=[];
   for(let i=0;i<overlap.length;i++){
    const a=overlap[i],b=overlap[(i+1)%overlap.length],u=distance(a),v=distance(b);
    if(u>=0)cut.push(a);
    if((u>0&&v<0)||(u<0&&v>0))cut.push(mix(a,b,u/(u-v)));
   }
   if(cut.length<3||polygonArea(cut)<EPS)return [poly];
   let parts=[poly];for(let i=1;i<cut.length-1;i++){
    const t=[cut[0],cut[i],cut[i+1]];if(Math.abs(area(...t))<EPS)continue;
    parts=parts.flatMap(p=>subtract(p,t));
   }
   return parts;
  };
  // The surviving terrain polygon edge is a real cut boundary if its
  // outward side touches a paved plane and its inward side is unpaved.
  // Split along *actual* pavement triangle intersections, then join the
  // precise ground and pavement planes. These vertical interface triangles
  // close the geometric volume and preserve both measured surface grades.
  const closePolygon=(poly,candidates)=>{
   const center=poly.reduce((s,p)=>[s[0]+p[0]/poly.length,s[1]+p[1]/poly.length,s[2]+p[2]/poly.length],[0,0]);
   for(let j=0;j<poly.length;j++){
    const p=poly[j],q=poly[(j+1)%poly.length],l=len(p,q);if(l<.004)continue;
    const r=[q[0]-p[0],q[2]-p[2]],mid=mix(p,q,.5),box=bounds([p,q]),near=candidates.filter(t=>box[0]<=t.box[2]+.008&&box[2]>=t.box[0]-.008&&box[1]<=t.box[3]+.008&&box[3]>=t.box[1]-.008);
    if(!near.length)continue;
    let nx=-r[1]/l,nz=r[0]/l;if(nx*(center[0]-mid[0])+nz*(center[2]-mid[2])>0){nx*=-1;nz*=-1;}
    const ts=[0,1];
    for(const item of near)for(let i=0;i<3;i++){
     const a=item.p[i],b=item.p[(i+1)%3],t=[b[0]-a[0],b[2]-a[2]],delta=[a[0]-p[0],a[2]-p[2]],d=cross2(r,t);
     if(Math.abs(d)>1e-9){const f=cross2(delta,t)/d,g=cross2(delta,r)/d;if(f>1e-6&&f<1-1e-6&&g>=-1e-6&&g<=1+1e-6)ts.push(f);}
     else if(Math.abs(cross2(delta,r))/l<.002){for(const endpoint of [a,b]){const f=((endpoint[0]-p[0])*r[0]+(endpoint[2]-p[2])*r[1])/(l*l);if(f>1e-6&&f<1-1e-6)ts.push(f);}}
    }
    ts.sort((a,b)=>a-b);for(let i=1;i<ts.length;i++){
     const f0=ts[i-1],f1=ts[i];if((f1-f0)*l<.003)continue;
     const a=mix(p,q,f0),b=mix(p,q,f1),c=mix(a,b,.5),probe=Math.min(.004,(f1-f0)*l/3);
     const outer=near.filter(t=>contains(t.p,c[0]+nx*probe,c[2]+nz*probe));
     if(!outer.length||near.some(t=>contains(t.p,c[0]-nx*probe,c[2]-nz*probe)))continue;
     const plane=outer.reduce((best,t)=>!best||Math.abs(height(t.p,c[0],c[2])-c[1])<Math.abs(height(best.p,c[0],c[2])-c[1])?t:best,null).p;
     const A=[a[0],height(plane,a[0],a[2]),a[2]],B=[b[0],height(plane,b[0],b[2]),b[2]];
     if(Math.max(Math.abs(A[1]-a[1]),Math.abs(B[1]-b[1]))<.005)continue;
     // A clip polygon can share a collinear boundary segment with a second
     // triangle; deduplicate exact closure faces, avoiding z-fighting.
     const k=[xyzKey(a),xyzKey(b),xyzKey(A),xyzKey(B)].sort().join('|');if(wallKeys.has(k))continue;wallKeys.add(k);
     if(exposedClosure||pavement?.stats?.cafeFrontageTriangles&&c[0]>=1536&&c[0]<=1558&&c[2]>=-624&&c[2]<=-599||pavement?.stats?.edgewood525FrontageTriangles&&c[0]>=1614&&c[0]<=1631.7&&c[2]>=-624&&c[2]<=-610||pavement?.stats?.edgewood541Walk&&edgewood541WalkTarget(c[0],c[2])||pavement?.stats?.edgewood541SideWalk&&edgewood541SideGrade(c[0],c[2])!=null||pavement?.stats?.edgewood541Shoulder&&edgewood541ShoulderGrade(c[0],c[2])!=null){
      // The visible face must point toward the lower of the two real
      // surfaces. For a cut apron below terrain, that means outward from
      // the surviving land; for the opposite case it means inward.
      // Split a polarity crossing exactly so the two triangles cannot
      // self-overlap within the vertical interface plane.
      const add=(p,q,P,Q)=>{
       const da=P[1]-p[1],db=Q[1]-q[1],dir=(da+db)<0?1:-1;
       const face=(u,v,w)=>{const U=v.map((x,i)=>x-u[i]),V=w.map((x,i)=>x-u[i]),dot=dir*((U[1]*V[2]-U[2]*V[1])*nx+(U[0]*V[1]-U[1]*V[0])*nz);if(Math.abs(dot)<1e-10)return;const i=vertex(u),j=vertex(v),k=vertex(w);indices.push(...(dot>0?[i,j,k]:[i,k,j]));};
       face(p,q,P);face(P,q,Q);
      };
      const da=A[1]-a[1],db=B[1]-b[1];
      if(da*db<0){const t=da/(da-db),M=mix(a,b,t);add(a,M,A,M);add(M,b,M,B);}
      else add(a,b,A,B);
     }else {const ia=vertex(a),ib=vertex(b),iA=vertex(A),iB=vertex(B);indices.push(ia,ib,iA,iA,ib,iB);}
     terrainClosures++;
    }
   }
  };
  for(let i=0;i<idx.length;i+=3){if(i&&i%384===0)yield;const tri0=[idx[i],idx[i+1],idx[i+2]].map(j=>[v[j*3],v[j*3+1],v[j*3+2]]),box=bounds(tri0);let polys=[tri0],candidates=[];
   // A later horizontal surface subtraction must not discard a real
   // vertical interface previously closed outside its own site. Keep the
   // exact indexed triangle and winding, not a second duplicate wall.
   if(Math.abs(area(...tri0))<EPS&&(preserveAllVertical||preserveVerticalOutsideSite&&!inSite(box))){indices.push(...tri0.map(vertex));continue;}
   if(inSite(box)){const height=Math.max(...tri0.map(p=>p[1]));candidates=[...index.query([box[0]-.008,box[1]-.008,box[2]+.008,box[3]+.008])];
    for(const other of candidates){if(!forceClip&&height<other.minY-.025||!intersects(box,other.box))continue;const next=[];for(const p of polys){const before=polygonArea(p),localCafe=pavement?.stats?.cafeFrontageTriangles&&intersects(other.box,[1536,-624,1558,-599])||pavement?.stats?.edgewood525FrontageTriangles&&intersects(other.box,[1614,-624,1631.7,-610])||pavement?.stats?.edgewood541Walk&&intersects(other.box,EDGEWOOD_541_WALK_BOUNDS)||pavement?.stats?.edgewood541SideWalk&&intersects(other.box,EDGEWOOD_541_SIDE_BOUNDS)||pavement?.stats?.edgewood541Shoulder&&intersects(other.box,EDGEWOOD_541_SHOULDER_BOUNDS),parts=localCafe&&!forceClip?cafeAbove(p,other.p):subtract(p,other.p);if(parts.reduce((s,x)=>s+polygonArea(x),0)<before-EPS)cuts++;next.push(...parts);}polys=next;if(!polys.length)break;}
   }
   for(const p of polys){for(let j=1;j+1<p.length;j++){if(Math.abs(area(p[0],p[j],p[j+1]))<EPS)continue;indices.push(vertex(p[0]),vertex(p[j]),vertex(p[j+1]));}if(closeEdges&&candidates.length)closePolygon(p,candidates);}
  }
  return cuts||terrainClosures?{vertices:new Float32Array(out),indices:new Uint32Array(indices),uv:new Float32Array(uv),terrainCuts:cuts,terrainClosures}:mesh;
 }
 // Physical callers retain the synchronous API and consume the exact
 // same loop, vertex cache, face order and closures. Staged scenery alone
 // can suspend input-triangle batches without installing partial geometry.
 const clipMesh=mesh=>finishViewWork(clipMeshWork(mesh));
 // Staged visual meshes outside *every* active site cannot have a cut
 // or closure. Return the original object before allocating clip buffers.
 // The physical synchronous callable above deliberately skips this scan.
 clipMesh.work=function* visualClipMeshWork(mesh){
  const v=mesh?.vertices,idx=mesh?.indices,validArray=a=>(Array.isArray(a)||ArrayBuffer.isView(a))&&Number.isInteger(a.length)&&a.length>=3&&a.length%3===0;
  if(validArray(v)&&validArray(idx)&&sites.every(b=>b.every(Number.isFinite)&&b[0]<=b[2]&&b[1]<=b[3])){
   let w=Infinity,n=Infinity,e=-Infinity,s=-Infinity,valid=true;
   for(let i=0;i<v.length;i+=3){
    if(i&&i%24576===0)yield;
    const x=v[i],y=v[i+1],z=v[i+2];if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z)){valid=false;break;}
    w=Math.min(w,x);e=Math.max(e,x);n=Math.min(n,z);s=Math.max(s,z);
   }
   // Strict disjointness only; touching or overlapping an active site
   // retains the original exact clipped-loop semantics.
   if(valid&&sites.every(b=>e<b[0]||w>b[2]||s<b[1]||n>b[3])){
    for(let i=0;i<idx.length;i++){
     if(i&&i%24576===0)yield;
     if(!Number.isInteger(idx[i])||idx[i]<0||idx[i]>=v.length/3){valid=false;break;}
    }
    if(valid)return mesh;
   }
  }
  return yield* clipMeshWork(mesh);
 };return clipMesh;
}

// Exact emitted 760 Spring concrete replaces terrain in its narrow
// public footprint alone. No other site or building terrain is cut here.
export function createSpring760TerrainClipper(pavement,{closeEdges=true}={}){
 if(!pavement?.spring760Apron?.length)return land=>land;
 return createPavementTerrainClipper(pavement,{west:-170,east:-154,north:-2974,south:-2904,onlyTypes:['spring760Apron'],forceClip:true,exposedClosure:true,preserveAllVertical:true,closeEdges});
}
export const createPavementTerrainClipper=(...args)=>finishViewWork(createPavementTerrainClipperWork(...args));

// The exact observed lower apron supplants generic interpolated terrain
// only in its clipped source footprint, on both render and collider.
// Close the real edge interface; no changes to existing road surfaces.
export function integratePcmTerraceLowerGround(land,pavement){
 if(!pavement?.pcmTerraceLower?.length)return land;
 return createPavementTerrainClipper(pavement,{west:1955,east:1975,north:-2536,south:-2527,forceClip:true,onlyTypes:['pcmTerraceLower','pcmTerraceSlope'],exposedClosure:true,preserveVerticalOutsideSite:true})(land);
}
