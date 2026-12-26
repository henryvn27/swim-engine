import {createEdgewood537PlantingView} from './atlanta-edgewood-537-planting.js';
import {ATLANTA_WIRE_PILOT_ROAD_IDS,ATLANTA_WIRE_PILOT_LAYOUT,illustrativeWireRoad,decorativeWireTreeClear,planIllustrativeWiresWork,addIllustrativeWires} from './atlanta-decorative-wires.js';
import {planPublicBarriersWork,addPublicBarriers} from './atlanta-public-barriers.js';
import {streetFurnitureGroundWork,planAtlantaStreetFurnitureWork,addAtlantaStreetFurniture} from './atlanta-street-furniture.js';
import {pcmPavingForSite,pcmParkingSurfaceOptions} from './atlanta-pcm-site.js';
import {EDGEWOOD_489_PAVED_ID,edgewoodObservedPaving,edgewoodLotSurfaceGrade} from './atlanta-edgewood-lot.js';
import {shadeTurf,turfColors} from './atlanta-ground-material.js';
import {drapeLandcoverWork} from './atlanta-landcover-drape.js';
import {sampleDistrictGround,createPavementTerrainClipperWork,createSpring760TerrainClipper} from './atlanta-pavement.js';
import {createRoadTerrainClipper} from './atlanta-road-terrain.js';
import {finishViewWork,finishViewWorkAsync,labelViewWork} from './atlanta-view-work.js';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {treeExclusionsWork,treeSpacing} from './atlanta-tree-placement.js';
import {treeTravelIndexWork,fitTreeTravelClearance} from './atlanta-tree-travel-clearance.js';
import {dmSmithBayIndex} from './atlanta-dm-smith-bay-clearance.js';
import {buildingClearanceIndexWork,fitTreeCrown} from './atlanta-tree-clearance.js';
import {treeMeshWork,treeDefaultRadius,treeSpeciesProfile,treeCrownGeometry,lowFoliageMaterial,treeCrownBands,TREE_PROFILES} from './atlanta-tree-models.js';
import {ATLANTA_LANDMARKS,ATLANTA_HILL_SUPPLEMENTAL} from './atlanta-landmarks.js';
import {parkingPolygonGeometry,parkingGroundMesh,isSurfaceParking,parkingGroundSupport,parkingUsesGroundSupport,parkingSharesRoadLevel} from './atlanta-parking-surface.js';
import {buildPcmOvalLandscape,planPcmShrubs,planPcmTerraceHedge,pcmLandscapeNear} from './atlanta-pcm-oval-landscape.js';
import {pcmOvalParkingPaint} from './atlanta-pcm-oval-paint.js';
import {pcmParkingPaint} from './atlanta-pcm-parking-paint.js';
import {mappedParkingGrade} from './atlanta-parking-connections.js';
import {serviceFanParkingGrade} from './atlanta-parking-road-interface.js';
import {isPcmMeasuredParkingLot,pcmMeasuredParkingGrade} from './atlanta-pcm-parking-grade.js';
import {varsityGroundPaint,varsityParkingGrade,isVarsityParkingLot} from './atlanta-varsity-site.js';
export function pointInRing(x,z,ring){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside}return inside}
export function polygonIntersectsDisc(p,x,z,r){
 if(!(r>0)||p.outer.length<3)return false;
 const rr=r*r,outer=p.outer;let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
 for(const a of outer){const dx=a[0]-x,dz=a[1]-z;if(dx*dx+dz*dz<rr)return true;minX=Math.min(minX,a[0]);maxX=Math.max(maxX,a[0]);minZ=Math.min(minZ,a[1]);maxZ=Math.max(maxZ,a[1]);}
 const bx=Math.max(minX-x,0,x-maxX),bz=Math.max(minZ-z,0,z-maxZ);if(bx*bx+bz*bz>=rr)return false;
 const nearEdge=ring=>ring.some((a,i)=>{const b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],d=dx*dx+dz*dz,t=d?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/d)):0;return (x-a[0]-t*dx)**2+(z-a[1]-t*dz)**2<rr;});
 if(nearEdge(outer))return true;
 if(!pointInRing(x,z,outer))return false;
 return !(p.holes??[]).some(h=>pointInRing(x,z,h)&&!nearEdge(h));
}
const inside=(p,x,z)=>pointInRing(x,z,p.outer)&&!(p.holes??[]).some(h=>pointInRing(x,z,h));
const rand=n=>{let x=Math.sin(n*127.1+311.7)*43758.5453123;return x-Math.floor(x)};
function shape(p){const s=new THREE.Shape(p.outer.map(([x,z])=>new THREE.Vector2(x,-z)));for(const h of p.holes??[])s.holes.push(new THREE.Path(h.map(([x,z])=>new THREE.Vector2(x,-z))));return s}
function* sceneryWork(data,group,elev,mat,cx,cz,radius=760,{world={},canopy=[],roadPieces=[],campusTrees=[],parkingMesh=null,landGrid=null,pavement=null,onVisualTreeBounds=null}={}){
 const batches=new Map(),trees=[];
 const nearby=(x,z)=>Math.hypot(x-cx,z-cz)<radius;
 const siteGrade=varsityParkingGrade(roadPieces,elev),genericGrade=parkingMesh?null:mappedParkingGrade(roadPieces,elev),pcmGrade=parkingMesh?null:pcmMeasuredParkingGrade(roadPieces,elev),fanGrade=parkingMesh?null:serviceFanParkingGrade(roadPieces,genericGrade),pcmFanGrade=parkingMesh?null:serviceFanParkingGrade(roadPieces,pcmGrade),supportedGrade=parkingGroundSupport(fanGrade,elev,landGrid?landGrid.contextGround??{...landGrid,cx,cz}:null),pavedLots=edgewoodObservedPaving(pcmPavingForSite(data.parking,cx,cz,radius),cx,cz,radius);
 const supplemental=ATLANTA_HILL_SUPPLEMENTAL.map(b=>({polygons:[{outer:b.ring,holes:[]}]}));const allBuildings=[...(world.buildings??[]),...supplemental];yield 'scenery:site-prep';// Separate the existing index builders so costly synchronous insertions
 // cannot monopolize district staging. Their finished query closures
 // retain the same source order and are never used while partial.
 const blocked=yield* labelViewWork(treeExclusionsWork({...world,buildings:allBuildings,roadPieces}),'scenery:road-building-exclusion-index');yield 'scenery:road-building-exclusion-index';
 const pavingBlocked=yield* labelViewWork(treeExclusionsWork({pavement}),'scenery:pavement-exclusion-index');yield 'scenery:pavement-exclusion-index';
 const blockedEstimated=yield* labelViewWork(treeExclusionsWork({parking:pavedLots}),'scenery:parking-exclusion-index');yield 'scenery:parking-exclusion-index';
 // Source-supported custom landmark overhangs must also be kept clear.
 const envelopes=(world.buildings??[]).flatMap(b=>{const e=ATLANTA_LANDMARKS[String(b.id).replace(/^w/,'')]?.siteEnvelope;if(!e)return [];
  return (b.polygons??[]).map(p=>{const xs=p.outer.map(q=>q[0]),zs=p.outer.map(q=>q[1]),a=Math.min(...xs)-(e.west??0),b=Math.max(...xs)+(e.east??0),c=Math.min(...zs)-(e.north??0),d=Math.max(...zs)+(e.south??0);return {polygons:[{outer:[[a,c],[b,c],[b,d],[a,d],[a,c]]}]};});});
 const clearance=yield* labelViewWork(buildingClearanceIndexWork([...allBuildings,...envelopes]),'scenery:building-clearance-index');yield 'scenery:building-clearance-index';let step=0;
 const roadTravelIndex=yield* labelViewWork(treeTravelIndexWork(roadPieces,pavement),'scenery:tree-travel-index');
 const bayIndex=dmSmithBayIndex(world.buildings??[],landGrid?.groundAt??elev),travelIndex=bayIndex?(x,z,r)=>[...roadTravelIndex(x,z,r),...bayIndex(x,z,r)]:roadTravelIndex;
 const baseTreeGround=landGrid?.groundAt??(landGrid?sampleDistrictGround(elev,cx,cz,landGrid.radius,landGrid.spacing,landGrid.offset):elev);
 const treeGround=(x,z)=>pavement?.treePits?.find(p=>Math.hypot(p.x-x,p.z-z)<.15)?.y??baseTreeGround(x,z);
 let travelTrimmed=0,travelUnresolved=0,travelRetained=0,travelRaised=0,travelMeasuredRaised=0,travelRadiusReduced=0;
 const exactSpacing=treeSpacing([],1.0),inventorySpacing=treeSpacing([],2.4),estimatedSpacing=treeSpacing([],4.8);
 let removedStems=0,pavingConflicts=0,trimmedCrowns=0,minCrownClearance=Infinity;
 const addTree=t=>{
  if(pavingBlocked(t.x,t.z)){removedStems++;pavingConflicts++;return false;}
  if(blocked(t.x,t.z)||exactSpacing.near(t.x,t.z)){removedStems++;return false;}
  const height=t.height??t.h??8,visualProfile=treeSpeciesProfile({...t,height}),radius=t.radius??treeDefaultRadius({...t,height,visualProfile});
  let fitted=fitTreeCrown({...t,height,visualProfile,radius:Math.max(.8,Math.min(radius,height*.8))},clearance);
  if(!fitted){removedStems++;return false;}if(fitted.trimmed)trimmedCrowns++;
  const originalFit=fitted,renderGround=treeGround(t.x,t.z)??0;fitted=fitTreeTravelClearance(fitted,renderGround,travelIndex,treeCrownBands(visualProfile),TREE_PROFILES[visualProfile].base,clearance);fitted={...fitted,renderGround};
  if(fitted.travelTrimmed){travelTrimmed++;travelRetained+=fitted.travelRetained;const originalBase=Math.max(1,Math.min(fitted.height-.8,fitted.crownBase??fitted.height*TREE_PROFILES[visualProfile].base));if(fitted.renderCrownBase>originalBase+1e-6){travelRaised++;if(fitted.crownBase!=null)travelMeasuredRaised++;}if(fitted.crownRadius<originalFit.crownRadius-1e-6)travelRadiusReduced++;}if(fitted.travelClearanceUnresolved)travelUnresolved++;
  minCrownClearance=Math.min(minCrownClearance,clearance(fitted.cx,fitted.cz,Math.max(22,fitted.crownRadius+10)).d-fitted.crownRadius);
  trees.push(fitted);exactSpacing.add(fitted);estimatedSpacing.add(fitted);if(fitted.inventory)inventorySpacing.add(fitted);return true;
 };
 // Actual inventoried trunks have priority. Preserve all near trees; use a
 // deterministic sparse LOD beyond the view's immediate district.
 const official=[...campusTrees].sort((a,b)=>Math.hypot(a.x-cx,a.z-cz)-Math.hypot(b.x-cx,b.z-cz));
 for(const t of official){if(++step%100===0)yield 'scenery:inventory-trees';const d=Math.hypot(t.x-cx,t.z-cz);if(d>radius||trees.length>=7000)continue;
  if(d>360&&rand(t.id+13)>.58)continue;
  addTree({...t,height:t.height??6+rand(t.id)*5,inventory:true,mapped:true});
 }
 // Travel-envelope crown fitting can be costly for a mapped tree. A
 // smaller batch bounds staging work without changing fitting, source
 // ordering, geometry or the frame-budget scheduler's actual pauses.
 for(const f of data.vegetation??[])if(f.geometryType==='point'&&f.tags.natural==='tree'&&nearby(...f.point)){if(++step%8===0)yield 'scenery:mapped-trees';
  const [x,z]=f.point,h=Number(f.tags.height);if(inventorySpacing.near(x,z))continue;
  addTree({x,z,height:Number.isFinite(h)&&h>2&&h<40?h:6+rand(x+z)*5,species:f.tags.species??f.tags.genus,mapped:true});
 }
 const addEstimated=t=>{if(trees.length>=Math.max(4200,official.length?7200:4200)||blockedEstimated(t.x,t.z)||estimatedSpacing.near(t.x,t.z))return false;return addTree(t);};
 for(const c of [...canopy].sort((a,b)=>Math.hypot(a.x-cx,a.z-cz)-Math.hypot(b.x-cx,b.z-cz))){if(++step%100===0)yield 'scenery:canopy-trees';if(!nearby(c.x,c.z))continue;const n=c.x*31+c.z*17,dist=Math.hypot(c.x-cx,c.z-cz);
  if(dist>250&&rand(n+6)>.23)continue;
  addEstimated({x:c.x,z:c.z,height:6+c.fraction*7+rand(n)*3,mapped:false,canopy:true});
 }
 const siteClip=pavement&&landGrid?.refined?(yield* labelViewWork(createPavementTerrainClipperWork(pavement,{closeEdges:false}),'scenery:pavement-clipper')):null;
 const spring760Clip=pavement?.spring760Apron?.length?createSpring760TerrainClipper(pavement,{closeEdges:false}):null;
 const roadTerrainClip=pavement?.roadTerrainCuts?.triangles?createRoadTerrainClipper(pavement.roadTerrainCuts,{closeEdges:false}):null;
 function* polygon(p,c,dy,cover=false){if(cover&&landGrid){let g=yield* labelViewWork(drapeLandcoverWork(p,{cx,cz,...landGrid,groundAt:landGrid.groundAt??sampleDistrictGround(elev,cx,cz,landGrid.radius,landGrid.spacing,landGrid.offset),offset:dy}),'scenery:landcover-drape');if((siteClip||roadTerrainClip||spring760Clip)&&g.attributes.position.count){const before={vertices:g.attributes.position.array,indices:Uint32Array.from({length:g.attributes.position.count},(_,i)=>i)},site=siteClip?(yield* labelViewWork(siteClip.work(before),'scenery:landcover-site-clip')):before,spring=spring760Clip?spring760Clip(site):site,cut=roadTerrainClip?roadTerrainClip(spring):spring;if(cut!==before){g.dispose();const raw=new THREE.BufferGeometry();raw.setAttribute("position",new THREE.BufferAttribute(cut.vertices,3));raw.setAttribute("uv",new THREE.BufferAttribute(cut.uv,2));raw.setIndex(new THREE.BufferAttribute(cut.indices,1));raw.computeVertexNormals();g=raw.toNonIndexed();raw.dispose();}}if(g.attributes.position.count){if(!batches.has(c))batches.set(c,[]);batches.get(c).push(g);}else g.dispose();return;}const g=new THREE.ShapeGeometry(shape(p));g.rotateX(-Math.PI/2);const a=g.attributes.position;for(let i=0;i<a.count;i++)a.setY(i,(elev(a.getX(i),a.getZ(i))??0)+dy);a.needsUpdate=true;g.computeVertexNormals();if(!batches.has(c))batches.set(c,[]);batches.get(c).push(g)}
 // Zoning and land-use polygons are not ground materials. Rendering a
 // residential/commercial zone as a solid color creates fake patchwork.
 const landColors={grass:'#82946a',meadow:'#80916a',recreation_ground:'#7c9365',park:'#7c9365',forest:'#647e55',wood:'#647e55',scrub:'#6d805b',cemetery:'#849469',pitch:'#64835c'};
 for(const f of data.landcover??[]){if(++step%15===0)yield 'scenery:landcover-and-forest';const t=f.tags,kind=t.natural??t.leisure??t.landuse,c=landColors[kind];if(!c)continue;
  for(const p of f.polygons??[]){if(!polygonIntersectsDisc(p,cx,cz,radius))continue;yield* polygon(p,c,landGrid?(['grass','meadow','pitch','wood','forest','scrub'].includes(kind)?.016:['park','recreation_ground','cemetery'].includes(kind)?.011:.006):-.52,true);
   // Forest tree placement is a deterministic illustrative fill of mapped
   // wooded land, not claimed as individual surveyed trees.
   if(['forest','wood'].includes(kind)&&trees.length<2400){const xs=p.outer.map(v=>v[0]),zs=p.outer.map(v=>v[1]);let minX=Math.max(cx-radius,Math.min(...xs)),maxX=Math.min(cx+radius,Math.max(...xs)),minZ=Math.max(cz-radius,Math.min(...zs)),maxZ=Math.min(cz+radius,Math.max(...zs));for(let x=Math.floor(minX/11)*11;x<maxX;x+=11)for(let z=Math.floor(minZ/11)*11;z<maxZ&&trees.length<2400;z+=11){const n=x*31+z*17,u=x+(rand(n)-.5)*7,v=z+(rand(n+1)-.5)*7;if(nearby(u,v)&&inside(p,u,v))addEstimated({x:u,z:v,height:5+rand(n+2)*7,mapped:false})}}
  }
 }
 for(const f of data.water??[])for(const p of f.polygons??[])if(p.outer.some(([x,z])=>nearby(x,z)))yield* polygon(p,'#6d9cab',-.26);
 if(parkingMesh?.vertices?.length){const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(parkingMesh.vertices,3));g.setIndex(new THREE.BufferAttribute(parkingMesh.indices,1));g.setAttribute("uv",new THREE.BufferAttribute(parkingMesh.uv,2));g.setAttribute("normal",new THREE.BufferAttribute(parkingMesh.normals,3));const mesh=new THREE.Mesh(g,mat("#737570"));mesh.receiveShadow=true;group.add(mesh);yield 'scenery:parking-mesh';}
 else if(!parkingMesh)for(const f of pavedLots)if(isSurfaceParking(f))for(const p of f.polygons??[])if(p.outer.some(([x,z])=>nearby(x,z))){const c='#737570';if(!batches.has(c))batches.set(c,[]);batches.get(c).push(parkingPolygonGeometry(p,elev,{surfaceHeight:f.id===EDGEWOOD_489_PAVED_ID?edgewoodLotSurfaceGrade(landGrid?.groundAt,supportedGrade):isVarsityParkingLot(f.id)?siteGrade:isPcmMeasuredParkingLot(f.id)?pcmFanGrade:parkingUsesGroundSupport(f)?supportedGrade:parkingSharesRoadLevel(f)?fanGrade:genericGrade,...pcmParkingSurfaceOptions(f.id)}));}

 // Shared exact physical raised island mesh; the inspector fallback
 // derives the same original source geometry from its own rendered lot.
 if(pcmLandscapeNear(cx,cz,radius)&&pavedLots.some(f=>f.id==='w431542501')){
  const ovalLot=parkingMesh??parkingGroundMesh(pavedLots.filter(f=>f.id==='w431542501'),elev,cx,cz,radius,{lotGrade:f=>parkingUsesGroundSupport(f)?supportedGrade:parkingSharesRoadLevel(f)?fanGrade:genericGrade});
  const oval=pavement?.pcmOvalLandscape??buildPcmOvalLandscape(ovalLot,roadPieces,elev,cx,cz,radius);
  for(const [key,color] of [['plant','#93816b'],['curb','#c2bfb5']]){
   const m=oval[key];if(!m.indices.length)continue;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(m.vertices,3));g.setIndex(new THREE.BufferAttribute(m.indices,1));const uv=new Float32Array(m.vertices.length/3*2);for(let i=0;i<m.vertices.length;i+=3){uv[i/3*2]=m.vertices[i]/6;uv[i/3*2+1]=m.vertices[i+2]/6;}g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.computeVertexNormals();const o=new THREE.Mesh(g,mat(color));o.receiveShadow=true;group.add(o);
  }
  const shrubs=[...planPcmShrubs(pavement?.pcmPlant,oval,elev),...planPcmTerraceHedge(pavement?.pcmTerraceHedge,elev)];
  // Original low foliage masses, not a plant inventory or a new collision
  // object. The curb and raised planting surface are physically shared.
  if(shrubs.length){const g=treeCrownGeometry('oak',true),o=new THREE.InstancedMesh(g,lowFoliageMaterial(mat),shrubs.length),temp=new THREE.Object3D();
   for(const [i,q] of shrubs.entries()){
    const angle=i*2.399963,r=q.radius;
    temp.position.set(q.x,q.y+q.height*.46,q.z);temp.scale.set(r*(.82+.09*Math.sin(i*4.1)),q.height*(.48+.035*Math.cos(i*3.7)),r*.93);
    temp.rotation.y=angle;temp.updateMatrix();o.setMatrixAt(i,temp.matrix);
    o.setColorAt(i,new THREE.Color(['#54623c','#627246','#485d35'][(q.color+i)%3]));
   }
   o.castShadow=true;o.receiveShadow=true;group.add(o);
  }
  const paint=pcmOvalParkingPaint(ovalLot,oval,elev,roadPieces);if(paint.vertices.length){const g=new THREE.BufferGeometry(),v=paint.vertices;g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));const uv=[];for(let i=0;i<v.length;i+=3)uv.push(v[i]/6,v[i+2]/6);g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();group.add(new THREE.Mesh(g,mat('#edede1')));}yield 'scenery:pcm-islands-and-paint';
 }
 if(Math.hypot(cx-1960,cz+2570)<radius&&pavedLots.some(f=>f.id==='w334574756')){
  const paintMesh=parkingMesh??parkingGroundMesh(pavedLots.filter(f=>f.id==='w334574756'),elev,cx,cz,radius,{lotGrade:f=>isPcmMeasuredParkingLot(f.id)?pcmFanGrade:genericGrade});
  const paint=pcmParkingPaint(paintMesh,elev);if(paint.vertices.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(paint.vertices,3));g.computeVertexNormals();group.add(new THREE.Mesh(g,mat('#edede1')));}yield 'scenery:pcm-parking-paint';
 }
 if(Math.hypot(cx+190,cz+2517)<radius&&data.parking?.some(f=>f.id==='w234941901')){const values=varsityGroundPaint(elev,siteGrade),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(values,3));g.computeVertexNormals();group.add(new THREE.Mesh(g,mat('#cbb658')));}
 // Original low planting silhouettes within the verified 537 terrace beds.
 if(pavement?.stats?.edgewood537PlantTriangles>0)group.add(createEdgewood537PlantingView());
 for(const [c,geos] of batches){const g=mergeGeometries(geos,false);if(g){if(turfColors.has(c))shadeTurf(g);group.add(new THREE.Mesh(g,mat(c)));}geos.forEach(x=>x.dispose());yield 'scenery:landscape-material-merge';}
 yield* labelViewWork(treeMeshWork(trees,group,treeGround,mat,cx,cz),'scenery:tree-mesh');
 // Optional local visual QA observer; no change to normal vegetation.
 if(onVisualTreeBounds)onVisualTreeBounds(trees.map(t=>({x:t.x,z:t.z,cx:t.cx,cz:t.cz,crownRadius:t.crownRadius,radius:t.radius})));
 const furniturePoints=(data.streetFurniture??[]).filter(f=>f.geometryType==='point'&&Array.isArray(f.point)&&nearby(...f.point)).map(f=>f.point);
 const furnitureGround=yield* labelViewWork(streetFurnitureGroundWork(pavement,baseTreeGround,furniturePoints),'scenery:furniture-ground');
 const furnitureTrunks=treeSpacing(trees,.32);
 const furniturePlan=yield* labelViewWork(planAtlantaStreetFurnitureWork(data.streetFurniture,{walkways:data.walkways,roads:world.roads,publicParks:data.landcover,groundAt:furnitureGround,blocked:(x,z)=>blocked(x,z)||blockedEstimated(x,z)||furnitureTrunks.near(x,z),cx,cz,radius}),'scenery:furniture-plan');
 const furniture=addAtlantaStreetFurniture(furniturePlan,group,mat);yield 'scenery:furniture-mesh';
 // Only the one bounded ordinary-road illustration can add invented silhouettes.
 let estimatedOverhead={estimatedPoles:0,estimatedSpans:0,groups:0,considered:0,rejected:0};
 if(world.roads?.some(r=>illustrativeWireRoad(r)&&ATLANTA_WIRE_PILOT_ROAD_IDS.has(String(r.osmWay??r.id)))){
  const wireTreeClear=decorativeWireTreeClear(trees);
  const wireSpanClear=(x,z)=>!blocked(x,z)&&!blockedEstimated(x,z)&&clearance(x,z,2).d>.45&&wireTreeClear(x,z);
  const wirePoleClear=(x,z)=>[[0,0],[-.3,0],[.3,0],[0,-.3],[0,.3]].every(([a,b])=>wireSpanClear(x+a,z+b)&&!pavingBlocked(x+a,z+b))&&!furniturePlan.items.some(f=>Math.hypot(x-f.x,z-f.z)<1.7);
  const wirePlan=yield* labelViewWork(planIllustrativeWiresWork(world.roads,{cx,cz,radius,groundAt:baseTreeGround,poleClear:wirePoleClear,spanClear:wireSpanClear,pilotRoadIds:ATLANTA_WIRE_PILOT_ROAD_IDS,pilotLayout:ATLANTA_WIRE_PILOT_LAYOUT}),'scenery:wires-plan');
  estimatedOverhead=addIllustrativeWires(wirePlan,group,mat);yield 'scenery:wires-mesh';
 }
 const barrierTrunks=treeSpacing(trees,.55);
 const barrierPlan=yield* labelViewWork(planPublicBarriersWork(data.barriers,{roads:world.roads,paths:world.paths,groundAt:baseTreeGround,blocked:(x,z)=>blocked(x,z)||blockedEstimated(x,z)||barrierTrunks.near(x,z),cx,cz}),'scenery:barrier-plan');
 const publicBarriers=addPublicBarriers(barrierPlan,group,mat);yield 'scenery:barrier-mesh';
 return {trees:trees.length,mappedTrees:trees.filter(t=>t.mapped).length,inventoryTrees:trees.filter(t=>t.inventory).length,removedStems,pavingConflicts,trimmedCrowns,travelTrimmed,travelUnresolved,travelRaised,travelMeasuredRaised,travelRadiusReduced,travelRetained:travelTrimmed?travelRetained/travelTrimmed:1,minCrownClearance:Number.isFinite(minCrownClearance)?minCrownClearance:null,canopyTrees:trees.filter(t=>t.canopy).length,lamps:furniture.lamps,streetFurniture:furniture,estimatedOverhead,publicBarriers,areaLayers:batches.size};
}
export const addScenery=(...args)=>finishViewWork(sceneryWork(...args));
export const addSceneryAsync=(...args)=>finishViewWorkAsync(sceneryWork(...args));
export {removeCoveredLandmarkParts} from './atlanta-building-volumes.js';
