import {planPeachtreeHotelExterior,createPeachtreeHotelExterior} from './atlanta-peachtree-hotel.js';
import {createOneGeorgiaCenterFacade} from './atlanta-one-georgia-center.js';
import {distantFacadeSpec,distantFacadeUV} from './atlanta-distant-facade.js';
import {redundantStackWindows} from './atlanta-stack-window-ownership.js';
import {facadeCadencePartBounds,regularizeFacadeCadence} from './atlanta-facade-cadence.js';
import {isCommercialRowPublicExterior,createCommercialRowPublicExterior,partitionCommercialRowVisual} from './atlanta-commercial-row-exterior.js';
import {isRenaissancePublicExterior,createRenaissancePublicExterior} from './atlanta-renaissance-exterior.js';
import {partitionBiltmoreVisual,createBiltmorePublicExterior} from './atlanta-biltmore-exterior.js';
import {EDGEWOOD_537_FORECOURT_GROUND,edgewood537ForecourtWithin} from './atlanta-edgewood-537-forecourt.js';
import {CAMPUS_WALK_SITE_GROUND} from './atlanta-campus-walk-ground.js';
import {REDEEMER_SITE_GROUND} from './atlanta-redeemer-ground.js';
import {MIDTOWN_SITE_GROUND} from './atlanta-midtown-ground.js';
import {MUSEUM_SITE_GROUND} from './atlanta-museum-ground.js';
import {EDGEWOOD_541_WALK_GROUND,EDGEWOOD_541_SIDE_GROUND,EDGEWOOD_541_SHOULDER_GROUND,EDGEWOOD_541_FINAL_ROW_GROUND,edgewood541WalkGroundTie} from './atlanta-edgewood-541-frontage.js';
import {CAFE_SITE_GROUND} from './atlanta-edgewood-cafe-frontage.js';
import {EDGEWOOD_525_SITE_GROUND} from './atlanta-edgewood-525-frontage.js';
import {EDGEWOOD_SITE_GROUND} from './atlanta-edgewood-public-ground.js';
import {EDGEWOOD_537_ID,EDGEWOOD_537_PUBLIC_FRONTAGE_DATUM} from './atlanta-edgewood-537-exterior.js';
import {EDGEWOOD_489_LOT_GROUND} from './atlanta-edgewood-lot.js';
import {SPRING760_SITE_GROUND} from './atlanta-spring760-site.js';
import {applyAtlantaBillboardAd} from './atlanta-billboard-ads.js';
import {NORTH_PATH_SITE_GROUND} from './atlanta-north-path-ground.js';
import {PCM_SITE_GROUND} from './atlanta-pcm-site.js';
import {integratePcmTurfVisual} from './atlanta-pcm-turf-mesh.js';
import {reconcileRoadTerrain} from './atlanta-road-terrain.js';
import {STADIUM_FIELD_GROUND} from './atlanta-stadium-ground.js';
import {regradeHillServicePieces} from './atlanta-hill-service.js';
import {createAdaptiveGround,adaptiveGroundMesh,siteGridIntersects} from './atlanta-site-ground.js';
import {prepareGroundIndex,meshHeightNear} from './atlanta-physical-region.js';
import {mergeSurfaceTriangles} from './atlanta-road-network.js';
import {HILL_APPROACH_POINTS} from './atlanta-hill-scale.js';
import {shadeTurf,turfColors} from './atlanta-ground-material.js';
import {finishViewWork,finishViewWorkAsync} from './atlanta-view-work.js';
import {resolveAtlantaBuildingVolumes} from './atlanta-building-volumes.js';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {visualBuildings} from './atlanta-tile-store.js';
import {buildRoadSurfaces} from './atlanta-road-network.js';
import {northPathCrossingPaint,northPathBikePaint} from './atlanta-path-reference-crossings.js';
import {roadMarkings,mappedStripCrossings,signalPaintExclusions} from './atlanta-road-markings.js';
import {reviewedDashPhases,reviewedPieceDashPhase} from './atlanta-reviewed-dash-phase.js';
import {mappedReviewedStopBars} from './atlanta-reviewed-stop-bars.js';
import {collectAtlantaSignalSites,createAtlantaStaticSignalView} from './atlanta-ambient-signal-view.js';
import {planAtlantaRoadsideSigns,createAtlantaRoadsideSignView} from './atlanta-roadside-signs.js';
import {mountAtlantaRoadsideSigns} from './atlanta-roadside-sign-mount.js';
import {buildingStyle,facadeWindows} from './atlanta-building-style.js';
import {buildingVerticalEnvelope,buildingBaseHeight,elevatedRoofSupport} from './atlanta-building-envelope.js';
import {buildingFoundationVertices} from './atlanta-building-foundation.js';
import {windowGlowCode} from './atlanta-window-glow.js';
import {facadeFinish,facadeUV,sceneFacadeMaterial,scenePhysicalFacadeMaterial,sceneFacadeWindowMaterial} from './atlanta-facade-material.js';
import {roofProfile,withoutRoofTopCap,splitFlatRoofCap} from './atlanta-building-roof.js';
import {createAtlantaLandmark,ATLANTA_LANDMARKS,EDGEWOOD_485_PUBLIC_FRONTAGE_DATUM,EDGEWOOD_487_PUBLIC_FRONTAGE_DATUM,EDGEWOOD_489_PUBLIC_FRONTAGE_DATUM,createAtlantaSupplementalBuildings} from './atlanta-landmarks.js';
import {buildBridgeGeometry} from './atlanta-bridge-geometry.js';
import {buildAtlantaPavements,isRoadsidePiece,sampleDistrictGround,createPavementTerrainClipper,createSpring760TerrainClipper,integratePcmTerraceLowerGround} from './atlanta-pavement.js';
import {foundationVertices,varsityRetainingWall} from './atlanta-site-grades.js';
import {regradeHillPromenadePieces,HILL_PROMENADE_WAYS} from './atlanta-hill-promenade.js';
import {roadFoundationVertices} from './atlanta-road-foundations.js';
import {varsityFrontage,isVarsityServiceWay} from './atlanta-varsity-site.js';
export function createAtlantaSceneBuilder(elev,mat,rawElev=elev,{siteGrid=null,externalGroundAt=null,buildingGroundAt=null,facadeMaterial=null,flatRoofDetail=false,dynamicLandmarkLOD=false,windowLighting=false,roadsideLandMesh=null,windowCadence=false}={}){
let latestPieces=[],latestPavement=null,latestGround=null,contextGround=null,cafeGround=null,latestSignalRows=[],pendingRoadsideSigns=null;
function triangles(v,color){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));const uv=new Float32Array(v.length/3*2);for(let i=0;i<v.length;i+=3){uv[i/3*2]=v[i]/6;uv[i/3*2+1]=v[i+2]/6}g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.computeVertexNormals();const mesh=new THREE.Mesh(turfColors.has(color)?shadeTurf(g):g,mat(color));mesh.receiveShadow=true;return mesh}
function land(cx,cz,r=1000,spacing=12){
 let source;
 if(latestGround)source=integratePcmTerraceLowerGround(createPavementTerrainClipper(latestPavement)(adaptiveGroundMesh(latestGround)),latestPavement);
 else{
  const n=Math.ceil(2*r/spacing)+1,vs=[],idx=[];
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=cx-r+i*spacing,z=cz-r+j*spacing;vs.push(x,(elev(x,z)??0)-.75,z);if(i&&j){const a=j*n+i;idx.push(a-n-1,a-1,a-n,a-n,a-1,a)}}
  source={vertices:new Float32Array(vs),indices:new Uint32Array(idx)};
 }
 source=createSpring760TerrainClipper(latestPavement)(source);
 const corrected=reconcileRoadTerrain(source,latestPieces,latestPavement);
 if(latestPavement)latestPavement.roadTerrainCuts=corrected.cuts;
 const m=integratePcmTurfVisual(corrected.land,latestPavement),g=new THREE.BufferGeometry();
 if(pendingRoadsideSigns){const {group,plan,roadGround}=pendingRoadsideSigns;pendingRoadsideSigns=null;group.add(createAtlantaRoadsideSignView(mountAtlantaRoadsideSigns(plan,{pavement:latestPavement,land:m,roadGround})));}
 g.setAttribute('position',new THREE.BufferAttribute(m.vertices,3));g.setIndex(new THREE.BufferAttribute(m.indices,1));
 const uv=m.uv??new Float32Array(m.vertices.length/3*2);
 if(!m.uv)for(let i=0;i<m.vertices.length;i+=3){uv[i/3*2]=m.vertices[i]/5;uv[i/3*2+1]=m.vertices[i+2]/5;}
 g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.computeVertexNormals();return new THREE.Mesh(shadeTurf(g),mat('#869578'));
}
// The driving district already computed these visual batches together
// with its physical bridge meshes. Reuse only complete, well-formed
// prepared visuals; other callers retain the original construction path.
function validPreparedBridgeVisual(rows){
 if(!Array.isArray(rows))return false;
 for(const row of rows){
  const v=row?.vertices;
  if(typeof row?.color!=='string'||!/^#[0-9a-f]{6}$/i.test(row.color)||!(Array.isArray(v)||ArrayBuffer.isView(v))||!Number.isInteger(v.length)||v.length%9!==0)return false;
  for(let i=0;i<v.length;i++)if(!Number.isFinite(v[i]))return false;
 }
 return true;
}
function* surfacePaintWork(data,g,cx,cz,prebuilt=null,sidewalkMesh=null,preparedBridgeVisual=null){
 pendingRoadsideSigns=null;
 const radius=740,roads=data.roads.filter(r=>r.points.some(([x,z])=>Math.hypot(x-cx,z-cz)<radius+150));
 const pieces=prebuilt??buildRoadSurfaces(roads,elev,{step:6,paths:data.paths,controls:data.controls,reservedServiceWays:siteGrid?HILL_PROMENADE_WAYS:null}).nearby(cx,cz,radius),batches=new Map();
 if(!prebuilt){regradeHillPromenadePieces(pieces,siteGrid,elev);regradeHillServicePieces(pieces,siteGrid);}
 latestPieces=pieces;
 const signalCuts=signalPaintExclusions(roads,data.controls),dashPhases=reviewedDashPhases(data.roads,data.controls),pathPaint=northPathCrossingPaint(data.paths??[],pieces,elev);
 const siteGrids=[STADIUM_FIELD_GROUND,PCM_SITE_GROUND,NORTH_PATH_SITE_GROUND,REDEEMER_SITE_GROUND,MIDTOWN_SITE_GROUND,MUSEUM_SITE_GROUND,EDGEWOOD_SITE_GROUND,CAMPUS_WALK_SITE_GROUND,SPRING760_SITE_GROUND],near=g=>siteGridIntersects(g,cx-1000,cz-1000,cx+1000,cz+1000);
 let priorCafeGround=null,priorMeasuredGround=null;const local541=[EDGEWOOD_541_WALK_GROUND,EDGEWOOD_541_SHOULDER_GROUND,EDGEWOOD_541_SIDE_GROUND].some(near),full537=edgewood537ForecourtWithin(cx,cz,1000),measuredExteriors=[EDGEWOOD_489_LOT_GROUND,...(full537?[EDGEWOOD_537_FORECOURT_GROUND]:[])];
 if(!prebuilt&&[siteGrid,...siteGrids,CAFE_SITE_GROUND,EDGEWOOD_525_SITE_GROUND,EDGEWOOD_541_WALK_GROUND,EDGEWOOD_541_SHOULDER_GROUND,EDGEWOOD_541_SIDE_GROUND,...measuredExteriors].some(near)){
  const roadIndex=prepareGroundIndex(mergeSurfaceTriangles(pieces)),options={baseGroundAt:(x,z)=>(elev(x,z)??-20)-.75,cx,cz,radius:1000,spacing:12,siteGrid,roadSurfaceAt:(x,z,y)=>meshHeightNear([roadIndex],x,z,y,1.5)};
  contextGround=[siteGrid,...siteGrids].some(near)?createAdaptiveGround({...options,siteGrids}):null;
  priorCafeGround=(near(CAFE_SITE_GROUND)||near(EDGEWOOD_525_SITE_GROUND))?createAdaptiveGround({...options,siteGrids:[...siteGrids,CAFE_SITE_GROUND,EDGEWOOD_525_SITE_GROUND]}):contextGround;
  cafeGround=local541?createAdaptiveGround({...options,siteGrids:[...siteGrids,CAFE_SITE_GROUND,EDGEWOOD_525_SITE_GROUND,EDGEWOOD_541_WALK_GROUND,EDGEWOOD_541_SHOULDER_GROUND,EDGEWOOD_541_SIDE_GROUND]}):priorCafeGround;
  priorMeasuredGround=measuredExteriors.some(near)?createAdaptiveGround({...options,siteGrids:[...siteGrids,CAFE_SITE_GROUND,EDGEWOOD_525_SITE_GROUND,...measuredExteriors]}):priorCafeGround;
  latestGround=local541?createAdaptiveGround({...options,siteGrids:[...siteGrids,CAFE_SITE_GROUND,EDGEWOOD_525_SITE_GROUND,EDGEWOOD_541_WALK_GROUND,EDGEWOOD_541_SHOULDER_GROUND,EDGEWOOD_541_FINAL_ROW_GROUND,EDGEWOOD_541_SIDE_GROUND,...measuredExteriors]}):measuredExteriors.some(near)?priorMeasuredGround:cafeGround;
 }else latestGround=cafeGround=contextGround=null;

 const add=(c,vertices,dy=0)=>{if(!batches.has(c))batches.set(c,[]);let a=batches.get(c);for(let i=0;i<vertices.length;i+=3)a.push(vertices[i],vertices[i+1]+dy,vertices[i+2])};
let i=0;for(const piece of pieces){if(++i%128===0)yield 'road:surface-batch';const color=piece.hillPromenade?'#aaa79d':(piece.highway.startsWith('motorway')||piece.highway.startsWith('trunk')&&piece.spec?.oneWay!==0)?'#42474a':piece.highway==='service'?(isVarsityServiceWay(piece.way)?'#737570':'#797a76'):'#636664';add(color,piece.vertices,0);if(!isRoadsidePiece(piece))add('#777871',roadFoundationVertices(piece,elev));for(const m of roadMarkings(piece,signalCuts.get(piece.roadId),pathPaint.nodes,reviewedPieceDashPhase(piece,dashPhases)))add(m.colour==='white'?'#edede1':'#dfbc51',m.vertices,0)}
 const stripCrossings=mappedStripCrossings(roads,pieces,data.controls,pathPaint.nodes);
 for(const m of stripCrossings)add('#edede1',m.vertices);
 for(const m of mappedReviewedStopBars(roads,pieces,data.controls,stripCrossings))add('#edede1',m.vertices);
 for(const m of pathPaint.paint)add('#edede1',m.vertices);
 const bridgeVisual=Array.isArray(prebuilt)&&validPreparedBridgeVisual(preparedBridgeVisual)?preparedBridgeVisual:buildBridgeGeometry(pieces,elev,data.paths).visual,frontage=varsityFrontage(pieces,elev);yield 'road:crossings-bridge-frontage';
 add('#b5b3a8',frontage.sidewalk);add('#737570',frontage.driveway);add('#bdbab0',frontage.curb);
 for(const structure of bridgeVisual)add(structure.color,structure.vertices);
 if(rawElev!==elev&&Math.hypot(cx+190,cz+2517)<radius)add('#a4a29a',varsityRetainingWall(rawElev,elev));
 const sidewalk=sidewalkMesh??buildAtlantaPavements(pieces,data.paths.filter(r=>r.points.some(([x,z])=>Math.hypot(x-cx,z-cz)<radius+10)),elev,{groundAt:local541?edgewood541WalkGroundTie(priorCafeGround?.groundAt??sampleDistrictGround(elev,cx,cz,1000,12,-.75),cafeGround?.groundAt??sampleDistrictGround(elev,cx,cz,1000,12,-.75)):cafeGround?.groundAt??sampleDistrictGround(elev,cx,cz,1000,12,-.75),prior541GroundAt:local541?(priorCafeGround?.groundAt??sampleDistrictGround(elev,cx,cz,1000,12,-.75)):null,reservedMeshes:[frontage.physical],edgewood489Ground:near(EDGEWOOD_489_LOT_GROUND)?latestGround?.groundAt:null,edgewood537Ground:full537?priorMeasuredGround?.groundAt:null});
 latestPavement=sidewalk;add('#636664',sidewalk.midtownAsphaltApron??[]);add('#797a76',sidewalk.pcmApproachApron??[]);add('#657747',sidewalk.pcmTerraceLawn??[]);add('#c2bcaf',sidewalk.pcmTerraceConcrete??[]);add('#a9a69c',sidewalk.pcmTerraceFaces??[]);add('#657747',sidewalk.pcmTerraceHedge??[]);add('#c2bcaf',sidewalk.pcmTerraceLower??[]);add('#797a76',sidewalk.pcmTipAsphalt??[]);add('#c2bcaf',sidewalk.pcmTipConcrete??[]);add('#c2bcaf',sidewalk.pcmMouthConcrete??[]);add('#93816b',sidewalk.pcmPlant??[]);add('#c2bfb5',sidewalk.pcmBedCurb??[]);add('#dfbc51',northPathBikePaint(data.paths??[],sidewalk,elev));add('#b5b3a8',sidewalk.sidewalk);add('#bdbab0',sidewalk.curb);add('#aaa99e',sidewalk.walkway);add('#aaa99e',sidewalk.bridgeWalkway);add('#8b8a77',sidewalk.verge);add('#8b8a77',sidewalk.promenadeVerge??[]);add('#ad8a70',sidewalk.brickWalkway??[]);add('#c2bcaf',sidewalk.concreteWalkway??[]);add('#a9a69c',sidewalk.stairWalls??[]);add('#c0bdb0',sidewalk.stairCheekTop??[]);add('#a8a69c',sidewalk.stairCheekWalls??[]);add('#657747',sidewalk.sitePlant??[]);add('#c2bfb5',sidewalk.siteBorder??[]);add('#869578',sidewalk.siteSeam??[]);add('#aaa79d',sidewalk.siteInterfaces??[]);
 for(const [c,v] of batches){if(v.length)g.add(triangles(v,c));yield 'road:material-geometry';}
 const signGround=prepareGroundIndex(mergeSurfaceTriangles(pieces)),signDistrict={roadGround:signGround,terrainAt:externalGroundAt??latestGround?.groundAt??((x,z)=>(elev(x,z)??0)-(prebuilt ? .85 : .75))};yield 'road:signal-ground-index';
 latestSignalRows=collectAtlantaSignalSites(data,signDistrict,cx,cz);yield 'road:signal-sites';
 const signPlan=planAtlantaRoadsideSigns(data,signDistrict,cx,cz,{reservedPoles:latestSignalRows.map(r=>r.site)});yield 'road:sign-plan';
 if(prebuilt){g.add(createAtlantaRoadsideSignView(mountAtlantaRoadsideSigns(signPlan,{pavement:sidewalk,land:roadsideLandMesh,roadGround:signGround})));yield 'road:sign-mesh';}
 else{pendingRoadsideSigns={group:g,plan:signPlan,roadGround:signGround};}
 return pieces.length;
}
function shapeFor(b){const s=new THREE.Shape(b.ring.map(([x,z])=>new THREE.Vector2(x,-z)));for(const h of b.holes??[])s.holes.push(new THREE.Path(h.map(([x,z])=>new THREE.Vector2(x,-z))));return s}
function* buildingWork(data,g,cx,cz,prebuiltVolumes=null){
 const batches=new Map(),windows=new Map(),stackEntries=[],ids=new Set(Object.keys(ATLANTA_LANDMARKS)),raw=(!prebuiltVolumes||prebuiltVolumes.buildings.some(b=>['886034013','1456790600'].includes(String(b.id))))?visualBuildings(data.buildings):null,baseVolumes=prebuiltVolumes??resolveAtlantaBuildingVolumes(raw,ids),resolved=raw?partitionCommercialRowVisual(raw,partitionBiltmoreVisual(raw,baseVolumes)):baseVolumes,visual=resolved.buildings.filter(b=>b.ring.some(([x,z])=>Math.hypot(x-cx,z-cz)<760));
 // Keep common Lambert/optional physical material paths and shared textures.
 // Plan from the full loaded resolved pair before the view-radius filter. A
 // visible podium remains low even when the narrower tower crosses the fringe.
 const hotelPlan=planPeachtreeHotelExterior(resolved.buildings,elev);
 const cadenceParts=windowCadence?facadeCadencePartBounds(data.buildings):null;
 const genericFacade=facadeMaterial??(mat('#a5aaa8').isMeshStandardMaterial?scenePhysicalFacadeMaterial:sceneFacadeMaterial);
 let landmarks=0,workCount=0,unsupportedRoofCaps=0,omittedInvalidVolumes=0;yield 'building:prepare-volumes';
 // Authored registry landmarks are much heavier than ordinary envelopes.
 // Flush preceding generic work, isolate each model, then resume the same
 // 14-item generic batches. Geometry, model construction and order stay
 // identical; a single unusually heavy authored model can still overrun.
 for(const b of visual){const authored=ids.has(String(b.id))||!!b.biltmorePublicExterior||isRenaissancePublicExterior(b)||isCommercialRowPublicExterior(b);if(authored){workCount=0;yield 'building:geometry-batch';}else if(++workCount%14===0)yield 'building:geometry-batch';const p=b.ring[0],distance=Math.hypot(p[0]-cx,p[1]-cz),s=buildingStyle(b),actualGround=latestGround?.groundAt??externalGroundAt,publicFrontage=['173532783','108693219','108693220','108693212'].includes(String(b.id)),landmarkElev=String(b.id)===EDGEWOOD_537_ID?()=>EDGEWOOD_537_PUBLIC_FRONTAGE_DATUM:String(b.id)==='665458585'?()=>EDGEWOOD_489_PUBLIC_FRONTAGE_DATUM:String(b.id)==='665458584'?()=>EDGEWOOD_487_PUBLIC_FRONTAGE_DATUM:String(b.id)==='665458583'?()=>EDGEWOOD_485_PUBLIC_FRONTAGE_DATUM:publicFrontage?(actualGround??sampleDistrictGround(elev,cx,cz,1000,12,-.75)):(HILL_APPROACH_POINTS[String(b.id)]||String(b.id)==='r18436011:0')&&actualGround?actualGround:elev,landmark=createCommercialRowPublicExterior(b,{detail:dynamicLandmarkLOD?'lod':distance<300?'near':'far'})??createRenaissancePublicExterior(b,{detail:dynamicLandmarkLOD?'lod':distance<300?'near':'far'})??createBiltmorePublicExterior(b,{detail:dynamicLandmarkLOD?'lod':distance<300?'near':'far'})??createAtlantaLandmark(b,landmarkElev,{detail:dynamicLandmarkLOD?'lod':distance<300?'near':'far'});
  if(landmark){
   if(!landmark.userData.openStructure&&!landmark.userData.authoredFoundation&&!['234941899','234941900'].includes(String(b.id))){const v=foundationVertices(b.ring,landmark.position.y,actualGround??elev,actualGround?0:.85);if(v.length)g.add(triangles(v,'#918b83'));}
   applyAtlantaBillboardAd(landmark);g.add(landmark);landmarks++;yield 'building:landmark-single';continue;
  }
  const base=buildingBaseHeight(b.visualBaseRing?{...b,ring:b.visualBaseRing}:b,elev),roof=roofProfile(b,s,{detail:distance<300?"near":"far"}),shape=shapeFor(b),envelope=buildingVerticalEnvelope(b,s,roof);
  if(!envelope.valid){if(envelope.roofOnly)unsupportedRoofCaps++;else omittedInvalidVolumes++;continue;}
  if(envelope.elevatedRoof&&!elevatedRoofSupport(b,envelope,base,visual,elev).supported){unsupportedRoofCaps++;continue;}
  const {roofTop,minHeight,shapedRoof}=envelope,geo=new THREE.ExtrudeGeometry(shape,{depth:Math.max(.05,roofTop-minHeight),bevelEnabled:false,steps:1});geo.rotateX(-Math.PI/2);geo.translate(0,base+minHeight,0);
  const enqueue=(color,geometry,role='wall',eligibleFlatCap=false,distant=null)=>{const finish=distant?.finish??facadeFinish(s,role,{flatRoofDetail:flatRoofDetail&&eligibleFlatCap}),key=color+'|'+finish;if(distant)distantFacadeUV(geometry,base,distant);else facadeUV(geometry,finish);if(!batches.has(key))batches.set(key,{color,finish,geos:[]});batches.get(key).geos.push(geometry)};
  const triangleGeo=values=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(values,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(values.length/3*2),2));g.computeVertexNormals();g.translate(0,base,0);return g};
  const flatCap=shapedRoof?null:splitFlatRoofCap(geo);
  const oneGeorgia=flatCap?createOneGeorgiaCenterFacade(b,base,envelope,{near:distance<300}):null,hotel=flatCap?createPeachtreeHotelExterior(hotelPlan,b,{near:distance<300}):null;
  if(shapedRoof){const body=withoutRoofTopCap(geo);enqueue(s.wallColor,body);if(body!==geo)geo.dispose();}else if(flatCap){if(oneGeorgia||hotel){flatCap.wall.dispose();g.add(oneGeorgia??hotel);}else enqueue(s.wallColor,flatCap.wall,'wall',false,distantFacadeSpec(b,s,envelope,distance));geo.dispose();}else enqueue(s.wallColor,geo);
  if(envelope.supports){for(const [x,z] of b.ring.slice(0,-1).filter((_,i)=>i%2===0)){const ground=elev(x,z)??base,top=base+minHeight,height=Math.max(.3,top-ground);const post=new THREE.BoxGeometry(.18,height,.18).toNonIndexed();post.translate(x,ground+height/2,z);enqueue('#777a75',post);}}
  const emittedGround=buildingGroundAt??actualGround??sampleDistrictGround(elev,cx,cz,1000,12,-.75);
  const foundation=envelope.foundation?buildingFoundationVertices(b,base,emittedGround):[];if(foundation.length){const g=triangleGeo(foundation);g.translate(0,-base,0);enqueue('#918b83',g,'foundation');}
  if(shapedRoof){enqueue(s.roofColor,triangleGeo(roof.vertices),'roof');if(roof.gableWalls.length)enqueue(s.wallColor,triangleGeo(roof.gableWalls));}
  else if(hotel)flatCap.roof.dispose();
  else if(flatCap)enqueue(s.roofColor,flatCap.roof,'roof',!envelope.roofOnly&&['retail','office','hospitality','institutional'].includes(s.type)&&(!b.tags?.['roof:material']||['bitumen','tar_paper','asphalt','rubber'].includes(b.tags['roof:material'])));
  else {const face=new THREE.ShapeGeometry(shape).toNonIndexed();face.rotateX(-Math.PI/2);face.translate(0,base+roofTop+.075,0);enqueue(s.roofColor,face,'roof')}

  const facadeRows=envelope.windows?facadeWindows(b,{distance,limit:450,style:s,roof,lightingMetadata:windowLighting}):[];
  const sharedStack=!authored&&b.stackBaseRing&&!envelope.roofOnly&&!shapedRoof?{building:b,base,minHeight,roofTop,style:s,windows:[]}:null;
  for(const w of windowCadence&&!authored?regularizeFacadeCadence(b,facadeRows,s,cadenceParts):facadeRows){if(w.y-w.height*.5<minHeight-.01)continue;if(!windows.has(w.profile))windows.set(w.profile,[]);if(windows.get(w.profile).length<10000){const row={...w,y:w.y+base,...(oneGeorgia||hotel?{sourceExteriorReplaced:true}:{}),...(windowLighting?{glow:windowGlowCode(b.id,s.type,w)}:{})};windows.get(w.profile).push(row);sharedStack?.windows.push(row);}}
  if(sharedStack?.windows.length)stackEntries.push(sharedStack);
 }
 // Apply ownership after the original per-profile cap: no later unrelated
 // windows are admitted by freed slots, and all surviving rows retain order.
 const redundantWindows=redundantStackWindows(stackEntries);if(redundantWindows.size)for(const [profile,rows]of windows)windows.set(profile,rows.filter(w=>!redundantWindows.has(w)));
 for(const {color,finish,geos:a} of batches.values()){const geometry=mergeGeometries(a,false);if(geometry){const mesh=new THREE.Mesh(geometry,genericFacade(color,finish));mesh.userData.atlantaBuilding=true;g.add(mesh);}a.forEach(x=>x.dispose());yield 'building:material-merge';}
 for(const [profile,rows] of windows){const a=rows.filter(w=>!w.sourceExteriorReplaced);if(!a.length)continue;const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),sceneFacadeWindowMaterial(profile),a.length),obj=new THREE.Object3D(),tone=new THREE.Color();mesh.userData.atlantaWindow=true;if(windowLighting)mesh.userData.atlantaWindowGlow={profile,codes:Uint8Array.from(a,w=>w.glow)};for(let i=0;i<a.length;i++){const w=a[i];obj.position.set(w.x,w.y,w.z);obj.rotation.set(0,w.yaw,0);obj.scale.set(w.width,w.height,1);obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);const v=[.84,.94,1,1.08][w.variant];mesh.setColorAt(i,tone.setRGB(v,v,v));}g.add(mesh);yield 'building:window-instances';}
 const supplemental=createAtlantaSupplementalBuildings({cx,cz,radius:760,verticalOrigin:300,detail:"near"});if(supplemental.length)g.add(...supplemental);
 return {count:visual.length-unsupportedRoofCaps-omittedInvalidVolumes+supplemental.length,landmarks:landmarks+supplemental.length,outlineVolumesRemoved:resolved.outlines,overlapPartsRemoved:resolved.overlapParts,unsupportedRoofCaps,omittedInvalidVolumes};
}
function signals(data,g,cx,cz){
 // Static scenery uses the same physically cleared roadside placement as
 // the timed ambient view. No inactive signal pole in the middle of traffic.
 if(!latestPieces.length)return;
 // Static neighborhood render has unlit lenses; true ambient game phases
 // are provided by AtlantaAmbientSignalView. The same candidate sites were
 // reserved when placing independent roadside signs.
 g.add(createAtlantaStaticSignalView(latestSignalRows));
}

return {land,surfaceAndPaint:(...args)=>finishViewWork(surfacePaintWork(...args)),surfaceAndPaintAsync:(...args)=>finishViewWorkAsync(surfacePaintWork(...args)),buildings:(...args)=>finishViewWork(buildingWork(...args)),buildingsAsync:(...args)=>finishViewWorkAsync(buildingWork(...args)),signals,roadPieces:()=>latestPieces,pavementMeshes:()=>latestPavement,landSurface:()=>latestGround?{...latestGround,contextGround}:null};
}
