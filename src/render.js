import {navRoadGeometry,navRailSegments,NAV_JUNCTIONS,navigationLampSites} from './vision-ap3-road.js';
import {DISTRICT_START,MALL_LOT,MALL_BUILDING,DISTRICT_BUILDINGS,districtCuts,districtPavedBands,districtPaintSegments,districtBoundarySegments} from './vision-ap3-district.js';
import {PERPENDICULAR_BAY_WIDTH,PERPENDICULAR_BAY_DEPTH,PARALLEL_BAY_LENGTH,PARALLEL_BAY_WIDTH} from './vision-ap2-parking-route.js';
import {refitChargerRear} from './charger-rear-art.js';
import {createMartaBus} from './marta-bus-model.js';
import {MARTA_BUS} from './marta-traffic.js';
import {createFireIncident} from './fire-incident.js';
import {incidentWreckTier} from './fleet-wreck.js';
import {WorkZoneView} from './work-zone-view.js';
import {outfitPatrol,PATROL_VARIANTS,patrolVisual} from './patrol-fleet-art.js';
import {createAirSupport} from './pursuit-helicopter.js';
import {RURAL_ROUTE} from './rural-route.js';
import {initialTraffic,seeded} from './traffic.js';
import {createRuralPalette,createRuralChunk} from './rural-scene.js';
import {playerCar,isRetiredCar} from './player-cars.js';
import {attachFixedTunnelLight,tunnelAmbient} from './tunnel-lighting.js';
import {addRetainingWall,addConnectorOverpass,addTunnelInterior,addTunnelPortal,addSkylineLandmark,skylineLotReserved} from './connector-art.js';
import {rampWidth,connectorSection,tunnelBlend,tunnelHeadlights,TUNNEL,MERGE} from './connector.js';
import {arrivalBlend} from './camera-shots.js';
import {pavementMaps,pavementShade} from './pavement.js';
import {makeWorkshop,showWorkshopWalls} from './garage-stage.js';
import {makeSky} from './sky.js';
import {makeWetReflection} from './wet-reflection.js';
import {makeWetLampMaterial,wetLampFootprint,WET_LAMP_CAP,WET_LAMP_RANGE} from './wet-lamps.js';
import ambulanceUrl from './assets/carla-ambulance-reviewed-livery.glb?url';import lowAmbulance from './assets/low-carla-ambulance-reviewed-livery.glb?url';import policeUrl from './assets/packed-carla-police20-gsp.glb?url';import lowPolice from './assets/low-carla-police20-gsp.glb?url';
const MOBILE_ASSETS=import.meta.glob(['./assets/mobile-model3-surface-lamps-reviewed.glb','./assets/mobile-crv-lamps-reviewed.glb','./assets/mobile-odyssey-reviewed.glb','./assets/mobile-carla-truck.glb','./assets/mobile-carla-hgv-reviewed.glb','./assets/mobile-carla-prius-reviewed.glb','./assets/mobile-carla-impala-reviewed.glb','./assets/mobile-carla-armada-reviewed.glb','./assets/mobile-carla-lincoln-reviewed.glb','./assets/mobile-carla-ambulance-reviewed-livery.glb','./assets/mobile-carla-police20-gsp.glb'],{eager:true,query:'?url',import:'default'});
import armadaUrl from './assets/packed-carla-armada-reviewed.glb?url';import lowArmada from './assets/low-carla-armada-reviewed.glb?url';import lincolnUrl from './assets/packed-carla-lincoln-reviewed.glb?url';import lowLincoln from './assets/low-carla-lincoln-reviewed.glb?url';
import priusUrl from './assets/packed-carla-prius-reviewed.glb?url';import lowPrius from './assets/low-carla-prius-reviewed.glb?url';import impalaUrl from './assets/packed-carla-impala-reviewed.glb?url';import lowImpala from './assets/low-carla-impala-reviewed.glb?url';
import * as T from 'three';
import {enhanceHeroClearcoat} from './hero-clearcoat.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {DisplayMaterialCache} from './display-material-cache.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {makeExhaustEffects} from './exhaust-effects.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import bmwTraffic from './assets/packed-bmw-i3-2021-traffic.glb?url';
import bmwTrafficLow from './assets/low-bmw-i3-2021-traffic.glb?url';
import porscheTraffic from './assets/packed-porsche-992-traffic.glb?url';
import porscheTrafficLow from './assets/low-porsche-992-traffic.glb?url';
import heroUrl from './assets/packed-porsche.glb?url';
import defenderUrl from './assets/swim-defender-110.glb?url';
import mustangUrl from './assets/swim-mustang.glb?url';
import conceptUrl from './assets/swim-concept.glb?url';
import accordUrl from './assets/packed-model3-surface-lamps-reviewed.glb?url';
import crvUrl from './assets/packed-crv-lamps-reviewed.glb?url';
import odysseyUrl from './assets/packed-odyssey.glb?url';
import truckUrl from './assets/packed-carla-truck.glb?url';

import lowAccord from './assets/low-model3-surface-lamps-reviewed.glb?url';import lowCrv from './assets/low-crv-lamps-reviewed.glb?url';import lowOdyssey from './assets/low-odyssey-reviewed.glb?url';import lowTruck from './assets/low-carla-truck.glb?url';import hgvUrl from './assets/packed-carla-hgv-reviewed.glb?url';import lowHgv from './assets/low-carla-hgv-reviewed.glb?url';
import {rigWheels} from './wheels.js';
import {splitHeroLamps} from './vehicle-lamps.js';

import {attachBrakeMaterial} from './brakelights.js';
import {extractTrafficWheels,rigTeslaWheels,rigCrvWheels,rigOdysseyWheels,rigCarlaColaWheels,rigCarlaPriusWheels,rigCarlaImpalaWheels,rigCarlaArmadaWheels,rigCarlaLincolnWheels,rigCarlaAmbulanceWheels,rigCarlaPolice20Wheels,rigEuropeanHgvWheels,clearTruckCabSteps,removeTeslaFrontPlate} from './traffic-wheels.js';
import {center,heading,LANE,LANES,clamp,PAVED_WIDTH} from './sim.js';
const ROAD=LANE*LANES, OUTER=PAVED_WIDTH/2, CHUNK=48, OPP_R=-OUTER-1.05, OPP_L=OPP_R-4*LANE-2.4, GRADE=4.2;
const box=(x,y,z)=>new T.BoxGeometry(x,y,z);
const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.7,...extra});
const turf=mat(0x777868,{roughness:1}), gravel=mat(0x8b8780,{roughness:1}), drain=mat(0x666965,{roughness:.95}), shrubMat=mat(0x43533d,{roughness:1}), shrubDark=mat(0x303e2c,{roughness:1}), medianMat=mat(0xaaa8a0,{roughness:.84,side:T.DoubleSide});
const roadmat=mat(0x343435,{roughness:.94}), stripe=mat(0xbfc6ca,{roughness:.65}), edge=mat(0xbca971), railmat=mat(0x626975,{metalness:.2}), concrete=mat(0x35383b);
const wheelMat=mat(0x121319), rimMat=mat(0x838b96,{metalness:.78,roughness:.3});
const glass=mat(0x1b2e39,{metalness:.6,roughness:.13});
const white=mat(0xdfe7dd,{emissive:0xe8f2ff,emissiveIntensity:2.5});
function mesh(g,m,x=0,y=0,z=0){let a=new T.Mesh(g,m);a.position.set(x,y,z);return a;}
function rng(seed){let x=seed>>>0;return()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296}}
function profile(sects){
 let p=[],idx=[];for(const [z,w,b,t] of sects){let h=t-b, r=w/2; p.push(-r*.83,b,z,-r,b+h*.27,z,-r*.96,b+h*.74,z,-r*.66,t,z,r*.66,t,z,r*.96,b+h*.74,z,r,b+h*.27,z,r*.83,b,z);}
 for(let j=0;j<sects.length-1;j++)for(let k=0;k<8;k++){let a=j*8+k,b=j*8+(k+1)%8;idx.push(a,b,a+8,b,b+8,a+8)}
 for(let k=1;k<7;k++)idx.push(0,k+1,k);let end=(sects.length-1)*8;for(let k=1;k<7;k++)idx.push(end,end+k,end+k+1);
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));for(let k=0;k<idx.length;k+=3){[idx[k+1],idx[k+2]]=[idx[k+2],idx[k+1]];}g.setIndex(idx);g.computeVertexNormals();return g;
}
const bodyGeo=profile([[-2.22,1.5,.31,.62],[-1.92,1.84,.27,.75],[-.96,1.92,.27,.83],[.95,1.89,.28,.82],[1.9,1.79,.32,.76],[2.15,1.58,.38,.68]]);
const cabGeo=profile([[-.96,1.28,.77,.84],[-.40,1.44,.78,1.20],[.60,1.44,.79,1.20],[1.21,1.29,.79,.88]]);
const suvCabGeo=profile([[-1.22,1.45,.81,1.06],[-.72,1.58,.81,1.53],[1.36,1.58,.82,1.48],[1.75,1.46,.81,1.24]]);
const roofGeo=box(1.03,.035,.84);
const wheelRadius=.354, wheelMeshGeo=new T.LatheGeometry([
 [.23,-.126],[.303,-.126],[.338,-.102],[.354,-.064],[.354,.064],[.338,.102],[.303,.126],[.23,.126],
].map(([r,x])=>new T.Vector2(r,x)),20);
wheelMeshGeo.rotateZ(Math.PI/2);
const rimBaseGeo=new T.CylinderGeometry(.242,.242,.202,20);rimBaseGeo.rotateZ(Math.PI/2);
const hubGeo=new T.CylinderGeometry(.083,.083,.257,12);hubGeo.rotateZ(Math.PI/2);
const trim=mat(0x171c23), grille=mat(0x141b22), wheelInset=mat(0x30353a), fallbackTail=mat(0x78181b,{roughness:.4,emissive:0x8b0707,emissiveIntensity:.28});
const wheelItems=[];
for(const side of [-1,1])for(let i=0;i<5;i++){
 const angle=i*Math.PI*2/5,spoke=box(.016,.13,.054);
 spoke.rotateX(angle);spoke.translate(side*.113,.145*Math.cos(angle),.145*Math.sin(angle));wheelItems.push(spoke);
}
const spokeGeo=mergeGeometries(wheelItems);for(const g of wheelItems)g.dispose();
const carMaterials=new Map();
const fallbackCabGeo=profile([[-2.20,1.62,.37,1.02],[-2.02,1.87,.27,1.08],[-1.58,1.89,.26,1.38],[-1.24,1.89,.26,1.61],[-.55,1.89,.26,1.62],[-.34,1.79,.28,1.57]]);
const vanBoxGeo=profile([[-.58,1.81,.27,1.58],[-.46,1.94,.26,1.64],[2.04,1.94,.26,1.64],[2.23,1.85,.31,1.59]]);
const truckBoxGeo=profile([[-.29,1.73,.385,1.63],[-.21,1.87,.34,1.68],[2.13,1.87,.34,1.68],[2.21,1.75,.385,1.63]]);
const plateMat=mat(0x818987), pull=mat(0x333840);

function fittedPanel(points,material){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
 g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();return mesh(g,material);
}
const windowGlass=glass.clone();windowGlass.side=T.DoubleSide;
function car(color,suv=false,commercial=''){
 const group=new T.Group();const paint=carMaterials.get(color)||mat(color,{metalness:.31,roughness:.48});carMaterials.set(color,paint);
 const shell=new T.Group();
 const cab=!!commercial,cargo=commercial==='cargo';
 if(cab){
  shell.add(mesh(fallbackCabGeo,paint),cargo?mesh(truckBoxGeo,paint):mesh(vanBoxGeo,paint));
  shell.add(fittedPanel([[-.653,1.093,-2.014],[.653,1.093,-2.014],[.583,1.48,-1.487],[-.583,1.48,-1.487]],windowGlass));
  for(const side of [-1,1]){
   const cabSide=new T.Mesh(fallbackCabGeo,windowGlass),ray=new T.Raycaster();
   const wpos=[],widx=[];
   for(let i=0;i<=5;i++)for(let j=0;j<=4;j++){
    const y=1.05+i*.092,z=T.MathUtils.lerp(-1.82+.11*i,-.62,j*.25);
    ray.set(new T.Vector3(side*2,y,z),new T.Vector3(-side,0,0));
    const hit=ray.intersectObject(cabSide)[0];
    wpos.push((hit?.point.x??side*.67)+side*.027,y,z);
    if(i<5&&j<4){const a=i*5+j;widx.push(a,a+1,a+5,a+1,a+6,a+5);}
   }
   const sideWindow=new T.BufferGeometry();sideWindow.setAttribute('position',new T.Float32BufferAttribute(wpos,3));sideWindow.setIndex(widx);sideWindow.computeVertexNormals();
   shell.add(mesh(sideWindow,windowGlass));
   shell.add(mesh(box(.045,.053,.200),pull,side*.942,.964,-.71));
   shell.add(mesh(box(.043,.065,.87),trim,side*.944,.48,.31));
   shell.add(mesh(box(.032,.107,.08),pull,side*.95,.83,.5));
   shell.add(mesh(box(.17,.105,.19),trim,side*.943,1.12,-1.59));
  }
  shell.add(mesh(box(1.58,.205,.12),trim,0,.437,-2.145),mesh(box(1.18,.19,.050),grille,0,.771,-2.200));
  if(!cargo)shell.add(mesh(box(.026,.785,.017),pull,0,1.126,2.237));
  shell.add(mesh(box(1.74,.205,.09),trim,0,.381,2.223));
 }else{
  shell.add(mesh(bodyGeo,paint),mesh(suv?suvCabGeo:cabGeo,glass));
  shell.add(mesh(roofGeo,paint,0,suv?1.52:1.185,.12));
  shell.add(mesh(box(1.30,.075,.08),trim,0,.38,2.18));
  for(let x of [-.95,.95])shell.add(mesh(box(.19,.10,.25),paint,x,.92,-.56));
 }
 for(const side of [-1,1]){
  shell.add(cab?mesh(box(.129,.24,.043),fallbackTail,side*.775,.729,2.239):mesh(box(.46,.105,.045),fallbackTail,side*.58,.65,2.13));
  shell.add(mesh(box(cab?.285:.40,.09,.045),white,side*(cab?.655:.58),cab?.805:.64,-2.2));
 }
 shell.add(mesh(box(.32,.115,.035),plateMat,0,cab?.54:.46,cab?2.242:2.21));
 const buckets=new Map();
 for(const part of shell.children){
  part.updateMatrix();const g=part.geometry.clone().applyMatrix4(part.matrix);g.deleteAttribute('uv');if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
  const bucket=buckets.get(part.material)||[];bucket.push(g);buckets.set(part.material,bucket);
  if(part.geometry.type==='BoxGeometry'&&part.geometry!==roofGeo&&part.geometry!==truckBoxGeo)part.geometry.dispose();
  if(part.geometry.type==='BufferGeometry'&&part.geometry!==bodyGeo&&part.geometry!==cabGeo&&part.geometry!==suvCabGeo&&part.geometry!==fallbackCabGeo&&part.geometry!==vanBoxGeo&&part.geometry!==truckBoxGeo)part.geometry.dispose();
 }
 for(const [material,parts] of buckets){group.add(mesh(mergeGeometries(parts),material));for(const g of parts)g.dispose()}
 for(const side of [-1,1])for(const z of [-1.40,1.38]){
  const pivot=new T.Group(),rolling=new T.Group();
  pivot.name='FallbackWheel';pivot.position.set(side*(cab?.945:.89),wheelRadius,z);
  rolling.add(mesh(wheelMeshGeo,wheelMat),mesh(rimBaseGeo,wheelInset),mesh(spokeGeo,rimMat),mesh(hubGeo,rimMat));
  pivot.add(rolling);group.add(pivot);
 }
 return group;
}
function batchChunk(group){
 const byMat=new Map();for(let m of group.children){if(!m.isMesh)continue;m.updateMatrix();const g=m.geometry.clone();g.applyMatrix4(m.matrix);const k=m.material.uuid;let bucket=byMat.get(k);if(!bucket){bucket={mat:m.material,gs:[]};byMat.set(k,bucket)}bucket.gs.push(g);}
 for(let m of [...group.children]){group.remove(m);if(m.isMesh&&m.geometry!==sharedBuildingGeo&&m.geometry!==lampGeometry)m.geometry.dispose()}
 for(const {mat,gs} of byMat.values()){let g=mergeGeometries(gs,false);if(g)group.add(mesh(g,mat));else for(let one of gs)group.add(mesh(one,mat));if(g)for(let one of gs)one.dispose()}
}
function roadRibbon(a,b,l,r,material,y,roadCenter=center){
 const range=(edge,z)=>typeof edge==='function'?edge(z):edge;
 if(material===roadmat){
  const p=[],uv=[],color=[],tunnel=[],ix=[],nz=Math.ceil((b-a)/2);
  const nx=Math.ceil(Math.max(...[a,(a+b)*.5,b].map(z=>range(r,z)-range(l,z)))/.46);
  for(let j=0;j<=nz;j++){
   const z=a+(b-a)*j/nz,c=roadCenter(z),left=range(l,z),right=range(r,z);
   for(let i=0;i<=nx;i++){
    const x=left+(right-left)*i/nx,shade=pavementShade(x,z,LANE);
    p.push(c+x,y,-z);uv.push(x*.44,z*.44);color.push(shade,shade,shade);tunnel.push(roadCenter===center&&x>=-OUTER-.10&&x<=OUTER+1.5?1:0);
    if(i<nx&&j<nz){const k=j*(nx+1)+i,d=k+nx+1;ix.push(k,k+1,d,k+1,d+1,d);}
   }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(color,3));g.setAttribute('swimTunnelLane',new T.Float32BufferAttribute(tunnel,1));g.setIndex(ix);g.computeVertexNormals();return mesh(g,material);
 }
 let p=[],ix=[],uv=[];const n=Math.max(1,Math.ceil((b-a)/3));
 for(let i=0;i<=n;i++){let z=a+(b-a)*i/n,c=roadCenter(z);p.push(c+range(l,z),Array.isArray(y)?y[0]:y,-z,c+range(r,z),Array.isArray(y)?y[1]:y,-z);uv.push(0,z*.12,1,z*.12);if(i<n){let k=i*2;ix.push(k,k+1,k+2,k+1,k+3,k+2)}}
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return mesh(g,material);
}
// A facade tile represents eight bays by eight floors, not a whole
// building. Geometry UVs below retain actual bay/floor dimensions.
const FACADES=[{wall:'#747775',glass:'#34414a',frame:'#555c5f',floor:3.9,bay:2.8,lit:.075},{wall:'#9b8875',glass:'#39444b',frame:'#756554',floor:3.25,bay:2.45,lit:.10},{wall:'#8e9da3',glass:'#4b6677',frame:'#687a82',floor:4.05,bay:2.35,lit:.055},{wall:'#6d7479',glass:'#3f5059',frame:'#596269',floor:3.65,bay:3.15,lit:.065},{wall:'#9e9a90',glass:'#444944',frame:'#75756f',floor:3.1,bay:4.2,lit:.015},{wall:'#9b7864',glass:'#39444b',frame:'#765344',floor:3.6,bay:3.4,lit:.05}];
function facadeTexture(style=0){
 const c=document.createElement('canvas'),e=document.createElement('canvas');c.width=e.width=256;c.height=e.height=256;const g=c.getContext('2d'),em=e.getContext('2d'),rand=rng(47+style*91),t=FACADES[style%FACADES.length];
 g.fillStyle=t.wall;g.fillRect(0,0,256,256);em.fillStyle='#000';em.fillRect(0,0,256,256);
 for(let row=0;row<8;row++)for(let col=0;col<8;col++){
  let x=32*col+5,y=32*row+5,w=22,h=21;if(style===1){x+=2;w=18;h=19;}if(style===2){x-=2;w=26;h=24;}if(style===4){x-=5;w=31;h=13;y+=7;}if(style===5){x+=3;w=16;h=16;}
  g.fillStyle=t.frame;g.fillRect(x-1,y-1,w+2,h+2);g.fillStyle=t.glass;g.fillRect(x,y,w,h);
  g.fillStyle='rgba(159,185,200,.10)';g.fillRect(x+1,y+1,w-2,Math.max(2,h*.30));g.fillStyle='rgba(13,19,24,.22)';g.fillRect(x+w/2,y,1,h);
  if(rand()<t.lit){em.fillStyle=['#89806b','#9c8e73','#666e73'][Math.floor(rand()*3)];em.fillRect(x,y,w,h);if(rand()<.65){em.fillStyle='#44413b';em.fillRect(x,y,w,Math.floor(h*.4));}}
 }
 const tex=new T.CanvasTexture(c),light=new T.CanvasTexture(e);for(const t of [tex,light]){t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping}return{tex,light};
}
// Original footprint families informed by measured Atlanta GIS area and box
// occupancy statistics. No source geographic coordinates are shipped.
const FOOTPRINTS=[
 [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]],
 [[-.5,-.5],[.5,-.5],[.5,.13],[.10,.13],[.10,.5],[-.5,.5]],
 [[-.5,-.32],[-.32,-.5],[.32,-.5],[.5,-.32],[.5,.32],[.32,.5],[-.32,.5],[-.5,.32]],
 [[-.5,-.5],[.5,-.5],[.5,.5],[.19,.5],[.19,-.12],[-.19,-.12],[-.19,.5],[-.5,.5]],
 [[-.5,-.3],[-.26,-.3],[-.26,-.5],[.26,-.5],[.26,-.3],[.5,-.3],[.5,.3],[.26,.3],[.26,.5],[-.26,.5],[-.26,.3],[-.5,.3]]
];
function buildingWalls(w,h,d,style,offset=0,profile=0){
 const t=FACADES[style],points=FOOTPRINTS[profile%FOOTPRINTS.length].map(([x,z])=>[x*w,z*d]),p=[],uv=[],ix=[];
 for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]),j=p.length/3;
 p.push(a[0],-h/2,a[1],b[0],-h/2,b[1],a[0],h/2,a[1],b[0],h/2,b[1]);
 uv.push(offset,offset,offset+len/(t.bay*8),offset,offset,offset+h/(t.floor*8),offset+len/(t.bay*8),offset+h/(t.floor*8));
 ix.push(j,j+2,j+1,j+1,j+2,j+3);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g;
}
function buildingRoof(w,d,profile){const points=FOOTPRINTS[profile%FOOTPRINTS.length].map(([x,z])=>new T.Vector2(x*w,-z*d));const q=new T.ShapeGeometry(new T.Shape(points));q.rotateX(-Math.PI/2);return q;}
function asphaltTextures(anisotropy){
 const size=256;
 return Object.fromEntries(Object.entries(pavementMaps(size)).map(([name,data])=>{
  const t=new T.DataTexture(data,size,size);t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=Math.min(8,anisotropy);
  if(name==='color')t.colorSpace=T.SRGBColorSpace;
  t.needsUpdate=true;return[name,t];
 }));
}
function groundTexture(kind){
 const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),r=rng(kind==='grass'?28281:39289),im=g.createImageData(256,256);
 const base=kind==='snow'?[209,214,218]:kind==='grass'?[69,75,49]:[120,115,105];
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){let idx=(y*256+x)*4,wide=5*Math.sin(x*.052)+6*Math.cos(y*.061)+5*Math.sin((x+y)*.082),grain=(r()-.5)*(kind==='grass'?29:46),dry=kind==='grass'&&r()<.033?18:0;for(let k=0;k<3;k++)im.data[idx+k]=Math.max(0,Math.min(255,base[k]+wide+grain+dry));im.data[idx+3]=255}
 g.putImageData(im,0,0);const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.repeat.set(kind==='grass'?5:3,1);return tx;
}
function snowEdgeTexture(){
 const c=document.createElement('canvas');c.width=64;c.height=128;
 const g=c.getContext('2d'),im=g.createImageData(64,128),rand=rng(772);
 for(let y=0;y<128;y++)for(let x=0;x<64;x++){
  const width=1+.08*Math.sin(y*Math.PI/16)+.11*Math.cos(y*Math.PI/32);
  const snow=Math.pow(clamp((1-Math.min(x,63-x)/31.5)*width,0,1),3);
  const i=(y*64+x)*4,n=rand();
  im.data[i]=176+46*n;im.data[i+1]=181+45*n;im.data[i+2]=185+46*n;im.data[i+3]=Math.round(snow*(120+125*n));
 }
 g.putImageData(im,0,0);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapT=T.RepeatWrapping;return t;
}
function lowBeamTexture(){let c=document.createElement('canvas');c.width=128;c.height=256;let g=c.getContext('2d'),im=g.createImageData(128,256);for(let y=0;y<256;y++)for(let x=0;x<128;x++){let f=(255-y)/255,u=(x-63.5)/63.5,spread=.18+.79*Math.sqrt(f),side=Math.exp(-2.7*(u/spread)**2),rise=Math.min(1,f*9),fall=Math.pow(1-f,1.3),cut=1-Math.max(0,Math.min(1,(f-.83-.045*u)/.13));let a=side*rise*fall*cut*.37;let i=(y*128+x)*4;im.data[i]=230;im.data[i+1]=239;im.data[i+2]=255;im.data[i+3]=Math.round(a*255)}g.putImageData(im,0,0);return new T.CanvasTexture(c)}
function lampPoolTexture(){let c=document.createElement('canvas');c.width=c.height=128;let g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,226,187,0.72)');r.addColorStop(.36,'rgba(255,221,179,0.46)');r.addColorStop(.68,'rgba(255,220,179,0.19)');r.addColorStop(1,'rgba(255,207,146,0)');g.fillStyle=r;g.fillRect(0,0,128,128);return new T.CanvasTexture(c)}
const sharedBuildingGeo=box(1,1,1), lampGeometry=box(.20,.10,1.05);
const lampMaterial=mat(0xffdcaa,{emissive:0xffbb65,emissiveIntensity:2.5});
const glowMat=new T.MeshBasicMaterial({color:0xffddbb,transparent:true,opacity:.11,depthWrite:false,side:T.DoubleSide});
function buildingMat(i){let {tex,light}=facadeTexture(i);const m=mat(0xaaa9a7,{map:tex,emissive:0xc9bda7,emissiveMap:light,emissiveIntensity:.32,roughness:i===2?.37:.84,metalness:i===2?.12:0,side:T.DoubleSide});m.userData.facade=i;return m}
function tuneVehicleMaterial(m,type){
 if(!m?.isMeshStandardMaterial)return;
 const n=m.name||"";
 if(/Carpaint|^paintBlue$|^paintD$|^Body$/i.test(n)){
  if(type==="van"&&n==="Body")m.color.set(0xffffff);
  if(type==='truck'&&/^paintD$/i.test(n)){m.color.set(0xd5d5d0);m.roughness=.64;m.metalness=.10;m.envMapIntensity=.30;return;}
  m.roughness=.36;m.metalness=.38;m.envMapIntensity=.90;
 }else if(/glass|winshield|kaca/i.test(n)&&!/lamp|light/i.test(n)){
  // Opaque tinted automotive glass avoids per-instance alpha-sort glitches.
  m.transparent=false;m.opacity=1;m.depthWrite=true;m.color.set(0x202830);if(type==="truck")m.side=T.DoubleSide;
  m.roughness=type==='hero'?.35:.24;m.metalness=type==='hero'?.04:.10;m.envMapIntensity=type==='hero'?.39:.61;
 }else if(/rubber|^ban_Material$/i.test(n)||(type==="truck"&&/^wheel-.*\/trim$/i.test(n))){
  if(!m.map)m.color.set(0x202124);
  m.roughness=.88;m.metalness=0;m.envMapIntensity=.16;
 }else if(/chrome|rim|alloy|^silver$/i.test(n)&&!/rubber|red|black/i.test(n)){
  if(type==="truck"&&/(^|\/)alloy$/i.test(n)){m.color.set(0x747b80);m.roughness=.52;m.metalness=.46;m.envMapIntensity=.38;return;}
  m.roughness=Math.max(.28,m.roughness);m.metalness=Math.min(.75,Math.max(.5,m.metalness));m.envMapIntensity=.68;
 }else if(/black|trim|under|interior/i.test(n)&&!m.map){
  m.roughness=Math.max(.48,m.roughness);m.metalness=Math.min(.18,m.metalness);m.envMapIntensity=.26;
 }
 m.needsUpdate=true;
}
const REGULAR_DRIVER_VIEWS=import.meta.env.VITE_SWIM_VISION!=='true';
export const GARAGE_ANGLE=-2.36;
export class HighwayRenderer{
 constructor(canvas,carId='porsche',mode='endless',{keepLegacyTrafficModels=true,bootLegacyTrafficModels=keepLegacyTrafficModels,showMartaBus=false,roadsideIncidents=false,visionFleet=false,polishedHeroPaint=false}={}){
  this.visionFleet=visionFleet;
  const useI3=carId==='i3',heroSpec=playerCar(carId);this.heroSpec=heroSpec;
  this.roadsideIncidents=roadsideIncidents;
  this.renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});this.pixelCeiling=Math.min(devicePixelRatio,1.6);this.pixelFloor=Math.min(devicePixelRatio,1.15);this.renderer.setPixelRatio(this.pixelCeiling);this.frameEMA=1/60;this.qualityClock=0;document.addEventListener("visibilitychange",()=>{this.frameEMA=1/60;this.qualityClock=0;});this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.10;this.deviceTouch=(navigator.maxTouchPoints||0)>0||matchMedia("(pointer:coarse)").matches;this.quality="auto";this.visibleDistance=225;this.lodDistance=78;
  this.scene=new T.Scene();this.sky=makeSky();this.scene.add(this.sky);this.scene.background=new T.Color(0x1c2432);this.scene.fog=new T.FogExp2(0x1c2432,.0043);
  this.scene.add(new T.HemisphereLight(0xc5d0dd,0x454242,1.55));const moon=new T.DirectionalLight(0xd5e1ed,1.85);moon.position.set(-22,35,-30);this.scene.add(moon);const warm=new T.DirectionalLight(0xffe2c2,.85);warm.position.set(21,20,12);this.scene.add(warm);this.hemisphere=this.scene.children.find(o=>o.isHemisphereLight);this.sun=moon;this.fill=warm;this.dayNight='night';this.weather='dry';
  this.reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');this.camera=new T.PerspectiveCamera(64,1,.1,460);
  this.player=new T.Group();this.scene.add(this.player);
  // Only the regular-game entry may supply an explicit per-car visual profile.
  // FSD and default release do not create this rig or advertise capabilities.
  if(REGULAR_DRIVER_VIEWS&&!visionFleet){
   // Keep the shared legacy constructor signature byte-for-byte. Only main.js
   // passes this regular-entry factory; the entire branch is compiled out of FSD.
   const createRig=arguments[3]?.driverViewRigFactory;
   this.regularHeavyCameraClearance=arguments[3]?.heavyCameraClearance;
   this.regularRearAllowed=arguments[3]?.modeAwareRearAllowed;
   this.regularRearCleanPose=arguments[3]?.rearCleanCameraPose;
   if(createRig){
    this.driverViewRig=createRig(T,this.player,this.camera);
    this.regularCameraCapabilities=()=>this.driverViewRig.capabilities();
   }
  }
  const envgen=new T.PMREMGenerator(this.renderer);const room=new RoomEnvironment();this.scene.environment=envgen.fromScene(room,.04).texture;this.scene.environmentIntensity=.58;room.dispose();envgen.dispose();
  this.uniform=false;this.fleet=new Map();this.instancedFleet=new Map();this.heroWheels=null;this.heroBrakes=[];this.heroHeadlamps=new Set();this.npcHeadlamps=new Set();this.chargerRearLamps=new Set();this.litFleetTiers=new Set();this.heroPaint=[];this.selectedPaint=null;this.spin=0;
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // Models have verified author/license provenance; orient nose toward -Z and normalize
  // dimensions to the collision envelope. No geometry is copied from Highway Hesi.
  const normalize=(model,rotation,width,height,length)=>{
   const rot=new T.Group();rot.rotation.y=rotation;rot.add(model);rot.updateMatrixWorld(true);
   let base=new T.Box3().setFromObject(rot),size=base.getSize(new T.Vector3());
   const wrap=new T.Group(),scaled=new T.Group();scaled.add(rot);scaled.scale.set(width/size.x,height/size.y,length/size.z);scaled.updateMatrixWorld(true);
   let b2=new T.Box3().setFromObject(scaled),c=b2.getCenter(new T.Vector3());scaled.position.set(-c.x,-b2.min.y,-c.z);
   wrap.add(scaled);return wrap;
  }
  const loadI3=()=>loader.load(new URL('./assets/packed-bmw-i3-2021-hard-surface.glb',import.meta.url).href,g=>{
   const hero=g.scene,mats=new Set();
   this.heroWheels=['FL','FR','RL','RR'].map((key,i)=>{
    const wheel=hero.getObjectByName('Wheel_'+key),brake=hero.getObjectByName('Brake_'+key);
    if(!wheel)throw new Error('Missing i3 axle assembly '+key);
    wheel.rotation.order='YXZ';if(brake)brake.rotation.order='YXZ';
    return {wheel,brake,baseY:wheel.position.y,brakeY:brake?.position.y,front:i<2,name:['LF','RF','LB','RB'][i]};
   });
   hero.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m);});
   for(const m of mats){
    if(m.name==='BMWi3_FluidBlack_C2W_Paint'){this.heroPaint.push(m);if(this.selectedPaint!==null)m.color.setHex(this.selectedPaint);}
    if(/_HeadLightLED$/.test(m.name))this.heroHeadlamps.add(m);
    if(/_RedLampBrakeLens$/.test(m.name))this.heroBrakes.push({material:m,kind:'brakeOnly'});
    if(/_RedLampTailLens$/.test(m.name))this.heroBrakes.push({material:m,kind:'tail'});
   }
   this.player.add(hero);this.player.userData.heroReady=true;this.heroGlass=[];
   Object.assign(this.renderer.domElement.dataset,{wheels:String(this.heroWheels.length),heroCar:'loaded',playerModel:carId,paintMeshes:String(this.heroPaint.length)});
  },undefined,e=>{this.loadError='BMW i3 failed to load';console.error('i3 load',e)});
  const fastCarUrl={mustang:mustangUrl,concept:REGULAR_DRIVER_VIEWS&&!visionFleet&&typeof arguments[3]?.regularConceptAssetUrl==='string'&&arguments[3].regularConceptAssetUrl.length>0?arguments[3].regularConceptAssetUrl:conceptUrl}[carId];
  const loadFastCar=()=>loader.load(fastCarUrl,g=>{
   const hero=g.scene,mats=new Set();this.heroWheels=['FL','FR','RL','RR'].map((key,i)=>{
    const wheel=hero.getObjectByName('Wheel_'+key),brake=hero.getObjectByName('Brake_'+key);
    if(!wheel)throw new Error('Missing performance-car wheel '+key);wheel.rotation.order='YXZ';if(brake)brake.rotation.order='YXZ';
    return {wheel,brake,baseY:wheel.position.y,brakeY:brake?.position.y,front:i<2,name:['LF','RF','LB','RB'][i]};
   });
   hero.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m);});
   for(const m of mats){
    if(m.name==='SWIMCarPaint'){m.color.setHex(this.selectedPaint??heroSpec.paint);m.roughness=.29;m.metalness=.48;this.heroPaint.push(m);}
    if(m.name==='HeadlightLens'){m.emissive.set(0xe5efff);this.heroHeadlamps.add(m);}
    if(m.name==='RedLampTailLens')this.heroBrakes.push({material:m,kind:'tail'});
    tuneVehicleMaterial(m,'hero');
   }
   enhanceHeroClearcoat(hero,this.heroPaint,carId,polishedHeroPaint&&!visionFleet);
   this.player.clear();this.player.add(hero);this.player.userData.heroReady=true;this.heroGlass=[];
   Object.assign(this.renderer.domElement.dataset,{wheels:String(this.heroWheels.length),heroCar:'loaded',playerModel:carId,paintMeshes:String(this.heroPaint.length),heroBrakeParts:String(this.heroBrakes.length)});
  },undefined,e=>{this.loadError='Performance car failed to load';console.error('Performance car',e)});
  if(useI3)loadI3();else if(fastCarUrl)loadFastCar();else if(!heroSpec.fleetType)loader.load(heroUrl,g=>{
   const hero=normalize(g.scene,this.uniform?Math.PI:-Math.PI/2,1.93,1.30,4.4);
   if(this.uniform){this.heroWheels=[];hero.traverse(o=>{if(/^wheel-(front|rear)-(left|right)$/i.test(o.name)){o.rotation.order='YXZ';this.heroWheels.push({wheel:o,front:o.name.includes('front'),name:(o.name.includes('left')?'R':'L')+(o.name.includes('front')?'F':'B'),baseY:o.position.y});}})}
   else this.heroWheels=rigWheels(hero);
   for(let w of this.heroWheels)w.baseY=w.wheel.position.y;
   hero.updateMatrixWorld(true);let frontTriangles=0,rearTriangles=0,centerBrakeTriangles=0;
   hero.traverse(o=>{if(!o.isMesh)return;let materials=Array.isArray(o.material)?o.material:[o.material];
    if(materials.length===1&&/glass_light/i.test(materials[0].name)){
     const rear=materials[0].clone(),front=materials[0].clone(),brakeOnly=materials[0].clone();
     rear.color.set(0x50110f);rear.emissive.set(0xc21811);rear.emissiveIntensity=.045;rear.roughness=.32;rear.envMapIntensity=.25;
     brakeOnly.color.set(0x190807);brakeOnly.emissive.set(0xff1d12);brakeOnly.emissiveIntensity=0;brakeOnly.roughness=.38;brakeOnly.envMapIntensity=.15;
     front.color.set(0xc6d5df);front.emissive.set(0xe3f0ff);front.emissiveIntensity=.35;this.heroHeadlamps.add(front);front.roughness=.20;
     const split=splitHeroLamps(o,rear,front,brakeOnly);if(split){frontTriangles+=split.front;rearTriangles+=split.rear;centerBrakeTriangles+=split.brakeOnly||0;this.heroBrakes.push({material:rear,kind:'tail'},{material:brakeOnly,kind:'brakeOnly'});materials=split.brakeOnly?[front,rear,brakeOnly]:[front,rear];}
    }
    for(let m of materials){if(/front_light/i.test(m.name)){m.color.set(0xd6e4ee);m.emissive.set(0xe7f4ff);m.emissiveIntensity=.55;this.heroHeadlamps.add(m);}
      if(/Carpaint|^paint/i.test(m.name)){m.roughness=.31;m.metalness=.43;m.envMapIntensity=.85;if(!this.heroPaint.includes(m))this.heroPaint.push(m);if(this.selectedPaint!==null)m.color.setHex(this.selectedPaint);}tuneVehicleMaterial(m,"hero");}
   });
   enhanceHeroClearcoat(hero,this.heroPaint,carId,polishedHeroPaint&&!visionFleet);
   this.renderer.domElement.dataset.frontLampTriangles=String(frontTriangles);this.renderer.domElement.dataset.rearLampTriangles=String(rearTriangles);this.renderer.domElement.dataset.centerBrakeTriangles=String(centerBrakeTriangles);
   this.player.clear();this.player.add(hero);this.exhaust=makeExhaustEffects();this.player.add(this.exhaust.group);this.player.userData.heroReady=true;this.renderer.domElement.dataset.paintMeshes=String(this.heroPaint.length);this.heroGlass=[];hero.traverse(o=>{if(o.isMesh&&/glass_window/i.test(o.material?.name||''))this.heroGlass.push(o)});
   if(REGULAR_DRIVER_VIEWS&&this.driverViewRig?.profile?.interiorPaint){
    // GLTFLoader sanitizes Object3D.name; userData.name preserves the exact
    // authored node name, including spaces/punctuation. Never guess by color.
    const authored=[];hero.traverse(o=>{if(o.isMesh&&(o.userData?.name??o.name)===this.driverViewRig.profile.interiorPaint.sourceNode)authored.push(o);});
    if(authored.length===1)this.driverViewRig?.registerInteriorSurface(authored[0]);
   }
   // Driver camera deferred; original cockpit asset retained for future work.
this.renderer.domElement.dataset.wheels=String(this.heroWheels.length);this.renderer.domElement.dataset.heroCar='loaded';this.renderer.domElement.dataset.playerModel='porsche';
  },undefined,e=>{this.loadError="Player car failed to load";console.error("Hero load",e)});
  const trafficModels=[
   ['i3',bmwTraffic,0,2.039,1.603,4.011,bmwTrafficLow],
   ['porsche',porscheTraffic,0,1.93,1.30,4.40,porscheTrafficLow],
   ['sedan',accordUrl,Math.PI,1.84,1.43,4.45,lowAccord],
   ['suv',crvUrl,Math.PI,2.04,1.68,4.8,lowCrv],
   ['van',odysseyUrl,Math.PI,2.04,1.75,4.9,lowOdyssey],
   ['truck',truckUrl,Math.PI/2,2.63,2.47,5.20,lowTruck],
   ['hgv',hgvUrl,Math.PI/2,3.381,3.47,7.977,lowHgv],
   ['prius',priusUrl,Math.PI/2,2.007,1.525,4.514,lowPrius],
   ['impala',impalaUrl,Math.PI/2,2.033,1.411,5.357,lowImpala],
   ['defender',defenderUrl,0,2.008,1.967,5.018,null],
   ['armada',armadaUrl,Math.PI/2,1.932,1.855,4.605,lowArmada],
   ['lincoln',lincolnUrl,Math.PI/2,2.128,1.511,4.902,lowLincoln],['ambulance',ambulanceUrl,Math.PI/2,2.617,2.431,6.366,lowAmbulance],['police',policeUrl,Math.PI/2,2.097,1.639,5.244,lowPolice],
   ['police-suv',armadaUrl,Math.PI/2,1.932,1.855,4.605,null],
   ['police-sedan',impalaUrl,Math.PI/2,2.033,1.411,5.357,null]
  ];
  if(!keepLegacyTrafficModels)for(let i=trafficModels.length-1;i>=0;i--)if(isRetiredCar(trafficModels[i][0]))trafficModels.splice(i,1);
  // Garage offers use an isolated static display of the real model. Never
  // repaint a traffic material or attach a preview to the player's chassis.
  const garageLoads=new Map();
  this.loadGarageVehicle=car=>{
   const pending=garageLoads.get(car.id);if(pending)return pending;
   const type=car.fleetType||car.id;
   const url=({mustang:mustangUrl,concept:REGULAR_DRIVER_VIEWS&&!visionFleet&&typeof arguments[3]?.regularConceptAssetUrl==='string'&&arguments[3].regularConceptAssetUrl.length>0?arguments[3].regularConceptAssetUrl:conceptUrl,i3:new URL('./assets/packed-bmw-i3-2021-hard-surface.glb',import.meta.url).href,porsche:heroUrl})[car.id];
   const row=trafficModels.find(item=>item[0]===type);
   const fromFleet=!url&&this.fleet.get(type);
   const promise=fromFleet?Promise.resolve(fromFleet):url?loader.loadAsync(url).then(g=>car.id==='porsche'?normalize(g.scene,-Math.PI/2,1.93,1.30,4.4):g.scene):row?loader.loadAsync(row[1]).then(g=>normalize(type==='police'?refitChargerRear(g.scene):g.scene,row[2],row[3],row[4],row[5])):Promise.reject(new Error('No garage model'));
   const tracked=promise.catch(e=>{garageLoads.delete(car.id);throw e;});garageLoads.set(car.id,tracked);return tracked;
  };
  this.bootTrafficTypes=new Set(trafficModels.map(([id])=>id).filter(id=>(bootLegacyTrafficModels||!isRetiredCar(id))&&(!['hgv','ambulance',...PATROL_VARIANTS].includes(id)||id===heroSpec.fleetType||(PATROL_VARIANTS.includes(id)&&mode==='pursuit')||(id==='police'&&mode==='patrol'))));
  this.expectedFleetCount=this.bootTrafficTypes.size;this.bootTrafficDone=new Set();
  this.fallbackHeights=new Map(trafficModels.map(([id,, , ,height])=>[id,height]));
  this.rareFleetTypes=new Set(['hgv','ambulance','police','defender',MARTA_BUS.type]);
  if(showMartaBus)this.fallbackHeights.set(MARTA_BUS.type,MARTA_BUS.height);
  // Reuse traffic's genuinely separated wheel/lamp geometry. Stage a
  // dedicated hero instance so brakes and body paint cannot change NPCs.
  const buildFleetHero=(type,parts,w,l)=>{
   const hero=new T.Group(),moving=new Map(),fixed=new Map(),lampAttributes=[],signalAttributes=[];this.heroEmergency=[];
   const paintName=(name)=>type==='sedan'?/carpaint/i.test(name):type==='suv'?/paintBlue/i.test(name):type==='van'?/^Body$/i.test(name):type==='truck'?/^CarlaCola$/i.test(name):type==='hgv'?/Bodywork/i.test(name):/^Paint_carla-/i.test(name);
   for(const part of parts){
    const geo=part.geo.clone();
    const owned=Array.isArray(part.mat)?part.mat.map(m=>m.clone()):part.mat.clone();
    for(const m of Array.isArray(owned)?owned:[owned]){
     if(paintName(m.name)&&!['ambulance','police'].includes(type)){
      if(m.name==='CarlaCola')m.color.setHex(heroSpec.paint);else{m.color.setHex(this.selectedPaint??heroSpec.paint);this.heroPaint.push(m);}
     }
     if(/HeadlightLens|^CarlaHeadLamps$|^BMWi3_HeadLightLED$/i.test(m.name)&&m.emissive){
      m.emissive.set(0xf0f4ff);m.emissiveMap=null;m.emissiveIntensity=.38;this.heroHeadlamps.add(m);
     }
    }
    const lamps=attachBrakeMaterial(owned,geo,type,w,l);
    for(const m of Array.isArray(lamps.material)?lamps.material:[lamps.material]){
     if(m.userData.frontLampAmount)m.userData.frontLampAmount.value=.55;
     this.registerChargerRearLamp(m);
    }
    if(lamps.brake)lampAttributes.push(lamps.brake);if(lamps.signal)signalAttributes.push(lamps.signal);if(type==='police'&&lamps.emergency)this.heroEmergency.push(lamps.emergency);
    const m=new T.InstancedMesh(geo,lamps.material,1);m.setMatrixAt(0,new T.Matrix4());m.frustumCulled=false;
    if(part.pivot){
     const p=part.pivot,key=p.toArray().map(n=>n.toFixed(3)).join(':');
     const map=part.spin===false?fixed:moving;let n=map.get(key);
     if(!n){n=new T.Group();n.position.copy(p);n.rotation.order='YXZ';map.set(key,n);hero.add(n);}
     geo.translate(-p.x,-p.y,-p.z);n.add(m);
    }else hero.add(m);
   }
   this.heroWheels=[...moving].map(([key,wheel])=>{const p=wheel.position,front=p.z<0,brake=fixed.get(key);
    return {wheel,brake,baseY:p.y,brakeY:brake?.position.y,front,name:(p.x<0?'L':'R')+(front?'F':'B')};
   });
   if(this.heroWheels.length<4){this.loadError='Player vehicle wheel rig failed to load';return;}
   this.heroLampAttributes=lampAttributes;this.heroSignalAttributes=signalAttributes;this.heroGlass=[];this.player.add(hero);
   this.player.userData.heroReady=true;const d=this.renderer.domElement.dataset;
   Object.assign(d,{wheels:String(this.heroWheels.length),heroCar:'loaded',playerModel:carId,heroBrakeParts:String(lampAttributes.length),paintMeshes:String(this.heroPaint.length)});
  };
  const jobs=new Map();const register=(type,url,rotation,w,h,l,tier='near')=>{
   const key=type+(tier==='near'?'':'-'+tier);if(jobs.has(key))return jobs.get(key);
   const authoredBus=type===MARTA_BUS.type;
   const result=(authoredBus?Promise.resolve().then(()=>({scene:createMartaBus(tier==='near')})):loader.loadAsync(url)).then(g=>{
   const m=authoredBus?g.scene:normalize(type==='police'?refitChargerRear(g.scene):g.scene,rotation,w,h,l),isLow=tier!=='near',baked=authoredBus||type==='i3'||type==='porsche'||type==='defender';
   m.traverse(o=>{if(!o.isMesh)return;for(let a of (Array.isArray(o.material)?o.material:[o.material])){
    if(type==='hatch'&&/Details/i.test(a.name)){a.map=null;a.normalMap=null;a.roughnessMap=null;a.metalnessMap=null;a.emissiveMap=null;a.color.set(0x202429);a.emissive?.set(0);a.metalness=.05;a.roughness=.68;}
    if(type==='hatch'&&/Bodywork/i.test(a.name)){a.map=null;a.color.set(0x304b64);a.emissive?.set(0);a.metalness=.42;a.roughness=.38;}
    if(/paint|bodywork|body_Carpaint/i.test(a.name)){a.metalness=Math.min(a.metalness??.4,.50);a.roughness=Math.max(a.roughness??.4,.39);}
    if(this.uniform&&/^paint/i.test(a.name)){a.color.set(0xffffff);a.metalness=.38;a.roughness=.38;}
    if(!this.uniform&&type==='sedan'&&/carpaint/i.test(a.name)){a.color.set(0xffffff);a.metalness=.35;a.roughness=.37;}
    if(type==='tahoe'&&/^Material__7390$|^Material__7388$/i.test(a.name)){a.color.set(0x242a30);a.roughness=.60;a.metalness=.02;a.envMapIntensity=.22;}
    if(type==='tahoe'&&a.name==='Chrome'){a.color.set(0x777b80);a.roughness=.45;a.metalness=.55;}
    if((['prius','impala','armada','lincoln','defender'].includes(type))&&/^Paint_carla-/i.test(a.name)){a.color.set(0xffffff);a.metalness=.32;a.roughness=.4;}
    if(type==='hgv'&&/^MI_Details0[12]_European_HGV$/i.test(a.name)){a.metalnessMap=null;a.roughnessMap=null;a.metalness=.18;a.roughness=.72;a.envMapIntensity=.22;a.color.set(0xffffff);a.normalScale?.set(.65,.65);}
    if(type==='hgv'&&/Bodywork/i.test(a.name)){a.color.set(0xffffff);a.metalness=.25;a.roughness=.43;}
    if(type==='truck'&&a.name==='CarlaCola'){a.color.set(0xffffff);a.roughness=.48;a.metalness=.18;}
    if(type==='truck'&&/PolishedAluminiumWhite/i.test(a.name)){a.color.set(0x82898f);a.roughness=.46;a.metalness=.52;}
    if(type==='truck'&&/Rubber_Inst/i.test(a.name)){a.color.set(0x202226);a.roughness=.88;a.metalness=0;}
    if(type==='sprinter'&&/MI_BodyWork_Sprinter/i.test(a.name)){a.color.set(0xffffff);a.roughness=.38;a.metalness=.28;}
    if(type==='tahoe'&&a.name==='default'){a.name='TahoePaint';a.color.set(0xffffff);a.metalness=.38;a.roughness=.36;}
    if(type==='tahoe'&&a.name==='tree'){a.name='redLamp';a.emissive?.set(0x652017);a.color.set(0x8f1915);}
    if(!this.uniform&&type==='suv'&&/paintBlue/i.test(a.name)){a.color.set(0xffffff);a.metalness=.35;a.roughness=.39;}
    if(/redLamp|tail.?lamps?|tail.?lights?|brake.?light|lightRed/i.test(a.name)&&a.emissive){a.emissive.set(0x650b09);a.emissiveIntensity=.8;}
    tuneVehicleMaterial(a,type);a.needsUpdate=true;
   }});
   m.updateMatrixWorld(true);const batches=[];
   let parts=[];
   m.traverse(o=>{if(!o.isMesh)return;let geo=o.geometry.clone().applyMatrix4(o.matrixWorld);
    if(type==='sedan'&&/^(BlackWash|White)$/i.test(o.material?.name||''))removeTeslaFrontPlate(geo,l);

    let pivot=null,front=false,radius=.34,spin=true;
    if(baked){for(let n=o;n&&n!==m;n=n.parent){const a=/^(Wheel|Brake)_([FR])[LR]$/.exec(n.name);if(!a)continue;pivot=n.getWorldPosition(new T.Vector3());front=a[2]==='F';radius=Math.max(.22,pivot.y);spin=a[1]==='Wheel';break;}}
    else if(this.uniform){let n=o;while(n&&n!==m){if(/^wheel-(front|rear)-(left|right)(-inner)?$/i.test(n.name)){pivot=new T.Vector3();n.getWorldPosition(pivot);front=n.name.includes('front');radius=Math.max(.22,pivot.y);break;}n=n.parent;}}
    parts.push({id:parts.length,geo,mat:o.material,pivot,front,radius,spin});
   });
   if(baked){
    const pivots=new Set(parts.filter(p=>p.pivot&&p.spin).map(p=>p.pivot.toArray().map(x=>x.toFixed(3)).join(':')));
    if(pivots.size!==4)throw new Error('Invalid traffic wheel rig');
    const rigName=authoredBus?'rigMartaBus':'rig'+type;
    this.renderer.domElement.dataset[rigName+(tier==='mobile'?'Mobile':isLow?'Low':'')]=String(pivots.size);
   }
   else if(!this.uniform){
    let rig=type==="sedan"?rigTeslaWheels(parts,l,w):type==="suv"?rigCrvWheels(parts,l,w):type==="van"?rigOdysseyWheels(parts,l,w):type==="truck"?rigCarlaColaWheels(parts,l,w,h):type==="hgv"?rigEuropeanHgvWheels(parts,l,w):type==="prius"?rigCarlaPriusWheels(parts,l,w,h):(type==="impala"||type==="police-sedan")?rigCarlaImpalaWheels(parts,l,w,h):(type==="armada"||type==="police-suv")?rigCarlaArmadaWheels(parts,l,w,h):type==="lincoln"?rigCarlaLincolnWheels(parts,l,w,h):type==="ambulance"?rigCarlaAmbulanceWheels(parts,l,w,h):type==="police"?rigCarlaPolice20Wheels(parts,l,w,h):extractTrafficWheels(parts,l,w,h);
    if(rig.wheels>0){for(let p of parts)if(!rig.parts.some(r=>r.geo===p.geo))p.geo.dispose();parts=rig.parts;}
    this.renderer.domElement.dataset['rig'+type.replace(/-([a-z])/g,(_,c)=>c.toUpperCase())+(tier==='mobile'?'Mobile':isLow?'Low':'')]=String(rig.wheels);
   }
   if(PATROL_VARIANTS.includes(type)){
    if(this.renderer.domElement.dataset['rig'+type.replace(/-([a-z])/g,(_,c)=>c.toUpperCase())+(tier==='mobile'?'Mobile':isLow?'Low':'')]!=='4')throw new Error('Police wheel rig incomplete');
    parts=outfitPatrol(parts,type,w,l);
   }
   if(tier==='near'&&type===heroSpec.fleetType)buildFleetHero(type,parts,w,l);
   for(let part of parts){const brake=attachBrakeMaterial(part.mat,part.geo,type,w,l);const im=new T.InstancedMesh(part.geo,brake.material,80);for(const m of (Array.isArray(brake.material)?brake.material:[brake.material])){if(/HeadlightLens|^CarlaHeadLamps$|^BMWi3_HeadLightLED$/i.test(m.name)&&m.emissive){m.emissive.set(0xf0f4ff);m.emissiveMap=null;m.emissiveIntensity=this.headlightsOn?2.20:.42;this.npcHeadlamps.add(m);this.litFleetTiers.add(key)}if(m.userData.frontLampAmount){m.userData.frontLampAmount.value=this.headlightsOn?2.05:.34;this.npcHeadlamps.add(m);this.litFleetTiers.add(key)}this.registerChargerRearLamp(m);}im.count=0;im.frustumCulled=false;im.instanceMatrix.setUsage(T.DynamicDrawUsage);this.scene.add(im);
    batches.push({mesh:im,local:new T.Matrix4(),brake:brake.brake,signal:brake.signal,emergency:brake.emergency,paint:this.uniform?/^paint/i.test(part.mat?.name):type==='sedan'&&/carpaint/i.test(part.mat?.name)||type==='suv'&&/paintBlue/i.test(part.mat?.name)||type==='van'&&/^Body$/i.test(part.mat?.name)||type==='truck'&&/^CarlaCola$/i.test(part.mat?.name)||type==='hgv'&&/BodyWork/i.test(part.mat?.name)||(['prius','impala','armada','lincoln','defender'].includes(type))&&/^Paint_carla-/i.test(part.mat?.name)||type==='tahoe'&&/TahoePaint/i.test(part.mat?.name),pivot:part.pivot,front:part.front,radius:part.radius,spin:part.spin!==false});
   }
   this.instancedFleet.set(key,batches);if(!isLow)this.fleet.set(type,m);
   this.renderer.domElement.dataset.litFleetTiers=[...this.litFleetTiers].sort().join(',');this.renderer.domElement.dataset.fleetLoaded=String(this.readyTrafficCount);this.renderer.domElement.dataset.lodLoaded=String(this.instancedFleet.size);this.renderer.domElement.dataset.rollingParts=String([...this.instancedFleet.values()].flat().filter(p=>p.pivot).length);
     return true;
   }).catch(e=>{
    if(tier==='near'&&type===heroSpec.fleetType&&!this.player.userData.heroReady)this.loadError='Player vehicle failed to load';
    console.warn('Traffic asset unavailable:',key,e);
    return false;
   });
   jobs.set(key,result);return result;
  };
  // The bus is optional, procedural art, so there is no network fetch and
  // neither tier counts toward the game loader's critical fleet requirement.
  if(showMartaBus)for(const tier of ['near','mobile'])void register(MARTA_BUS.type,null,0,MARTA_BUS.width,MARTA_BUS.height,MARTA_BUS.length,tier);
  const mobileNames={sedan:'model3-surface-lamps-reviewed',suv:'crv-lamps-reviewed',van:'odyssey-reviewed',truck:'carla-truck',hgv:'carla-hgv-reviewed',prius:'carla-prius-reviewed',impala:'carla-impala-reviewed',armada:'carla-armada-reviewed',lincoln:'carla-lincoln-reviewed',ambulance:'carla-ambulance-reviewed-livery',police:'carla-police20-gsp'};
  // First load one drive-quality representation per common make. The alternate
  // LODs and the rare utility vehicles should not sit on the critical network path.
  const tiers=([type,url,rot,w,h,l,low])=>{
   const mobile=MOBILE_ASSETS['./assets/mobile-'+mobileNames[type]+'.glb'];
   return {near:()=>register(type,url,rot,w,h,l),low:low?()=>register(type,low,rot,w,h,l,'low'):()=>Promise.resolve(false),
    mobile:mobile?()=>register(type,mobile,rot,w,h,l,'mobile'):null};
  };
  let bootStarted=false,backgroundStarted=false;
  this.ensureTier=(compact)=>{
   if(bootStarted)return;bootStarted=true;
   for(const model of trafficModels){
    const type=model[0];if(!this.bootTrafficTypes.has(type))continue;
    const t=tiers(model);
    const fastVisionBoot=this.visionFleet&&compact&&type!==heroSpec.fleetType;
    const useMobile=compact&&(this.rareFleetTypes.has(type)||fastVisionBoot)&&type!==heroSpec.fleetType&&t.mobile;
    const useLow=fastVisionBoot&&!useMobile&&!!model[6];
    const preferred=useMobile?t.mobile:useLow?t.low:t.near,backup=useMobile||useLow?t.near:compact&&t.mobile?t.mobile:t.low;
    void (async()=>{
     if(!await preferred()&&type!==heroSpec.fleetType)await backup();
     this.bootTrafficDone.add(type);
    })();
   }
  };
  this.loadBackgroundFleet=()=>{
   if(backgroundStarted)return;backgroundStarted=true;
   setTimeout(()=>{
    const rare=trafficModels.filter(([id])=>!this.bootTrafficTypes.has(id)).sort(([a],[b])=>Number(PATROL_VARIANTS.includes(b))-Number(PATROL_VARIANTS.includes(a)));
    const extras=trafficModels.filter(([id])=>this.bootTrafficTypes.has(id));
    const queue=[...rare,...extras];
    const worker=async()=>{
     while(queue.length){
      const model=queue.shift(),t=tiers(model),type=model[0],compact=this.compact;
      if(this.bootTrafficTypes.has(type)){
       // An already usable model remains available if a secondary tier fails.
       if(compact&&t.mobile)await t.mobile();else await t.low();
      }else{
       const preferred=compact&&t.mobile?t.mobile:t.near;
       if(!await preferred()){if(preferred===t.near)await t.low();else await t.near();}
       else if(!compact)await t.low();
      }
     }
    };
    void Promise.all([worker(),worker()]).then(()=>{this.renderer.domElement.dataset.trafficBackground='done';});
   },1200);
  };

  this.patrolViews=new Map();this.cars=new Map();this.fallbackTemplates=new Map();this.chunks=new Map();this.grassTex=turf.map=groundTexture("grass");this.gravelTex=gravel.map=groundTexture("gravel");this.snowTex=groundTexture("snow");
  this.slushMat=mat(0xd3d9db,{map:snowEdgeTexture(),transparent:true,opacity:0,depthWrite:false,roughness:.96,polygonOffset:true,polygonOffsetFactor:-1});this.slushMat.visible=false;turf.color.setHex(0x74766b);gravel.color.setHex(0x9c9890);turf.envMapIntensity=0;gravel.envMapIntensity=.04;this.buildMats=Array.from({length:FACADES.length},(_,i)=>buildingMat(i));this.buildMat=this.buildMats[0];const pavement=asphaltTextures(this.renderer.capabilities.getMaxAnisotropy());roadmat.map=pavement.color;roadmat.normalMap=pavement.normal;roadmat.roughnessMap=pavement.roughness;roadmat.normalScale.set(.48,.48);roadmat.vertexColors=true;roadmat.needsUpdate=true;attachFixedTunnelLight(roadmat,2.65,true);this.wetReflection=makeWetReflection(roadmat,this.renderer);
  const board=document.createElement('canvas');board.width=512;board.height=256;const bc=board.getContext('2d');bc.fillStyle='#17664e';bc.fillRect(0,0,512,256);bc.strokeStyle='#f2f1eb';bc.lineWidth=5;bc.strokeRect(9,9,494,238);bc.fillStyle='#fff';bc.font='bold 44px Arial';bc.textAlign='center';bc.fillText('DOWNTOWN',256,81);bc.font='bold 36px Arial';bc.fillText('CONNECTOR',256,136);bc.font='bold 46px Arial';bc.fillText('↓    ↓    ↓',256,207);const signTex=new T.CanvasTexture(board);signTex.colorSpace=T.SRGBColorSpace;this.signMat=new T.MeshStandardMaterial({map:signTex,roughness:.75,metalness:0,emissive:0x102e22,emissiveIntensity:.12});
  this.poolMat=new T.MeshBasicMaterial({map:lampPoolTexture(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});const hc=document.createElement('canvas');hc.width=128;hc.height=256;const hg=hc.getContext('2d'),hd=hg.createRadialGradient(64,128,1,64,128,64);hd.addColorStop(0,'rgba(236,244,255,.38)');hd.addColorStop(.33,'rgba(221,232,246,.25)');hd.addColorStop(.70,'rgba(218,231,248,.08)');hd.addColorStop(1,'rgba(220,232,250,0)');hg.save();hg.translate(0,-128);hg.scale(1,2);hg.fillStyle=hd;hg.fillRect(0,64,128,128);hg.restore();this.headlightMat=new T.MeshBasicMaterial({map:lowBeamTexture(),transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1});this.headlightBeams=[-1,1].map(side=>{let q=mesh(new T.PlaneGeometry(7.6,42),this.headlightMat);q.rotation.x=-Math.PI/2;this.scene.add(q);return{side,q};});this.headlightSpot=new T.SpotLight(0xf2f5ff,0,64,.32,.72,1.5);this.scene.add(this.headlightSpot,this.headlightSpot.target);this.trafficBeams=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),this.headlightMat.clone(),160);this.trafficBeams.material.opacity=.5;this.trafficBeams.count=0;this.trafficBeams.frustumCulled=false;this.scene.add(this.trafficBeams);this.streetLights=Array.from({length:4},()=>{let l=new T.PointLight(0xffe4c3,0,40,2);this.scene.add(l);return l});this.emergencyGlow=[0x166bff,0x166bff,0x166bff].map(color=>{let l=new T.PointLight(color,0,18,1.6);this.scene.add(l);return l});this.camera.position.set(0,4.1,9);
  const sc=document.createElement('canvas');sc.width=sc.height=128;let sg=sc.getContext('2d'),sr=sg.createRadialGradient(64,64,14,64,64,64);sr.addColorStop(0,'rgba(0,0,0,.72)');sr.addColorStop(.6,'rgba(0,0,0,.45)');sr.addColorStop(1,'rgba(0,0,0,0)');sg.fillStyle=sr;sg.fillRect(0,0,128,128);this.carShadow=new T.Mesh(new T.PlaneGeometry(3.1,6.2),new T.MeshBasicMaterial({map:new T.CanvasTexture(sc),transparent:true,depthWrite:false}));this.carShadow.rotation.x=-Math.PI/2;this.scene.add(this.carShadow);
    // Every traffic vehicle shares one batched soft road-contact shadow.
  const shadowGeo=new T.PlaneGeometry(1,1);shadowGeo.rotateX(-Math.PI/2);
  this.trafficShadows=new T.InstancedMesh(shadowGeo,this.carShadow.material,80);this.trafficShadows.count=0;this.trafficShadows.frustumCulled=false;this.trafficShadows.instanceMatrix.setUsage(T.DynamicDrawUsage);this.scene.add(this.trafficShadows);
  // One instanced projected wet-light pass, not extra scene renders or
  // glowing lamp meshes. Only visible on wet pavement.
  const rg=new T.PlaneGeometry(1,1);rg.rotateX(-Math.PI/2);this.wetLights=new T.InstancedMesh(rg,makeWetLampMaterial(),WET_LAMP_CAP);this.wetLights.count=0;this.wetLights.visible=false;this.wetLights.frustumCulled=false;this.wetLights.instanceMatrix.setUsage(T.DynamicDrawUsage);this.scene.add(this.wetLights);const mist=document.createElement('canvas');mist.width=mist.height=64;const mg=mist.getContext('2d'),md=mg.createRadialGradient(32,32,0,32,32,32);md.addColorStop(0,'rgba(219,225,231,.45)');md.addColorStop(.35,'rgba(209,216,226,.23)');md.addColorStop(1,'rgba(180,190,204,0)');mg.fillStyle=md;mg.fillRect(0,0,64,64);this.sprayMesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(mist),transparent:true,depthWrite:false,opacity:.45,side:T.DoubleSide}),80);this.sprayMesh.count=0;this.sprayMesh.frustumCulled=false;this.scene.add(this.sprayMesh);
  this.policeBase=new T.InstancedMesh(box(1.28,.08,.29),mat(0x25282a),8);this.policeBase.count=0;this.policeBase.frustumCulled=false;this.scene.add(this.policeBase);
  this.policeLens=new T.InstancedMesh(box(.60,.115,.26),new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}),16);this.policeLens.count=0;this.policeLens.frustumCulled=false;this.scene.add(this.policeLens);


  this.instanceColors=new Map();this.visibleFrustum=new T.Frustum();this.frustumMatrix=new T.Matrix4();this.frustumSphere=new T.Sphere();this.target=new T.Vector3();this.cameraAim=new T.Vector3();this.camType=0;this.resize();
  window.addEventListener('resize',()=>this.resize());
 }
 setQuality(quality='auto'){
  this.quality=quality;const compact=quality==='compatibility'||(quality==='auto'&&this.deviceTouch);
  this.pixelCeiling=Math.min(devicePixelRatio,compact?1.15:1.6);this.pixelFloor=Math.min(devicePixelRatio,compact?.80:1.15);
  this.compact=compact;this.ensureTier?.(compact);this.visibleDistance=compact?145:225;this.lodDistance=compact?48:78;this.renderer.setPixelRatio(this.pixelCeiling);this.resize();this.renderer.domElement.dataset.quality=compact?'compatibility':'high';
 }
 registerChargerRearLamp(m){
  if(!m.userData.chargerRearRunning)return;
  m.userData.chargerRearRunning.value=this.headlightsOn?.49:0;this.chargerRearLamps.add(m);
 }
 setEnvironment(time,weather){
  this.wetReflection.invalidate();
  this.dayNight=['day','sunset','night'].includes(time)?time:'night';this.weather=['rain','snow'].includes(weather)?weather:'dry';
  const day=this.dayNight==='day',sunset=this.dayNight==='sunset',rain=this.weather==='rain',snow=this.weather==='snow',overcast=rain||snow,sky=day?(snow?0xc0c9d0:rain?0xa0a9b1:0xa4c4df):sunset?(overcast?0x71717d:0xba826b):(snow?0x111922:rain?0x080d13:0x05070b);
  this.sky.material.uniforms.uDay.value=day?1:0;this.sky.material.uniforms.uRain.value=overcast?1:0;this.sky.material.uniforms.uSunset.value=sunset?1:0;this.scene.background.setHex(sky);this.scene.fog.color.setHex(sky);this.scene.fog.density=snow?.0065:rain?.010:day?.0035:.0043;
  this.hemisphere.color.setHex(day?0xe3edff:0xc5d0dd);this.hemisphere.groundColor.setHex(day?0x9b9a91:0x454242);this.hemisphere.intensity=day?(overcast?2.25:2.2):sunset?(rain?.62:.73):.13;
  this.sun.position.set(...(sunset?[38,12,-100]:[-22,35,-30]));this.sun.color.setHex(sunset?0xffb981:day?0xffeedc:0xd5e1ed);this.sun.intensity=day?(overcast?.65:3.2):sunset?(rain?.31:2.0):.12;this.fill.intensity=day?(rain?.5:.65):sunset?.20:.07;
  this.scene.environmentIntensity=day?.76:sunset?.40:.12;roadmat.color.setHex(rain?0x6c7075:0x656563);roadmat.roughness=rain?.44:1;roadmat.metalness=rain?.055:0;roadmat.normalScale.setScalar(rain?.24:.47);
  for(let m of this.buildMats)m.emissiveIntensity=day?0:sunset?.15:.32;lampMaterial.emissiveIntensity=day?.12:2.5;this.poolMat.opacity=day?0:sunset?.25:rain?.67:.56;this.headlightsOn=!day||overcast;for(const m of this.chargerRearLamps)m.userData.chargerRearRunning.value=this.headlightsOn?.49:0;this.headlightMat.opacity=day?(overcast?.13:0):sunset?.33:rain?.57:.57;this.headlightSpot.intensity=day?(overcast?22:0):sunset?72:rain?120:150;this.trafficBeams.visible=this.headlightsOn;this.trafficBeams.material.opacity=day?(overcast?.14:0):sunset?.22:rain?.30:.30;for(const m of this.npcHeadlamps){if(m.userData.frontLampAmount)m.userData.frontLampAmount.value=this.headlightsOn?2.05:.34;else m.emissiveIntensity=this.headlightsOn?2.20:.42;}for(const m of this.heroHeadlamps)m.emissiveIntensity=this.headlightsOn?1.65:.16;for(const l of this.streetLights)l.intensity=day?0:sunset?210:rain?420:540;
  if(rain&&!this.rainMesh){const count=1150,g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(count*6),3).setUsage(T.DynamicDrawUsage));this.rainMesh=new T.LineSegments(g,new T.LineBasicMaterial({color:0xc7d5e4,transparent:true,opacity:.62,depthWrite:false}));this.rainMesh.frustumCulled=false;this.scene.add(this.rainMesh);const rand=rng(8297);this.drops=Array.from({length:count},()=>[rand()*42-21,rand()*14,rand()*75-37.5]);}
  turf.map=snow?this.snowTex:this.grassTex;gravel.map=snow?this.snowTex:this.gravelTex;
  turf.color.setHex(snow?0xd3d9dc:0x74766b);gravel.color.setHex(snow?0xbdc5c8:0x9c9890);
  this.updateRuralGround(snow);
  this.slushMat.visible=snow;this.slushMat.opacity=snow?.80:0;
  if(snow&&!this.snowMesh){
   const count=780,g=new T.BufferGeometry();
   g.setAttribute('position',new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage));
   const c=document.createElement('canvas');c.width=c.height=32;const cg=c.getContext('2d'),dot=cg.createRadialGradient(16,16,1,16,16,15);
   dot.addColorStop(0,'rgba(255,255,255,.90)');dot.addColorStop(.53,'rgba(255,255,255,.55)');dot.addColorStop(1,'rgba(255,255,255,0)');cg.fillStyle=dot;cg.fillRect(0,0,32,32);
   this.snowMesh=new T.Points(g,new T.PointsMaterial({map:new T.CanvasTexture(c),color:0xe0ebf5,size:.125,transparent:true,opacity:.82,depthWrite:false,sizeAttenuation:true}));
   this.snowMesh.frustumCulled=false;this.scene.add(this.snowMesh);
   const random=rng(1547);this.flakes=Array.from({length:count},()=>[random()*30-15,random()*9,random()*57-45,random()*1.7+.7,random()*6.28]);
  }
  if(this.snowMesh){this.snowMesh.visible=snow;this.snowMesh.material.color.setHex(day?0xc5d3de:0xe0ebf5);}
  this.renderer.domElement.dataset.snow=snow?'active':'off';
  if(this.rainMesh){this.rainMesh.visible=rain;this.rainMesh.material.color.setHex(day?0x737f88:0xb9cee3);this.rainMesh.material.opacity=day?.72:.55;}this.wetLights.visible=rain;this.sprayMesh.visible=rain;this.wetLights.material.opacity=day?.25:sunset?.59:.79;
  this.outsideLighting={hemisphere:this.hemisphere.intensity,sun:this.sun.intensity,fill:this.fill.intensity,street:this.streetLights[0].intensity};
  this.renderer.domElement.dataset.timeOfDay=this.dayNight;this.renderer.domElement.dataset.weather=this.weather;this.needsRender=true;
 }
 updateRain(x,z,speed,dt){if(!this.rainMesh?.visible)return;const a=this.rainMesh.geometry.attributes.position.array;for(let i=0;i<this.drops.length;i++){const d=this.drops[i];d[1]-=dt*16;d[2]+=speed*dt*.6;if(d[1]<0)d[1]+=14;if(d[2]>37.5)d[2]-=75;const j=i*6;a[j]=x+d[0];a[j+1]=d[1];a[j+2]=z+d[2];a[j+3]=a[j]-.08;a[j+4]=d[1]+.53;a[j+5]=a[j+2]-.23-Math.min(.40,speed*.006)}this.rainMesh.geometry.setDrawRange(0,this.compact?1200:2300);this.rainMesh.geometry.attributes.position.needsUpdate=true}
 updateSnow(x,z,speed,dt){
  if(!this.snowMesh?.visible)return;
  const position=this.snowMesh.geometry.attributes.position,array=position.array;
  const count=this.compact?450:this.flakes.length;
  for(let i=0;i<count;i++){
   const d=this.flakes[i],j=i*3;
   d[1]-=dt*d[3];if(d[1]<0)d[1]+=9;
   d[2]+=dt*(1.35+speed*.48);if(d[2]>12)d[2]-=57;
   d[4]+=dt*(.75+d[3]*.28);
   array[j]=x+d[0]+Math.sin(d[4])*1.3;array[j+1]=d[1];array[j+2]=z+d[2];
  }
  this.snowMesh.geometry.setDrawRange(0,count);position.needsUpdate=true;
 }
 setPlayerPaint(color){this.selectedPaint=color;for(const m of this.heroPaint)m.color.setHex(color);this.renderer.domElement.dataset.playerPaint=color.toString(16);this.needsRender=true}
 renderGarage(angle=GARAGE_ANGLE){
  if(!this.player.userData.heroReady)return;
  if(!this.garageScene){
   const scene=this.garageScene=new T.Scene();scene.background=new T.Color(0x252629);scene.fog=new T.Fog(0x252629,18,45);scene.environment=this.scene.environment;scene.environmentIntensity=.86;
   const car=this.garageCar=this.player.children[0].clone(true);scene.add(car);
   scene.add(new T.HemisphereLight(0xece5db,0x4c4340,1.78));
   const key=new T.DirectionalLight(0xffe7ca,3.05);key.position.set(-4,7,5);scene.add(key);
   const fill=new T.DirectionalLight(0xe7e9ed,2.18);fill.position.set(5,4,-6);scene.add(fill);
   const rim=new T.DirectionalLight(0xfff5e4,1.1);rim.position.set(-6,3,-5);scene.add(rim);
   this.garageWorkshop=makeWorkshop();scene.add(this.garageWorkshop);
   const shadow=mesh(new T.PlaneGeometry(3.2,5.4),new T.MeshBasicMaterial({map:this.carShadow.material.map,transparent:true,opacity:.75,depthWrite:false}),0,.005,0);shadow.rotation.x=-Math.PI/2;scene.add(shadow);
   this.garageCamera=new T.PerspectiveCamera(39,1,.1,120);
  }
  const displaySpec=this.garageOfferSpec||this.heroSpec;
  const c=this.garageCamera;c.aspect=this.renderer.domElement.clientWidth/this.renderer.domElement.clientHeight;
  const portrait=c.aspect<.86;
  const radius=Math.max(portrait?Math.min(19,6.65/c.aspect):c.aspect<1.1?9.4:7.7,(displaySpec.length||4.5)*(portrait?2:1.58));
  const offset=c.aspect>=1.17?-1.38:0,lateralX=Math.cos(angle)*offset,lateralZ=-Math.sin(angle)*offset;
  const showHeight=displaySpec.fleetType?Math.max(.63,displaySpec.height*.46):.63;c.position.set(Math.sin(angle)*radius+lateralX,2.35+Math.max(0,showHeight-.63),Math.cos(angle)*radius+lateralZ);c.lookAt(lateralX,portrait?showHeight-1.30:showHeight,lateralZ);c.updateProjectionMatrix();
  showWorkshopWalls(this.garageWorkshop,c.position);
  this.renderer.domElement.dataset.garageAngle=String(angle);
  this.renderer.render(this.garageScene,c);
  if(import.meta.env.DEV)this.renderer.domElement.dataset.garageDrawCalls=String(this.renderer.info.render.calls);
 }
 async showGarageOffer(car,paint,angle){
  this.renderGarage(angle());
  const token=this.garageOfferToken=(this.garageOfferToken||0)+1;
  if(this.garageOfferMesh){
   this.garageScene.remove(this.garageOfferMesh);for(const m of this.garageOfferMaterials)m.dispose();
   this.garageOfferMesh=null;
  }
  this.garageOfferSpec=car;
  this.garageCar.visible=!car;
  delete this.renderer.domElement.dataset.garagePreview;
  this.renderGarage(angle());
  if(!car)return true;
  try{
   const source=await this.loadGarageVehicle(car);
   if(this.garageOfferToken!==token)return false;
   const model=source.clone(true),materials=new Map();
   model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const display=m=>{
     if(!materials.has(m)){const owned=m.clone();
      if(paint!=null&&/paint|^Body$|^CarlaCola$/i.test(m.name))owned.color?.setHex(paint);
      materials.set(m,owned);}
     return materials.get(m);
    };
    mesh.material=Array.isArray(mesh.material)?mesh.material.map(display):display(mesh.material);
   });
   this.garageOfferMesh=model;this.garageOfferMaterials=[...materials.values()];
   this.garageScene.add(model);this.renderer.domElement.dataset.garagePreview=car.id;
   this.renderGarage(angle());return true;
  }catch{return false;}
 }
 // Visual-only, measured parking plan. Project the sensor-local
 // confirmed space relative to the displayed car pose; never feed display
 // coordinates back to parking perception or control.
 showParkingPlan(report,yaw=0,kind='perpendicular'){
  const svg=document.querySelector('#vision-parking-plan-overlay');if(!svg)return;
  const plan=report?.plan,pose=report?.pose,active=['positioning','reposition reverse','stopping','reverse turn','counterturn','perp align','centering','settling','complete'].includes(report?.state);
  if(!active||!plan?.camera||!pose||this.sensorLab?.primaryView||this.sensorLab?.externalPrimaryTile){svg.setAttribute('hidden','');return;}
  const layout=this.sensorLab?.atlas?.layout(this.renderer.domElement,this.sensorLab.panel);
  if(!layout||![plan.centerX,plan.camera.left,plan.camera.right,pose.x,pose.z,pose.heading,yaw].every(Number.isFinite)){svg.setAttribute('hidden','');return;}
  const theta=yaw-pose.heading,cos=Math.cos(theta),sin=Math.sin(theta),position=this.player.position;
  this.parkingPlanPoint??=new T.Vector3();this.camera.updateMatrixWorld();
  const project=(x,z)=>{const dx=x-pose.x,dz=z-pose.z,v=this.parkingPlanPoint.set(position.x+dx*cos+dz*sin,.045,position.z+dx*sin-dz*cos).project(this.camera);return v.z>-1&&v.z<1?[(v.x+1)*layout.width/2,(1-v.y)*layout.viewportHeight/2]:null;};
  // Control plan and visual paint have separate provenance. Draw only the
  // actual calibrated stripe intervals registered from visible RGB support;
  // the controller's coarse bay width/centre never supplies missing paint.
  const measured=report.paintPlan,center=project(plan.centerX,(plan.camera.left+plan.camera.right)/2);
  if(!center){svg.setAttribute('hidden','');return;}
  const edges=measured?[...measured.left,...measured.right].map(segment=>segment.map(p=>project(p.x,p.z))).filter(segment=>segment.every(Boolean)):[];
  const path=edges.map(([a,b])=>'M'+a.join(' ')+'L'+b.join(' ')).join(' ');
  svg.setAttribute('viewBox','0 0 '+layout.width+' '+layout.height);
  svg.style.clipPath='inset(0 0 '+Math.max(0,layout.height-Math.min(layout.viewportHeight,layout.strip.top-layout.full.top))+'px 0)';
  // Fill only a longitudinal interval supported by both observed stripes.
  // Gaps remain gaps; do not use estimated vehicle dimensions as paint.
  const common=[];
  if(measured)for(const left of measured.left)for(const right of measured.right){
   const lo=Math.max(left[0].x,right[0].x),hi=Math.min(left[1].x,right[1].x);if(hi-lo<1)continue;
   const z=(line,x)=>line[0].z+(line[1].z-line[0].z)*(x-line[0].x)/(line[1].x-line[0].x);
   const q=[project(lo,z(left,lo)),project(hi,z(left,hi)),project(hi,z(right,hi)),project(lo,z(right,lo))];
   if(q.every(Boolean))common.push('M'+q.map(p=>p.join(' ')).join('L')+'Z');
  }
  svg.querySelector('.parking-space-area').setAttribute('d',common.join(' '));
  svg.dataset.parked=String(report.state==='complete');
  svg.querySelector('path.parking-space-outline').setAttribute('d',path);svg.querySelector('path.parking-space-highlight').setAttribute('d',path);
  svg.querySelector('.parking-space-marker').setAttribute('transform','translate('+center.join(' ')+')');
  svg.removeAttribute('hidden');
 }
 get readyTrafficCount(){return this.bootTrafficDone.size;}
 get readyVehicleCount(){return Number(!!this.player.userData.heroReady)+this.readyTrafficCount;}
 get assetsReady(){return this.readyVehicleCount===this.expectedFleetCount+1;}
 resize(){this.needsRender=true;let w=this.renderer.domElement.clientWidth,h=this.renderer.domElement.clientHeight;this.renderer.setSize(w,h,false);const layout=this.sensorLab?.atlas?.layout(this.renderer.domElement,this.sensorLab.panel);this.camera.aspect=w/(layout?.viewportHeight??h);this.camera.updateProjectionMatrix()}
 setRoute(route){
  const key=route==='parking'?'parking':route==='rural'?'rural':route==='navigation'?'navigation':'connector';
  if((this.route||'connector')===key)return;
  this.route=key;
  for(const group of this.chunks.values()){this.scene.remove(group);group.traverse(o=>{if(o.isMesh&&!([sharedBuildingGeo,lampGeometry].includes(o.geometry)))o.geometry.dispose()});}
  this.chunks.clear();this.needsRender=true;this.cameraStarted=false;
  if(key==='rural'&&!this.ruralPalette){
   this.ruralPalette=createRuralPalette(roadmat);
   this.ruralGround=['grass','grassDeep','pasture','dirt'].map(name=>{const m=this.ruralPalette[name];return {m,map:m.map,color:m.color.getHex()};});
   this.updateRuralGround(this.weather==='snow');
  }
 }
 updateRuralGround(snow){
  for(const {m,map,color} of this.ruralGround||[]){
   m.color.setHex(snow?0xc3ccd0:color);m.map=snow?this.snowTex:map;m.needsUpdate=true;
  }
 }
 addDistrictChunk(g,a,b){
  const flat=()=>0,cuts=districtCuts(a,b);
  // Union cross sections prevent overlapping road meshes / painted seams at
  // intersections. Render the same physical rects the map transducer sees.
  for(let i=0;i<cuts.length-1;i++){
   const lo=cuts[i],hi=cuts[i+1];
   for(const r of districtPavedBands((lo+hi)*.5))g.add(roadRibbon(lo,hi,r.left,r.right,roadmat,0,flat));
  }
  const line=(x1,z1,x2,z2,width,height,material,y)=>{
   const length=Math.hypot(x2-x1,z2-z1);if(length<.001)return;
   const m=mesh(box(width,height,length),material,(x1+x2)/2,y,-(z1+z2)/2);
   m.rotation.y=-Math.atan2(x2-x1,z2-z1);g.add(m);
  };
  for(const p of districtPaintSegments(a,b)){
   let {x1,z1,x2,z2}=p;
   if(x1===x2){z1=Math.max(a,z1);z2=Math.min(b,z2);if(z2<=z1)continue;}
   else if(z1<a||z1>=b)continue;
   line(x1,z1,x2,z2,p.kind==='yellow'?.12:.055,.014,p.kind==='yellow'?edge:stripe,.014);
  }
  for(const c of districtBoundarySegments(a,b))if(c.name.startsWith('district-curb'))
   line(c.x0,c.from,c.x1,c.to,.22,.14,medianMat,.07);
  // Low-rise commercial blocks, with collision walls matching each footprint.
  for(const block of DISTRICT_BUILDINGS){
   const cx=(block.left+block.right)*.5,cz=(block.south+block.north)*.5;
   if(cz<a||cz>=b)continue;
   const w=block.right-block.left,d=block.north-block.south,h=block.height;
   g.add(mesh(box(w+2,.12,d+2),medianMat,cx,.025,-cz));
   g.add(mesh(box(w,h,d),this.buildMats[block.kind==='retail'?1:0],cx,h*.5,-cz));
   g.add(mesh(box(w+.4,.3,d+.4),concrete,cx,h+.15,-cz));
   for(let z=block.south+3;z<block.north-2;z+=5){
    g.add(mesh(box(.12,2.4,3.9),glass,block.left-.07,1.8,-z));
    g.add(mesh(box(.12,2.4,3.9),glass,block.right+.07,1.8,-z));
   }
  }
  // One continuous retail building, a glazed entrance and canopy facing the
  // real parking area. The four physical wall segments use the same bounds.
  const m=MALL_BUILDING,mz=(m.south+m.north)*.5;
  if(mz>=a&&mz<b){
   const cx=(m.left+m.right)*.5,w=m.right-m.left,d=m.north-m.south,h=m.height;
   g.add(mesh(box(w,h,d),this.buildMats[1],cx,h*.5,-mz));
   g.add(mesh(box(w+.45,.32,d+.45),concrete,cx,h+.16,-mz));
   for(let z=m.south+4;z<m.north-3;z+=6){
    g.add(mesh(box(.14,2.7,4.9),glass,m.left-.08,1.8,-z));
    g.add(mesh(box(.20,.13,5.05),railmat,m.left-.14,3.23,-z));
   }
   g.add(mesh(box(.22,5.5,11),medianMat,m.left-.18,2.75,-mz));
   g.add(mesh(box(.24,3.3,7.6),glass,m.left-.32,1.8,-mz));
   g.add(mesh(box(4.0,.25,10.8),concrete,m.left-1.65,4.5,-mz));
   this.mallSignMat??=(()=>{const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const c=canvas.getContext('2d');c.fillStyle='#eee9df';c.fillRect(0,0,512,128);c.fillStyle='#26313a';c.font='bold 45px Arial';c.textAlign='center';c.fillText('SWIM MALL',256,81);const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;return new T.MeshStandardMaterial({map:tex,roughness:.72});})();
   const sign=mesh(new T.PlaneGeometry(8.8,2.2),this.mallSignMat,m.left-.36,5.8,-mz);sign.rotation.y=-Math.PI/2;g.add(sign);
  }
  // Scaled local light fixtures outside the lot and road intersections.
  for(let z=MALL_LOT.south+8;z<MALL_LOT.north-4;z+=18)if(z>=a&&z<b){
   for(const x of [MALL_LOT.left-1.0,MALL_LOT.right+1.0]){
    if(districtPavedBands(z).some(r=>x>=r.left&&x<=r.right))continue;
    g.add(mesh(box(.13,6.0,.13),railmat,x,3,-z));g.add(mesh(box(.66,.16,.27),lampMaterial,x,5.95,-z));
    const pool=mesh(new T.PlaneGeometry(18,22),this.poolMat,x,.009,-z);pool.rotation.x=-Math.PI/2;g.add(pool);
   }
  }
 }
 chunk(n){
  if(this.route==='navigation'){
   const a=n*CHUNK,chunkEnd=a+CHUNK,b=Math.min(chunkEnd,DISTRICT_START),g=new T.Group(),flat=()=>0;
   g.add(roadRibbon(a,chunkEnd,-140,140,turf,-.09,flat));
   if(a<b){
   // Use the same world geometry for visible paint and physical rail data.
   // Separate bands at a fork avoid stretching one surface across the gore.
   const cuts=[a,b,...Object.values(NAV_JUNCTIONS).flatMap(j=>[j.start,j.end]).filter(z=>z>a&&z<b)].sort((x,y)=>x-y);
   for(let i=0;i<cuts.length-1;i++){
    const lo=cuts[i],hi=cuts[i+1],mid=(lo+hi)*.5;
    for(const r of navRoadGeometry(mid).roads){
     const bound=(key,off)=>z=>{const section=navRoadGeometry(Math.max(lo+1e-5,Math.min(hi-1e-5,z))).roads.find(q=>q.id===r.id)??r;return section[key]+(key==='right'&&Number.isFinite(section.rightShoulder)?section.rightShoulder:off);};
     g.add(roadRibbon(lo,hi,bound('left',-.68),bound('right',r.id===navRoadGeometry(mid).roads.at(-1).id?2.6:.68),roadmat,0,flat));
    }
   }
   for(let lo=a;lo<b;lo+=3){
    const hi=Math.min(lo+3,b),mids=navRoadGeometry((lo+hi)*.5).markings;
    for(const m of mids){
     if(m.kind==='dashed'&&Math.floor(lo/3)%4>=2)continue;
     const match=z=>navRoadGeometry(z).markings.find(q=>q.id===m.id)?.x;
     const x0=match(lo+.0001),x1=match(hi-.0001);
     if(!Number.isFinite(x0)||!Number.isFinite(x1)||Math.abs(x1-x0)>1.15)continue;
     const pos=z=>x0+(x1-x0)*(z-lo)/(hi-lo);
     g.add(roadRibbon(lo,hi,z=>pos(z)-.055,z=>pos(z)+.055,m.kind==='yellow'?edge:stripe,.016,flat));
    }
   }
   for(const s of navRailSegments(a,b)){
    const pos=z=>s.x0+(s.x1-s.x0)*(z-s.from)/(s.to-s.from);
    g.add(roadRibbon(s.from,s.to,z=>pos(z)-.11,z=>pos(z)+.11,railmat,.74,flat));
    g.add(roadRibbon(s.from,s.to,z=>pos(z)-.11,z=>pos(z)+.11,railmat,[.10,.74],flat));
   }
   // Urban interchanges have ordinary roadside light fixtures and
   // pools, just like the shared Connector. Mount only on real verges.
   for(const site of navigationLampSites(a+12)){
    g.add(mesh(box(.105,8.5,.105),railmat,site.poleX,4.25,-site.z));
    g.add(mesh(box(3.1,.09,.09),railmat,site.poleX-1.45,8.5,-site.z));
    g.add(mesh(lampGeometry,lampMaterial,site.lightX,8.46,-site.z));
    const pool=mesh(new T.PlaneGeometry(site.poolWidth,44),this.poolMat,site.poolX,.008,-site.z);pool.rotation.x=-Math.PI/2;g.add(pool);
   }
   // Reuse the shared Connector's facade palette and genuine scaled wall
   // geometry. Seed the landscaping and building profiles independently per
   // chunk; keep every visual object outside the highway and gore ribbons.
   const rand=rng(n+58319);
   for(const side of [-1,1]){
    const roadSide=side<0?-18:56;
    for(let z=a+5+rand()*9;z<b;z+=12+rand()*10){
     const x=roadSide+side*(2+rand()*7),h=2.0+rand()*3.2,rad=.8+rand()*1.45;
     g.add(mesh(new T.CylinderGeometry(.12,.21,h*.67,7),railmat,x,h*.335,-z));
     const tree=mesh(new T.IcosahedronGeometry(rad,1),rand()>.45?shrubDark:shrubMat,x,h*.68,-z);
     tree.scale.set(.8+rand()*.35,1.0+rand()*.6,.8+rand()*.35);g.add(tree);
    }
    if((n+(side<0?0:1))%4===2)continue;
    const style=Math.floor(rand()*this.buildMats.length),material=this.buildMats[style],floor=FACADES[style].floor;
    const form=Math.floor(rand()*FOOTPRINTS.length),w=17+rand()*24,d=18+rand()*18,h=floor*(3+Math.floor(rand()*13));
    const x=roadSide+side*(w*.5+17+rand()*14),z=a+CHUNK*.5+(rand()-.5)*6;
    g.add(mesh(buildingWalls(w,h,d,material.userData.facade,rand(),form),material,x,h*.5,-z));
    g.add(mesh(buildingRoof(w,d,form),concrete,x,h+.04,-z));
    if(h>26&&rand()>.48){
     const towerH=floor*(12+Math.floor(rand()*14)),towerW=17+rand()*15,towerD=16+rand()*12,towerX=x+side*(w*.5+towerW*.5+10),towerZ=z+(rand()-.5)*16;
     g.add(mesh(buildingWalls(towerW,towerH,towerD,material.userData.facade,rand(),(form+1)%FOOTPRINTS.length),material,towerX,towerH*.5,-towerZ));
     g.add(mesh(buildingRoof(towerW,towerD,(form+1)%FOOTPRINTS.length),concrete,towerX,towerH+.04,-towerZ));
    }
   }
   }
   if(chunkEnd>DISTRICT_START)this.addDistrictChunk(g,Math.max(a,DISTRICT_START),chunkEnd);
   batchChunk(g);this.scene.add(g);this.chunks.set(n,g);return;
  }
  if(this.route==='parking'){
   const a=n*CHUNK,b=a+CHUNK,g=new T.Group(),mid=(a+b)*.5;
   const terrain=mesh(new T.PlaneGeometry(190,CHUNK),turf,0,-.04,-mid);terrain.rotation.x=-Math.PI/2;g.add(terrain);
   if(a>=96||b<=-96){batchChunk(g);this.scene.add(g);this.chunks.set(n,g);return;}
   this.parkingSurface??=new T.MeshStandardMaterial({color:0x45484b,map:roadmat.map,normalMap:roadmat.normalMap,normalScale:new T.Vector2(.23,.23),roughness:.94});
   const pavement=new T.PlaneGeometry(26,CHUNK),uv=pavement.attributes.uv;
   for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*11.44,uv.getY(i)*CHUNK*.44+a*.44);
   const slab=mesh(pavement,this.parkingSurface,0,0,-mid);slab.rotation.x=-Math.PI/2;g.add(slab);
   for(const x of [-13,13]){g.add(mesh(box(.24,.14,CHUNK),concrete,x,.07,-mid));g.add(mesh(box(2.0,.07,CHUNK),concrete,x+Math.sign(x)*1.2,.01,-mid));}
   for(let z=Math.ceil((a-PERPENDICULAR_BAY_WIDTH/2)/PERPENDICULAR_BAY_WIDTH)*PERPENDICULAR_BAY_WIDTH+PERPENDICULAR_BAY_WIDTH/2;z<b;z+=PERPENDICULAR_BAY_WIDTH)g.add(mesh(box(PERPENDICULAR_BAY_DEPTH,.014,.055),stripe,8.1,.014,-z));
   for(let z=Math.ceil((a-PARALLEL_BAY_LENGTH/2)/PARALLEL_BAY_LENGTH)*PARALLEL_BAY_LENGTH+PARALLEL_BAY_LENGTH/2;z<b;z+=PARALLEL_BAY_LENGTH)g.add(mesh(box(PARALLEL_BAY_WIDTH,.014,.055),stripe,-8.1,.014,-z));
   for(const x of [-6.6,-9.6,11.0])g.add(mesh(box(.055,.014,CHUNK),stripe,x,.014,-mid));
   for(let z=a+10;z<b;z+=24){for(const side of [-1,1]){const x=side*12;g.add(mesh(box(.12,5.6,.12),railmat,x,2.8,-z));g.add(mesh(box(.50,.16,.22),lampMaterial,x,5.6,-z));}}
   // Landscape and low retail facades enclose the practice lot; no floating
   // scenic highway traffic or sky void beyond its asphalt perimeter.
   for(let z=a+6;z<b;z+=11){for(const side of [-1,1]){const x=side*17;g.add(mesh(new T.CylinderGeometry(.12,.23,2.8,7),railmat,x,1.4,-z));g.add(mesh(new T.IcosahedronGeometry(1.75,1),shrubDark,x,3.4,-z));}}
   for(const side of [-1,1]){const block=mesh(box(10,6,CHUNK-3),this.buildMats[side<0?0:2],side*27,3,-mid);g.add(block);g.add(mesh(box(11,.22,CHUNK-2),concrete,side*27,6.15,-mid));}
   batchChunk(g);this.scene.add(g);this.chunks.set(n,g);return;
  }
  if(this.route==='rural'){
   const rural=createRuralChunk(n,this.ruralPalette,{compact:this.compact});
   this.scene.add(rural);this.chunks.set(n,rural);return;
  }
  const a=n*CHUNK,b=a+CHUNK,g=new T.Group(), rand=rng(n+9177);
  const rampOffset=offset=>z=>offset+rampWidth(z);
  g.add(roadRibbon(a,b,-OUTER-.06,rampOffset(OUTER+.06),roadmat,0));
  g.add(roadRibbon(a,b,-OUTER-.05,-ROAD/2+.32,this.slushMat,.009),roadRibbon(a,b,rampOffset(ROAD/2-.32),rampOffset(OUTER+.06),this.slushMat,.009));
  g.add(roadRibbon(a,b,-ROAD/2-.08,-ROAD/2+.08,edge,.011),roadRibbon(a,b,rampOffset(ROAD/2-.08),rampOffset(ROAD/2+.08),stripe,.011));
  for(let l=1;l<LANES;l++)for(let z=a;z<b;z+=12){
   // Browser-only perception fixture: paint is absent in the actual scene.
   // Neither the camera evidence nor steering controller receives its location.
   const missing=import.meta.env.DEV&&(this.visionMarkingFixture==='gap'&&l===2&&z>=144&&z<156||this.visionMarkingFixture==='end'&&z>=168);
   if(!missing)g.add(roadRibbon(z,Math.min(z+5.4,b),-ROAD/2+l*LANE-.055,-ROAD/2+l*LANE+.055,stripe,.016));
  }
  g.add(roadRibbon(a,b,-OUTER-.48,-OUTER-.07,concrete,.05),roadRibbon(a,b,rampOffset(OUTER+.07),rampOffset(OUTER+.48),concrete,.05));
  // Atlanta Connector-inspired divided urban interstate: a separate
  // opposing carriageway, concrete median and a below-grade road corridor.
  g.add(roadRibbon(a,b,-145,145,turf,-.12));
  g.add(roadRibbon(a,b,OPP_R,-OUTER-.05,medianMat,.007));
  g.add(roadRibbon(a,b,OPP_L,OPP_R,roadmat,0));
  const oppFirst=OPP_L+1.2;
  g.add(roadRibbon(a,b,oppFirst-.075,oppFirst+.075,stripe,.012),roadRibbon(a,b,OPP_R-1.28,OPP_R-1.12,edge,.012));
  for(let l=1;l<4;l++)for(let z=a;z<b;z+=12)g.add(roadRibbon(z,Math.min(z+5.4,b),oppFirst+l*LANE-.055,oppFirst+l*LANE+.055,stripe,.016));
  g.add(roadRibbon(a,b,-OUTER-.27,-OUTER-.05,medianMat,.74),roadRibbon(a,b,-OUTER-.05,-OUTER-.048,medianMat,[.0,.74]),roadRibbon(a,b,-OUTER-.272,-OUTER-.27,medianMat,[.0,.74]));
  // Outside both carriageways, retaining walls and a planted shoulder
  // carry street-level development above the freeway rather than at road height.
  const rightWall=OUTER+8,leftWall=OPP_L-7;
  g.add(roadRibbon(a,b,rampOffset(OUTER+.27),rampOffset(OUTER+1.1),concrete,-.015),roadRibbon(a,b,rampOffset(OUTER+1.1),rampOffset(OUTER+4),gravel,-.022),roadRibbon(a,b,rampOffset(OUTER+4),rightWall,turf,[-.03,.12]));
  g.add(roadRibbon(a,b,rampOffset(OUTER+.82),rampOffset(OUTER+.99),drain,-.007),roadRibbon(a,b,OPP_L-1.1,OPP_L,concrete,-.015),roadRibbon(a,b,OPP_L-3.8,OPP_L-1.1,gravel,-.022),roadRibbon(a,b,leftWall,OPP_L-3.8,turf,[.12,-.03]));
  for(let side of [-1,1])for(let j=0;j<6;j++){let z=a+rand()*CHUNK,x=center(z)+(side===1?rightWall-.7-rand()*1.8:leftWall+.7+rand()*1.8),h=.26+rand()*.35;for(let k=0;k<2;k++){let q=mesh(new T.IcosahedronGeometry(h,0),k?shrubDark:shrubMat,x+(rand()-.5)*.35,h*.58,-z+(rand()-.5)*.36);q.scale.set(1.4,.75,1.2);g.add(q)}}

  addRetainingWall(g,a,b,leftWall,rightWall,GRADE,center,{coping:medianMat,panelSeam:concrete,drain});
  g.add(roadRibbon(a,b,rightWall+.04,120,turf,GRADE),roadRibbon(a,b,-140,leftWall-.04,turf,GRADE));

  // Rail/sidewalk ribbons maintain the same curvature as the road.
  for(let sign of [-1,1]){
   if(sign===1){let min=rampOffset(OUTER+.05),max=rampOffset(OUTER+.27);g.add(roadRibbon(a,b,min,max,railmat,.69));g.add(roadRibbon(a,b,min,max,railmat,.40));for(let z=a+5;z<b;z+=6){let x=center(z)+OUTER+.16+rampWidth(z);g.add(mesh(box(.13,.73,.15),railmat,x,.36,-z));}}
   for(let z=a+12;z<b;z+=48){if(sign===1&&z>=TUNNEL.start&&z<=TUNNEL.end)continue;let x=center(z)+(sign===1?OUTER+.85+rampWidth(z):OPP_L-.85);g.add(mesh(box(.105,8.5,.105),railmat,x,4.25,-z));g.add(mesh(box(3.1,.09,.09),railmat,x-sign*1.45,8.5,-z));g.add(mesh(lampGeometry,lampMaterial,x-sign*2.9,8.46,-z));let pool=mesh(new T.PlaneGeometry(24,38),this.poolMat,x-sign*7.2,.025,-z);pool.rotation.x=-Math.PI/2;g.add(pool);}
   // Atlanta footprint reference: median commercial-sized sampled outline
   // roughly 38×36m, ~75% bounding-box occupancy. Mix asymmetric footprints,
   // parking podiums, masonry, slab offices and taller setback towers.
   if((n+(sign===1?0:1))%3!==2&&!skylineLotReserved(a,b,sign)){
    const z=a+CHUNK*.5+(rand()-.5)*6,style=Math.floor(rand()*this.buildMats.length),material=this.buildMats[style],floor=FACADES[style].floor;
    const profile=Math.floor(rand()*FOOTPRINTS.length),w=24+rand()*30,depth=22+rand()*19;
    const floors=style===4?3+Math.floor(rand()*4):style===5?2+Math.floor(rand()*4):5+Math.floor(rand()*12);
    const h=floor*floors,x=center(z)+(sign===1?rightWall:leftWall)+sign*(18+w/2+rand()*28);
    const add=(m,X,Y,Z,W,H,D,form=profile)=>{if(Number.isInteger(m.userData.facade)){
      const offset=rand(),q=mesh(buildingWalls(W,H,D,m.userData.facade,offset,form),m,X,Y+GRADE,Z);g.add(q);g.add(mesh(buildingRoof(W,D,form),concrete,X,Y+H/2+.04+GRADE,Z));
     }else{const q=mesh(sharedBuildingGeo,m,X,Y+GRADE,Z);q.scale.set(W,H,D);g.add(q)}};
    const podium=floor*(style===4?1:rand()>.55?2:1);add(style===2?this.buildMats[4]:material,x,podium/2-.25,-z,w*1.06,podium,depth*1.07,profile);
    const offset=rand()>.6?sign*w*.06:0,upper=h-podium;
    add(material,x+offset,podium+upper*.5-.25,-z,w,upper,depth,profile);
    if(h>34&&rand()<.48){let top=floor*(1+Math.floor(rand()*2));add(material,x+offset,h+top*.5,-z,w*.58,top,depth*.64,2);}
    if(style!==4&&rand()>.25)add(concrete,x+offset,h+1,-z,w*.22,1.5,depth*.27);
    if(style===1&&h>16){const faceX=x-sign*w*.50;for(let level=2;level<Math.min(8,floors);level++){add(concrete,faceX,level*floor-.2,-z,1.4,.16,depth*.62,0);}}
    if(rand()>.40){const fs=(style+2)%4,farMat=this.buildMats[fs],towerFloor=FACADES[fs].floor,towerH=towerFloor*(17+Math.floor(rand()*24)),towerX=x+sign*(w+18+rand()*28),towerW=19+rand()*22,towerD=19+rand()*16;add(farMat,towerX,towerH*.5-.25,-z+11,towerW,towerH,towerD,1+Math.floor(rand()*4));}
   }
  }
  // Occasional overhead bridge and dark elevated columns.
  if(n%8===3&&!(a<TUNNEL.end&&b>TUNNEL.start)&&!(MERGE.overpass>=a&&MERGE.overpass<b)){let z=a+28,x=center(z),bridgeL=OPP_L-8,bridgeR=OUTER+9,span=bridgeR-bridgeL;g.add(mesh(box(span,1.35,9.5),concrete,x+(bridgeL+bridgeR)/2,6.9,-z));g.add(mesh(box(span,.8,.24),medianMat,x+(bridgeL+bridgeR)/2,7.95,-z-4));for(let side of [bridgeL, -OUTER-.6, bridgeR])g.add(mesh(box(1.25,6.6,1.25),concrete,x+side,3.3,-z));if(n%16===3)g.add(mesh(new T.PlaneGeometry(5.0,2.5),this.signMat,x+3,5.55,-z+4.9));}
  // Widened entry apron under a cross street, with a broken lane line and
  // a gradual taper. The physical outside rail follows the same width.
  for(let z=a+2;z<b-2;z+=8)if(rampWidth(z)>1.4)
    g.add(roadRibbon(z,z+3.4,ROAD/2-.045,ROAD/2+.045,stripe,.017));
  if(MERGE.overpass>=a&&MERGE.overpass<b)
   addConnectorOverpass(g,MERGE.overpass,OPP_L-8,OUTER+8,-OUTER-.65,center,this.signMat);
  const ts=Math.max(a,TUNNEL.start),te=Math.min(b,TUNNEL.end),tl=-OUTER-.25,tr=OUTER+1.46;
  if(te>ts)addTunnelInterior(g,ts,te,tl,tr,TUNNEL.ceiling,center);
  for(const z of [TUNNEL.start,TUNNEL.end])if(z>=a&&z<b)
   addTunnelPortal(g,z,z===TUNNEL.start,tl,tr,TUNNEL.ceiling,center);
  addSkylineLandmark(g,a,b,center,buildingWalls,buildingRoof,this.buildMats);
  batchChunk(g);this.scene.add(g);this.chunks.set(n,g);
 }
 // Render a parked route preview through the existing renderer. No player
 // simulation is stepped or replaced while the main-menu draft changes.
 frameHomePreview(s,{route,time,weather,stage}){
  if(this.dayNight!==time||this.weather!==weather)this.setEnvironment(time,weather);
  this.menuTraffic??=new Map();
  if(this.menuTrafficSeed!==s.seed){this.menuTraffic.clear();this.menuTrafficSeed=s.seed;}
  if(!this.menuTraffic.has(route)){
   const generate=route==='rural'?RURAL_ROUTE.initialTraffic:initialTraffic;
   this.menuTraffic.set(route,generate(seeded(s.seed),{roadCars:true,hideRetiredTraffic:true}));
  }
  const {camType,rearView,arrivalEnabled,cameraStarted}=this;
  const drivingFov=!REGULAR_DRIVER_VIEWS?this.camera.fov:(this.driverViewRig?.legacyFov()??this.camera.fov);
  this.camType=0;this.rearView=false;this.arrivalEnabled=false;
  const el=this.renderer.domElement;
  this.homeCarStage=stage;
  try{
   this.frame({...s,route,z:0,x:0,yaw:0,pitch:0,roll:0,steering:0,q:null,speed:0,time:0,state:'ready',
    reverse:false,braking:false,rideHeight:0,playerEmergency:false,wheelStates:[],
    pursuit:null,patrol:null,group:null,workZone:null,traffic:this.menuTraffic.get(route)},1/60);
   el.dataset.previewRoute=this.route||'connector';
  }finally{
   this.homeCarStage=null;this.camera.zoom=1;this.camera.fov=drivingFov;this.camera.clearViewOffset();
   this.camType=camType;this.rearView=rearView;this.arrivalEnabled=arrivalEnabled;this.cameraStarted=cameraStarted;
  }
 }
 // Fit the actual model (not its nominal dimensions) between the menu panels.
 frameHomeCar(stage){
  const el=this.renderer.domElement,w=el.clientWidth,h=el.clientHeight;
  if(stage.width<40||stage.height<40||stage.y<0||stage.y+stage.height>h+1){
   this.player.visible=false;delete el.dataset.previewCarBox;return;
  }
  const model=this.player.children[0];
  if(!model)return;
  // Cache the envelope in the car’s axes; a world-aligned box would grow
  // when the exact same model turns to match a different road.
  this.player.updateWorldMatrix(true,true);
  this.homeModelBounds??=new WeakMap();
  let box=this.homeModelBounds.get(model);
  if(!box){
   box=new T.Box3();
   const toCar=new T.Matrix4().copy(this.player.matrixWorld).invert();
   const meshToCar=new T.Matrix4(),meshBox=new T.Box3();
   model.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.geometry)return;
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
    meshToCar.multiplyMatrices(toCar,mesh.matrixWorld);
    box.union(meshBox.copy(mesh.geometry.boundingBox).applyMatrix4(meshToCar));
   });
   this.homeModelBounds.set(model,box);
  }
  if(box.isEmpty())return;
  const point=new T.Vector3();
  this.camera.updateMatrixWorld();
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
   point.set(x,y,z).applyMatrix4(this.player.matrixWorld).project(this.camera);
   const X=(point.x+1)*w/2,Y=(1-point.y)*h/2;
   left=Math.min(left,X);right=Math.max(right,X);top=Math.min(top,Y);bottom=Math.max(bottom,Y);
  }
  const zoom=Math.min(1.45,stage.width*.84/Math.max(1,right-left),stage.height*.79/Math.max(1,bottom-top));
  const targetX=stage.x+stage.width/2,targetY=stage.y+stage.height/2;
  const projectedX=w/2+((left+right)/2-w/2)*zoom,projectedY=h/2+((top+bottom)/2-h/2)*zoom;
  this.camera.zoom=zoom;
  this.camera.setViewOffset(w,h,projectedX-targetX,projectedY-targetY,w,h);
  el.dataset.previewCarBox=JSON.stringify([targetX-(right-left)*zoom/2,targetY-(bottom-top)*zoom/2,(right-left)*zoom,(bottom-top)*zoom]);
 }
 frame(s,dt,{sensorOnly=false,sensorTime=null,sensorEgoSpeed=null}={}){
  this.setRoute(s.route);
  const modeAwareRear=REGULAR_DRIVER_VIEWS&&this.rearView&&this.regularRearAllowed?.()&&this.player.userData.heroReady&&!this.homeCarStage&&!s.patrolIntro&&!(s.pursuit&&(s.pursuit.phase==='intro'||s.pursuit.chaseTime<1.35));
  const driverView=!REGULAR_DRIVER_VIEWS?null:this.driverViewRig?.select(this.camType,{rear:this.rearView,modeAwareRear,menu:!!this.homeCarStage,scripted:!!(s.patrolIntro||(!this.reducedMotion.matches&&s.pursuit&&(s.pursuit.phase==='intro'||s.pursuit.chaseTime<1.35)))});
  const legacyCamera=!REGULAR_DRIVER_VIEWS?null:(driverView?.legacy??this.camType);
  if(REGULAR_DRIVER_VIEWS&&driverView){
   if(driverView.resetFrustum)this.cameraStarted=false; // never cull a new view with the old frustum
   this.camType=driverView.mode;
  }
  if(s.workZone&&s.z>=s.workZone.warn-190&&!this.workZoneView)this.workZoneView=new WorkZoneView(this.scene);
  const cones=this.workZoneView?.update(s.workZone,s.z,s.time)||0;
  this.renderer.domElement.dataset.workZone=cones?String(cones):'0';
  if(cones)this.renderer.domElement.dataset.workZoneFallen=String(s.workZone.fallen.length);
  else delete this.renderer.domElement.dataset.workZoneFallen;

  const rural=this.route==='rural';
  this.needsRender=false;let idx=Math.floor(s.z/CHUNK);for(let n=idx-((this.rearView||this.sensorLab?.active)?4:2);n<=idx+8;n++)if(!this.chunks.has(n))this.chunk(n);
  for(let [n,g] of this.chunks)if(n<idx-((this.rearView||this.sensorLab?.active)?5:3)||n>idx+9){this.scene.remove(g);g.traverse(o=>{if(o.isMesh&&!([sharedBuildingGeo,lampGeometry].includes(o.geometry)))o.geometry.dispose()});this.chunks.delete(n);}
  const parking=this.route==='parking',navigation=this.route==='navigation';const routeCenter=parking||navigation?()=>0:rural?RURAL_ROUTE.center:center,routeHeading=parking||navigation?()=>0:rural?RURAL_ROUTE.heading:heading;

  const roadside=this.roadsideIncidents&&!rural&&s.mode==='endless'&&(s.state==='running'||s.state==='crashed')?s.traffic.filter(c=>c.incidentStatic&&Math.abs(c.z-s.z)<=this.visibleDistance+60):[];
  if(roadside.length===2){
   const wreckActor=roadside.find(c=>c.incidentRole==='wreck'),wreckTier=incidentWreckTier(this.instancedFleet,this.compact),wreckBatches=this.instancedFleet.get(wreckTier);
   if(!this.fireIncident){this.fireIncident=createFireIncident({wreckActor,wreckTier,wreckBatches});this.scene.add(this.fireIncident.group);}
   else if(wreckTier)this.fireIncident.tryFleetWreck(wreckBatches,wreckActor,wreckTier);
  }
  this.fireIncident?.update(roadside,s.time||0,routeCenter,routeHeading,this.reducedMotion.matches);
  if(this.fireIncident){this.renderer.domElement.dataset.roadsideFire=String(this.fireIncident.group.visible);this.renderer.domElement.dataset.roadsideWreckModel=this.fireIncident.wreckModel;}
  let px=routeCenter(s.z)+s.x,pz=-s.z;
  if(!this.airSupport&&s.pursuit?.heat>=4){this.airSupport=createAirSupport();this.scene.add(this.airSupport.group);}
  const covered=rural||tunnelBlend(s.z)>.10||tunnelBlend(s.z+61)>.10||this.rearView;
  const airSupport=this.airSupport?.update(s.pursuit,s.time??0,s.z,routeCenter,routeHeading,covered)||false;
  const ds=this.renderer.domElement.dataset;if(ds.airSupport!==String(airSupport))ds.airSupport=String(airSupport);

  const interior=rural||parking||navigation?0:tunnelBlend(s.z),light=this.outsideLighting,base=Math.floor((s.z-12)/CHUNK)*CHUNK+12;
  const values=light?tunnelAmbient(light,interior):null;
  if(values){this.hemisphere.intensity=values.hemisphere;this.sun.intensity=values.sun;this.fill.intensity=values.fill;}
  for(let i=0;i<this.streetLights.length;i++){
   const z=base+(i-1)*CHUNK,underCover=z>=TUNNEL.start&&z<=TUNNEL.end;
   if(navigation){const sites=navigationLampSites(z).sort((a,b)=>Math.abs(a.lightX-px)-Math.abs(b.lightX-px)),site=sites[0];
    if(site)this.streetLights[i].position.set(site.lightX,8.2,-site.z);
    if(values)this.streetLights[i].intensity=site?values.street:0;
   }else{
    this.streetLights[i].position.set(routeCenter(z)+OUTER-3.0+rampWidth(z),8.2,-z);
    if(values)this.streetLights[i].intensity=rural||underCover?0:values.street;
   }
  }
  this.renderer.domElement.dataset.tunnelLight='fixed';
  const daylightTunnel=!rural&&!parking&&!navigation&&this.dayNight==='day'&&this.weather==='dry';
  const tunnelBeam=daylightTunnel?tunnelHeadlights(s.z):0;
  if(daylightTunnel){
   this.headlightMat.opacity=tunnelBeam*.56;
   this.headlightSpot.intensity=tunnelBeam*145;
   for(const lens of this.heroHeadlamps)lens.emissiveIntensity=.16+tunnelBeam*1.49;
   const lensBoost=tunnelHeadlights(s.z+17);
   for(const lens of this.npcHeadlamps){
    if(lens.userData.frontLampAmount)lens.userData.frontLampAmount.value=.34+lensBoost*1.71;
    else lens.emissiveIntensity=.42+lensBoost*1.78;
   }
   this.trafficBeams.visible=s.z>TUNNEL.start-125&&s.z<TUNNEL.end+125;
   this.trafficBeams.material.opacity=.30;
  }
  if(this.rainMesh)this.rainMesh.material.opacity=(this.dayNight==='day'?.72:.55)*(1-interior);
  if(this.snowMesh)this.snowMesh.material.opacity=.82*(1-interior);
  this.renderer.domElement.dataset.roadSection=navigation?'navigation':connectorSection(s.z);
  this.sky.material.uniforms.uTime.value=s.time||0;
  this.player.position.set(px,.025+(s.rideHeight||0),pz);if(s.q){this.player.quaternion.set(s.q.x,s.q.y,s.q.z,s.q.w);
   if(Number.isFinite(s.bodyY)&&Number.isFinite(s.baseHeight)){const origin=new T.Vector3(0,s.baseHeight,0).applyQuaternion(this.player.quaternion);this.player.position.set(px-origin.x,s.bodyY-origin.y+.025,pz-origin.z);}
  }else this.player.rotation.set(s.pitch||0,-routeHeading(s.z)-s.yaw,s.roll||0,'YXZ');
  const flash=Math.floor((s.time||0)*5)%4;for(const lamp of this.heroEmergency||[]){lamp.attr.setX(0,s.playerEmergency&&(lamp.color==='red'?flash<2:flash>=2)?1:0);lamp.attr.needsUpdate=true;} this.renderer.domElement.dataset.playerLightbar=String(!!s.playerEmergency);this.renderer.domElement.dataset.playerLenses=String((this.heroEmergency||[]).filter(lamp=>lamp.attr.getX(0)>0).length);
  const useI3Render=s.carId==='i3';
  if(this.heroWheels?.length){this.spin=(this.spin+s.speed*dt/.33)%(2*Math.PI);for(let w of this.heroWheels){let index=w.front?(w.name.startsWith('L')?0:1):(w.name.startsWith('L')?2:3),ws=s.wheelStates?.[index];w.wheel.rotation.x=this.homeCarStage?0:ws?ws.rotation:this.spin;w.wheel.rotation.y=ws?ws.steering:w.front?-(s.steering||0):0;const travel=ws?.suspension!==undefined&&(!useI3Render||ws.contact)?.31746-ws.suspension:0;w.wheel.position.y=w.baseY+travel;if(w.brake){w.brake.position.y=w.brakeY+travel;w.brake.rotation.y=w.wheel.rotation.y;}}}
  if(this.heroLampAttributes&&this.heroWasBraking!==!!s.braking){this.heroWasBraking=!!s.braking;for(const a of this.heroLampAttributes){a.setX(0,this.heroWasBraking?1:0);a.needsUpdate=true;}}
  if(this.visionFleet&&this.heroSignalAttributes){const signal=this.visionTurnSignal||0,phase=Math.floor((s.time||0)*2.2)%2===0?signal:0;if(phase!==this.heroSignalPhase){this.heroSignalPhase=phase;for(const a of this.heroSignalAttributes){a.setX(0,phase);a.needsUpdate=true;}this.renderer.domElement.dataset.heroSignal=String(phase);}}

  for(let {material:m,kind} of this.heroBrakes)m.emissiveIntensity=kind==="brakeOnly"?(s.braking?3.4:0):(s.braking?2.2:this.dayNight==="night"?.48:.045);this.exhaust?.update(s,dt);this.carShadow.position.set(px,.018,pz);this.carShadow.rotation.z=this.player.rotation.y;
  const beamYaw=this.player.rotation.y;for(const{side,q}of this.headlightBeams){const offX=side*.55,offZ=-22.9;q.position.set(px+offX*Math.cos(beamYaw)+offZ*Math.sin(beamYaw),.019,pz-offX*Math.sin(beamYaw)+offZ*Math.cos(beamYaw));q.rotation.set(-Math.PI/2,beamYaw,0,'YXZ');q.visible=this.headlightsOn||tunnelBeam>.01;}this.headlightSpot.position.set(px-2.1*Math.sin(beamYaw),.73,pz-2.1*Math.cos(beamYaw));this.headlightSpot.target.position.set(px-37*Math.sin(beamYaw),.12,pz-37*Math.cos(beamYaw));
  const seen=new Set(),counts=new Map(),substitutes=new Set();
  const worldMat=new T.Matrix4(),instanceMat=new T.Matrix4(),wheelTransform=new T.Matrix4(),temp=new T.Matrix4(),wheelRot=new T.Matrix4(),position=new T.Vector3(),rotation=new T.Quaternion(),axis=new T.Vector3(0,1,0),scale=new T.Vector3(1,1,1);
  for(const batches of this.instancedFleet.values())for(const part of batches)part.mesh.count=0;
  if(this.cameraStarted){this.camera.updateMatrixWorld(true);this.frustumMatrix.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse);this.visibleFrustum.setFromProjectionMatrix(this.frustumMatrix);}
  const emergencyActors=s.traffic.filter(v=>!v.parkedTrap&&v.sirenActive!==false&&(v.emergencyVehicle||v.ambientRole==='ambient-police'||(v.police&&s.pursuit?.phase==='chase'))).sort((a,b)=>Math.hypot(a.x-s.x,a.z-s.z)-Math.hypot(b.x-s.x,b.z-s.z));
  for(let i=0;i<this.emergencyGlow.length;i++){const l=this.emergencyGlow[i],v=emergencyActors[i];if(v&&Math.abs(v.z-s.z)<115){const a=Number.isFinite(v.physicalYaw)?v.physicalYaw:-routeHeading(v.z),phase=Math.floor((s.time||0)*6+(v.id%5)*.75)%4,left=phase<2,dx=(left?-1:1)*.36,type=this.patrolViews.get(v.id)||v.type;l.position.set(routeCenter(v.z)+v.x+dx*Math.cos(a),v.type==='ambulance'?2.38:type==='police-suv'?1.92:type==='police-sedan'?1.49:1.620,-v.z-dx*Math.sin(a));l.color.setHex(type==='police-suv'||type==='police-sedan'?(left?0xff1010:0x166bff):v.type==='police'?0x166bff:left?0xff1010:0xfaf4ee);l.intensity=(phase===0||phase===2)?(this.dayNight==='night'?70:12):(this.dayNight==='night'?24:4)}else l.intensity=0}
  const oncoming=[];const interval=34,shift=(s.time||0)*20,origin=Math.floor((s.z+shift)/interval);
  const colors=[0xc8c8c3,0x65696e,0x22242a,0x8e2128,0x304f6e],models=['sedan','suv','prius','impala','lincoln','armada','van'];
  if(rural)oncoming.push(...RURAL_ROUTE.scenicTraffic(s.z,s.time||0,(this.rearView||this.sensorLab?.active)?145:12,this.visibleDistance));
  else if(!parking)for(let j=origin-(this.rearView?5:2);j<=origin+7;j++){for(let lane=0;lane<(this.compact?1:2);lane++){const q=rng((j*97+lane*1367+81927)>>>0),z=j*interval-shift+q()*11+lane*15;if(z<s.z-((this.rearView||this.sensorLab?.active)?145:12)||z>s.z+this.visibleDistance||navigation&&z>=DISTRICT_START)continue;let type=models[Math.floor(q()*models.length)];oncoming.push({id:-100000-j*2-lane,type,x:OPP_L+2.8+(lane*2)*LANE,z,speed:20,physicalYaw:Math.PI-routeHeading(z),length:type==='armada'?4.6:type==='van'?4.9:4.5,width:1.95,color:colors[Math.floor(q()*colors.length)],wheelDistance:shift,braking:false,turnSignal:0,scenic:true});}}
  let shadowCount=0,wetCount=0,sprayCount=0,policeCount=0,policeLensCount=0,beamCount=0;const wetColor=new T.Color();
  const addWetLampPair=(x,z,angle,width,length,kind,braking)=>{
   if(wetCount>WET_LAMP_CAP-2)return;
   const info=wetLampFootprint(kind,braking),forward=kind==='head'||kind==='beam',shift=(length*.45+info.length*.44)*(forward?-1:1);
   const sin=Math.sin(angle),cos=Math.cos(angle);
   rotation.setFromAxisAngle(axis,angle+(forward?Math.PI:0));
   wetColor.setHex(info.color);
   // The navigation course uses an urban aggregate surface; the projected
   // headlamp reflection is an added visual glint on top of the actual
   // beam illumination and wet material, not a second light source.
   if(navigation&&kind==='beam')wetColor.multiplyScalar(.45);
   for(const side of [-1,1]){
    const lateral=side*width*.32;
    position.set(x+lateral*cos+shift*sin,.023,z-lateral*sin+shift*cos);
    scale.set(info.width,1,info.length);worldMat.compose(position,rotation,scale);
    this.wetLights.setMatrixAt(wetCount,worldMat);this.wetLights.setColorAt(wetCount++,wetColor);
   }
   scale.set(1,1,1);
  };
  if(this.weather==='rain'){
   if(this.headlightsOn&&!this.rearView)addWetLampPair(px,pz,beamYaw,this.heroSpec.width,this.heroSpec.length,'beam',false);
   if(!(!REGULAR_DRIVER_VIEWS?this.camType:legacyCamera)||this.rearView)addWetLampPair(px,pz,beamYaw,this.heroSpec.width,this.heroSpec.length,'hero-tail',!!s.braking);
  }
  if(this.patrolSeed!==s.seed||s.time<this.patrolTime||this.patrolMode!==s.mode)this.patrolViews.clear();
  this.patrolSeed=s.seed;this.patrolTime=s.time;this.patrolMode=s.mode;
  const patrolSeen=new Set(s.traffic.filter(v=>v.type==='police').map(v=>v.id));
  for(const v of [...s.traffic,...oncoming]){
   if(v.incidentStatic)continue;
   if(v.z<s.z-((this.rearView||this.sensorLab?.active)?145:26)||v.z>s.z+this.visibleDistance)continue;
   if(!this.rearView&&!this.sensorLab?.active&&!this.qaTarget&&this.cameraStarted&&v.z-s.z>10&&v.z-s.z<210){this.frustumSphere.center.set(routeCenter(v.z)+v.x,1,-v.z);this.frustumSphere.radius=v.length*.65+3;if(!this.visibleFrustum.intersectsSphere(this.frustumSphere))continue;}
   let angle=Number.isFinite(v.physicalYaw)?v.physicalYaw:-routeHeading(v.z)-Math.atan2(v.latVel||0,Math.max(v.speed,1));
   if(shadowCount<80){position.set(routeCenter(v.z)+v.x,.028,-v.z);rotation.setFromAxisAngle(axis,angle);scale.set(v.width*1.42,1,v.length*1.20);worldMat.compose(position,rotation,scale);this.trafficShadows.setMatrixAt(shadowCount++,worldMat);scale.set(1,1,1);}

   if(this.weather==='rain'&&Math.abs(v.z-s.z)<WET_LAMP_RANGE){
    const x=routeCenter(v.z)+v.x,z=-v.z;
    const toEyeX=(this.cameraStarted?this.camera.position.x:px)-x,toEyeZ=(this.cameraStarted?this.camera.position.z:pz+7)-z;
    const facesEye=Math.sin(angle)*toEyeX+Math.cos(angle)*toEyeZ<0;
    if(facesEye&&this.headlightsOn)addWetLampPair(x,z,angle,v.width,v.length,'head',false);
    else if(!facesEye)addWetLampPair(x,z,angle,v.width,v.length,'tail',!!v.braking);
   }
   if(this.weather==='rain'&&!v.scenic&&sprayCount<78&&v.speed>9&&v.z-s.z<75){for(let side of [-1,1]){
    const dx=side*v.width*.30,dz=v.length*.43+.37;position.set(routeCenter(v.z)+v.x+dx*Math.cos(angle)+dz*Math.sin(angle),.24,-v.z-dx*Math.sin(angle)+dz*Math.cos(angle));rotation.copy(this.camera.quaternion);scale.set(.55+v.speed*.016,.32+v.speed*.007,1);worldMat.compose(position,rotation,scale);this.sprayMesh.setMatrixAt(sprayCount++,worldMat);scale.set(1,1,1)
   }}
   if((this.headlightsOn||daylightTunnel&&tunnelHeadlights(v.z)>.08)&&beamCount<158&&v.z-s.z<100){for(let side of [-1,1]){const dx=side*v.width*.28,dz=-v.length*.45-15.0;position.set(routeCenter(v.z)+v.x+dx*Math.cos(angle)+dz*Math.sin(angle),.020,-v.z-dx*Math.sin(angle)+dz*Math.cos(angle));rotation.setFromAxisAngle(axis,angle);scale.set(5.7,1,30);worldMat.compose(position,rotation,scale);this.trafficBeams.setMatrixAt(beamCount++,worldMat);scale.set(1,1,1)}}
   if(v.police&&v.type!=='police'&&policeCount<8){
    const addBar=(batch,index,dx,y,color)=>{position.set(routeCenter(v.z)+v.x+dx*Math.cos(angle),y,-v.z-dx*Math.sin(angle));rotation.setFromAxisAngle(axis,angle);scale.set(1,1,1);worldMat.compose(position,rotation,scale);batch.setMatrixAt(index,worldMat);if(color!==null){wetColor.setHex(color);batch.setColorAt(index,wetColor)}};
    addBar(this.policeBase,policeCount++,0,1.42,null);
    const phase=Math.floor((s.time||0)*5)%4,on=(s.pursuit?.phase==='chase'&&!v.parkedTrap)||v.ambientRole==='ambient-police';
    addBar(this.policeLens,policeLensCount++,-.32,1.50,on&&phase<2?0xff352f:0x382025);
    addBar(this.policeLens,policeLensCount++,.32,1.50,on&&phase>=2?0x398fff:0x202f43);
   }
   const mobileKey=v.type+'-mobile',farKey=v.type+'-low';const bestFallback=this.instancedFleet.has(mobileKey)?mobileKey:this.instancedFleet.has(farKey)?farKey:v.type;const rareLite=this.compact&&this.rareFleetTypes.has(v.type)&&this.instancedFleet.has(mobileKey);let key=rareLite?mobileKey:(v.scenic||v.z-s.z>this.lodDistance)?(this.compact?bestFallback:this.instancedFleet.has(farKey)?farKey:bestFallback):this.instancedFleet.has(v.type)?v.type:bestFallback;
   if(v.type==='police'){
    if(!this.patrolViews.has(v.id)){const variant=patrolVisual(v,s.seed);this.patrolViews.set(v.id,variant!=='police'&&this.instancedFleet.has(variant)?variant:key);}
    key=this.patrolViews.get(v.id);
   }
   const batches=this.instancedFleet.get(key);
   // Never turn a real collider invisible on a failed request, and never replace
   // a stand-in in view when its late model finishes. Use the real model for the
   // next vehicle instead. Temporary silhouettes are scaled to collision width.
   if(!batches||this.cars.has(v.id)){
    let standIn=this.cars.get(v.id);
    if(!standIn){
     const tall=v.height>1.5||['van','truck','hgv','ambulance','suv','armada'].includes(v.type);
     const commercial=['truck','hgv'].includes(v.type)?'cargo':['van','ambulance'].includes(v.type)?'van':'';
     const key=(commercial|| (tall?'tall':'car'))+':'+v.color;
     let entry=this.fallbackTemplates.get(key);
     if(!entry){
      const template=car(v.color,tall,commercial);
      entry={template,size:new T.Box3().setFromObject(template).getSize(new T.Vector3())};
      this.fallbackTemplates.set(key,entry);
     }
     standIn=entry.template.clone();
     const dimensions=entry.size;
     standIn.scale.set(v.width/dimensions.x,(this.fallbackHeights.get(v.type)||dimensions.y)/dimensions.y,v.length/dimensions.z);
     this.scene.add(standIn);this.cars.set(v.id,standIn);
    }
    standIn.position.set(routeCenter(v.z)+v.x,.026,-v.z);standIn.rotation.y=angle;
    for(const pivot of standIn.children)if(pivot.name==='FallbackWheel'){
     pivot.rotation.y=pivot.position.z<0?clamp(v.physicalSteering||0,-.3,.3):0;
     pivot.children[0].rotation.x=(v.wheelDistance||0)/(wheelRadius*standIn.scale.y);
    }
    seen.add(v.id);substitutes.add(v.type);
    continue;
   }
   if(batches){let n=counts.get(key)||0;if(n>=80)continue;position.set(routeCenter(v.z)+v.x,.025,-v.z);rotation.setFromAxisAngle(axis,angle);worldMat.compose(position,rotation,scale);
    for(const part of batches){if(part.pivot){let pivot=part.pivot;wheelTransform.makeTranslation(pivot.x,pivot.y,pivot.z);wheelRot.makeRotationY(part.front?clamp(Number.isFinite(v.physicalSteering)?v.physicalSteering:-.6*Math.atan2(v.latVel||0,Math.max(1,v.speed)),-.30,.30):0);wheelTransform.multiply(wheelRot);if(part.spin){wheelRot.makeRotationX((v.wheelDistance||0)/part.radius);wheelTransform.multiply(wheelRot);}temp.makeTranslation(-pivot.x,-pivot.y,-pivot.z);wheelTransform.multiply(temp);instanceMat.multiplyMatrices(worldMat,wheelTransform);}else instanceMat.multiplyMatrices(worldMat,part.local);part.mesh.setMatrixAt(n,instanceMat);if(part.paint){let color=this.instanceColors.get(v.color);if(!color){color=new T.Color(v.color);this.instanceColors.set(v.color,color)}part.mesh.setColorAt(n,color);}if(part.brake)part.brake.setX(n,v.braking?1:0);if(part.emergency){const active=(v.emergencyVehicle||v.ambientRole==='ambient-police'||(v.police&&s.pursuit?.phase==='chase'&&!v.parkedTrap));const phase=Math.floor((s.time||0)*6+(v.id%5)*.75)%4;part.emergency.attr.setX(n,active&&(part.emergency.color==='red'?phase<2:phase>=2)?1:0)}if(part.signal)part.signal.setX(n,Math.floor((s.time||0)*2.2+v.id*.13)%2?(v.turnSignal||0):0);part.mesh.count=n+1}counts.set(key,n+1);

   }
  }
  for(const id of this.patrolViews.keys())if(!patrolSeen.has(id))this.patrolViews.delete(id);
  const renderedTypes=[...new Set([...substitutes,...[...counts.keys()].map(k=>k.replace(/-(low|mobile)$/,''))])].sort().join(',');
  if(this.renderer.domElement.dataset.visibleTraffic!==renderedTypes)this.renderer.domElement.dataset.visibleTraffic=renderedTypes;
  this.trafficBeams.count=beamCount;this.trafficBeams.instanceMatrix.needsUpdate=true;this.sprayMesh.count=sprayCount;this.sprayMesh.instanceMatrix.needsUpdate=true;this.policeBase.count=policeCount;this.policeLens.count=policeLensCount;this.policeBase.instanceMatrix.needsUpdate=true;this.policeLens.instanceMatrix.needsUpdate=true;if(this.policeLens.instanceColor)this.policeLens.instanceColor.needsUpdate=true;this.wetLights.count=wetCount;this.wetLights.instanceMatrix.needsUpdate=true;if(this.wetLights.instanceColor)this.wetLights.instanceColor.needsUpdate=true;this.trafficShadows.count=shadowCount;this.trafficShadows.instanceMatrix.needsUpdate=true;
  for(const batches of this.instancedFleet.values())for(const part of batches){part.mesh.visible=part.mesh.count>0;if(!part.mesh.visible)continue;part.mesh.instanceMatrix.needsUpdate=true;if(part.mesh.instanceColor)part.mesh.instanceColor.needsUpdate=true;if(part.brake)part.brake.needsUpdate=true;if(part.signal)part.signal.needsUpdate=true;if(part.emergency)part.emergency.attr.needsUpdate=true;}
  for(let [id,m] of this.cars)if(!seen.has(id)){this.scene.remove(m);this.cars.delete(id)}
  const smooth=1-Math.exp(-dt*6),carHeading=routeHeading(s.z)+s.yaw;
  const wrap=(x)=>Math.atan2(Math.sin(x),Math.cos(x));const travel=!s.reverse&&Number.isFinite(s.motionHeading)&&s.speed>7?s.motionHeading:carHeading;
  // Chase rig follows the smooth blend of body and travel direction, maintains its
  // offset relative to the car, and never inherits suspension roll or sudden yaw.
  let desiredHeading=(!REGULAR_DRIVER_VIEWS?this.camType:legacyCamera)?carHeading:carHeading+wrap(travel-carHeading)*.55;
  // Menu previews are independently composed with the parked car's heading;
  // do not let another route's chase filter or lens change the framing.
  const menuPreview=!!this.homeCarStage;
  if(!menuPreview){
   if(!this.cameraStarted||this.lastCam!==(!REGULAR_DRIVER_VIEWS?this.camType:legacyCamera)){this.cameraHeading=desiredHeading;this.cameraStarted=true;this.lastCam=(!REGULAR_DRIVER_VIEWS?this.camType:legacyCamera);}
   else this.cameraHeading+=wrap(desiredHeading-this.cameraHeading)*(1-Math.exp(-dt*((!REGULAR_DRIVER_VIEWS?this.camType:legacyCamera)?12:5.8)));
  }
  const h=menuPreview?carHeading:this.cameraHeading,dist=(!REGULAR_DRIVER_VIEWS?this.camType:legacyCamera)===1?-Math.max(1.70,this.heroSpec.fleetType?this.heroSpec.length*.38:1.70):(!REGULAR_DRIVER_VIEWS?this.camType:legacyCamera)===2?-.20:Math.max(6.7,this.heroSpec.fleetType?this.heroSpec.length*1.13:6.7)+s.speed*.013, height=(!REGULAR_DRIVER_VIEWS?this.camType:legacyCamera)===1?Math.max(1.43,this.heroSpec.fleetType?this.heroSpec.height*.94:1.43):(!REGULAR_DRIVER_VIEWS?this.camType:legacyCamera)===2?1.18:Math.max(2.82,this.heroSpec.fleetType?this.heroSpec.height+1.12:2.82)+s.speed*.004;
  const visionChase=this.visionFleet&&(!REGULAR_DRIVER_VIEWS?this.camType:legacyCamera)===0&&!this.rearView;
  const navRoute=visionChase&&this.route==='navigation';
  const navPortrait=navRoute&&this.deviceTouch&&this.camera.aspect<.8;
  const visionPortrait=visionChase&&!navRoute&&this.camera.aspect<.86&&!parking;
  const compactVisionPortrait=visionPortrait&&this.renderer.domElement.clientHeight<700;
  const chaseDist=parking&&visionChase?(this.deviceTouch?8.6:7.4):visionChase?dist+(navPortrait?5.8:this.deviceTouch?2.9:1.6)+(compactVisionPortrait?12:visionPortrait?1.7:0):dist;
  const chaseHeight=parking&&visionChase?(this.deviceTouch?11.0:8.0):visionChase?height+(navPortrait?1.3:this.deviceTouch?.8:.5):height;
  this.camera.position.set(px-Math.sin(h)*chaseDist,chaseHeight+(s.rideHeight||0)*.25,pz+Math.cos(h)*chaseDist);
  if((!REGULAR_DRIVER_VIEWS?this.camType:legacyCamera)===2&&this.cockpit){const eye=new T.Vector3(-.34,1.10,.32).applyQuaternion(this.player.quaternion).add(this.player.position);this.camera.position.copy(eye);}

  // Aim at a short look-ahead on the filtered travel direction; horizon stays level.
  const look=parking&&visionChase?1.2:(!REGULAR_DRIVER_VIEWS?this.camType:legacyCamera)?20:navPortrait?7.2:10;
  this.cameraAim.set(px+Math.sin(h)*look,(!REGULAR_DRIVER_VIEWS?this.camType:legacyCamera)===1?1.07:(!REGULAR_DRIVER_VIEWS?this.camType:legacyCamera)===2?1.12:visionChase?(compactVisionPortrait?2.55:visionPortrait?-1.45:.85):1.36,pz-Math.cos(h)*look);
  // The desktop arrival orbit projects the car beyond a narrow portrait frame.
  // Keep the established centered chase composition in portrait FSD only; sensor cameras are separate.
  const arrive=arrivalBlend(s,{enabled:!parking&&this.arrivalEnabled!==false&&!(visionChase&&!navRoute&&this.camera.aspect<.86),hood:(!REGULAR_DRIVER_VIEWS?this.camType:legacyCamera)!==0,rear:this.rearView,reduceMotion:this.reducedMotion.matches});
  if(arrive){
   const side=3.85,back=5.25;
   this.arrivalPosition??=new T.Vector3();this.arrivalAim??=new T.Vector3();
   this.arrivalPosition.set(px+Math.cos(h)*side-Math.sin(h)*back,1.22,pz+Math.sin(h)*side+Math.cos(h)*back);
   this.arrivalAim.set(px+Math.sin(h)*1.7,.79,pz-Math.cos(h)*1.7);
   this.camera.position.lerp(this.arrivalPosition,arrive);this.cameraAim.lerp(this.arrivalAim,arrive);
  }
  this.renderer.domElement.dataset.cameraShot=arrive>0?'arrival':this.rearView?'rear':(!REGULAR_DRIVER_VIEWS?this.camType:legacyCamera)?'hood':'chase';
  if(!this.rearView&&!this.reducedMotion.matches&&s.pursuit&&(s.pursuit.phase==='intro'||s.pursuit.chaseTime<1.35)){
    const blend=s.pursuit.phase==='intro'?1:1-clamp(s.pursuit.chaseTime/1.35,0,1)**2*(3-2*clamp(s.pursuit.chaseTime/1.35,0,1));
    const at=s.pursuit.trapZ+8,roadside=new T.Vector3(routeCenter(at)+(s.route==='rural'?RURAL_ROUTE.pavedWidth*.5:OUTER)+2.2,2.6,-at),trapX=routeCenter(s.pursuit.trapZ)+(s.route==='rural'?s.pursuit.trapOffset:ROAD/2+1.0);
    this.camera.position.lerp(roadside,blend);this.cameraAim.lerp(new T.Vector3(px*.66+trapX*.34,.85,pz*.66-s.pursuit.trapZ*.34),blend);
  }
  if(s.patrolIntro&&!this.rearView){
   const {blend,roadX,roadZ,targetX,targetZ}=s.patrolIntro;
   this.arrivalPosition??=new T.Vector3();this.arrivalAim??=new T.Vector3();
   this.arrivalPosition.set(routeCenter(roadZ)+roadX,1.5,-roadZ);
   const focusZ=s.z+Math.max(2,Math.min(10,(targetZ-s.z)*.48+3));
   this.arrivalAim.set((routeCenter(s.z)+s.x)*.67+(routeCenter(focusZ)+targetX)*.33,1.06,-focusZ);
   this.camera.position.lerp(this.arrivalPosition,blend);this.cameraAim.lerp(this.arrivalAim,blend);
   this.renderer.domElement.dataset.cameraShot='patrol-intro';
  }
  if(this.rearView){this.camera.position.set(px+Math.sin(h)*2.3,2.20,pz-Math.cos(h)*2.3);this.cameraAim.set(px-Math.sin(h)*30,1.1,pz+Math.cos(h)*30)}this.camera.up.set(0,1,0);this.camera.lookAt(this.cameraAim);this.updateRain(px,pz,s.speed,dt);this.updateSnow(px,pz,s.speed,dt);
  if(REGULAR_DRIVER_VIEWS)this.driverViewRig?.restoreOptics();
  let fov=parking&&visionChase?58:(!REGULAR_DRIVER_VIEWS?this.camType:legacyCamera)?67+s.speed*.16:(visionChase&&this.deviceTouch?65:59)+s.speed*.22;this.camera.fov=menuPreview?59:this.camera.fov+(fov-this.camera.fov)*smooth;this.camera.updateProjectionMatrix();this.player.visible=(!REGULAR_DRIVER_VIEWS?this.camType:legacyCamera)!==2||!!this.cockpit;if(this.cockpit)this.cockpit.visible=(!REGULAR_DRIVER_VIEWS?this.camType:legacyCamera)===2;for(const m of this.heroGlass||[])m.visible=(!REGULAR_DRIVER_VIEWS?this.camType:legacyCamera)!==2;
  if(REGULAR_DRIVER_VIEWS&&this.regularHeavyCameraClearance&&!menuPreview&&!arrive&&!s.patrolIntro&&!(s.pursuit&&(s.pursuit.phase==='intro'||s.pursuit.chaseTime<1.35))&&this.player.userData.heroReady&&(!modeAwareRear||this.camType===0)){
   const clearEye=this.regularHeavyCameraClearance({carId:this.heroSpec.id,legacy:legacyCamera,rear:!!this.rearView,eye:this.camera.position,aim:this.cameraAim,body:this.player,heading:h,near:this.camera.near,fov:this.camera.fov});
   if(clearEye){this.camera.position.copy(clearEye);this.camera.lookAt(this.cameraAim);}
  }
  if(REGULAR_DRIVER_VIEWS&&modeAwareRear&&this.camType===1){
   const pose=this.regularRearCleanPose?.(this.heroSpec.id,{position:this.player.position.toArray(),quaternion:this.player.quaternion.toArray()},this.camera.near);
   if(pose){this.camera.position.fromArray(pose.position);this.camera.up.fromArray(pose.up);this.cameraAim.fromArray(pose.target);this.camera.lookAt(this.cameraAim);}
  }
  if(REGULAR_DRIVER_VIEWS&&driverView){
   // Legacy renderer has already set chassis visibility, camera target, FOV
   // and clip-compatible default state. A mounted view changes presentation only.
   const rendered=this.driverViewRig.apply(driverView,s,this.heroGlass||[],dt);
   Object.assign(this.renderer.domElement.dataset,{driverAxleRad:String(this.driverViewRig.lastAxleSteering),driverWheelTargetRad:String(this.driverViewRig.lastWheelTarget),driverWheelRad:String(this.driverViewRig.wheelAngle),driverFrameDt:String(dt)});
   this.displayCameraMode=rendered?(driverView.mounted===2?'driver-hood':'driver-cockpit'):driverView.legacy;
   if(rendered&&!driverView.rear)this.renderer.domElement.dataset.cameraShot=driverView.mounted===2?'hood-mounted':'cockpit';
   else if(!rendered&&driverView.mounted!==null){this.camType=1;this.renderer.domElement.dataset.cameraShot='hood';}
  }
  if(this.homeCarStage)this.frameHomeCar(this.homeCarStage);
  this.frameEMA=this.frameEMA*.98+dt*.02;this.qualityClock+=dt;
  if(this.qualityClock>(this.visionFleet&&this.quality==='auto'?1.5:4)){this.qualityClock=0;let r=this.renderer.getPixelRatio(),target=r;
    const adaptiveVision=this.visionFleet&&this.quality==='auto';
    if(adaptiveVision){if(this.frameEMA>.034){target=Math.max(Math.min(devicePixelRatio,.78),r-.12);this.lodDistance=Math.max(30,this.lodDistance-8);}else if(this.frameEMA<.0185){target=Math.min(this.pixelCeiling,r+.05);this.lodDistance=Math.min(this.compact?48:78,this.lodDistance+4);}}
    else if(this.frameEMA>.037)target=Math.max(this.pixelFloor,r-.075);else if(this.frameEMA<.0185)target=Math.min(this.pixelCeiling,r+.075);
    if(Math.abs(target-r)>.01){this.renderer.setPixelRatio(target);this.resize();}
    this.renderer.domElement.dataset.fps=String(Math.round(1/Math.max(.001,this.frameEMA)));
    this.renderer.domElement.dataset.brakingNPCs=String(s.traffic.filter(c=>c.braking).length);this.renderer.domElement.dataset.panicNPCs=String(s.traffic.filter(c=>c.panic).length);this.renderer.domElement.dataset.drawCalls=String(this.renderer.info.render.calls);this.renderer.domElement.dataset.triangles=String(this.renderer.info.render.triangles);this.renderer.domElement.dataset.pixelRatio=String(this.renderer.getPixelRatio());
  }
  if(this.qaTarget){
   const v=s.traffic.find(c=>c.id===this.qaTarget.id);if(v){const yaw=Number.isFinite(v.physicalYaw)?v.physicalYaw:-routeHeading(v.z),base=new T.Vector3(routeCenter(v.z)+v.x,0,-v.z),side=this.qaTarget.side,axle=this.qaTarget.axle==='rear'?1:-1;
    const wheelZ=axle*v.length*.30,target=new T.Vector3(side*v.width*.42,.39,wheelZ).applyAxisAngle(new T.Vector3(0,1,0),yaw).add(base);
    const cameraOffset=new T.Vector3(side*2.6,.59,wheelZ+axle*.27).applyAxisAngle(new T.Vector3(0,1,0),yaw).add(base);
    this.camera.position.copy(cameraOffset);this.camera.up.set(0,1,0);this.camera.lookAt(target);this.camera.fov=52;this.camera.updateProjectionMatrix();}
  }
  const marker=document.getElementById('patrol-target-marker');
  if(marker){
   const target=s.patrol&&!s.patrol.result?s.traffic.find(c=>c.id===s.patrol.targetId):null;
   let shown=false;
   if(target&&(!s.patrolIntro||s.patrolIntro.blend<.15)){
    this.camera.updateMatrixWorld();
    this.patrolProjection??=new T.Vector3();
    const point=this.patrolProjection.set(routeCenter(target.z)+target.x,1.7,-target.z).project(this.camera);
    if(point.z>-1&&point.z<1&&Math.abs(point.x)<.92&&Math.abs(point.y)<.90){marker.style.left=((point.x+1)*50)+'%';marker.style.top=((1-point.y)*50)+'%';shown=true;}
   }
   marker.hidden=!shown;
  }
  if(s.group){
   this.crewMarkers??=Array.from(document.querySelectorAll('#crew-markers span'));
   this.crewProjection??=new T.Vector3();
   this.camera.updateMatrixWorld();
   for(const [i,marker] of this.crewMarkers.entries()){
    const member=s.group.members[i],v=member?s.traffic.find(c=>c.id===member.id):null;
    let shown=false;
    if(v&&Math.abs(v.z-s.z)<130){
     const height=this.fallbackHeights.get(v.type)??1.65;
     const p=this.crewProjection.set(routeCenter(v.z)+v.x,height+.34,-v.z).project(this.camera);
     if(p.z>-1&&p.z<1&&Math.abs(p.x)<.88&&Math.abs(p.y)<.72){
      marker.style.left=((p.x+1)*50)+'%';marker.style.top=((1-p.y)*50)+'%';
      const label=member.name+(member.signal===1?' ›':member.signal===-1?' ‹':'');
      if(marker.textContent!==label)marker.textContent=label;
      shown=true;
     }
    }
    marker.hidden=!shown;
   }
  }else if(this.crewMarkers)for(const marker of this.crewMarkers)marker.hidden=true;
  this.sky.position.copy(this.camera.position);this.renderer.domElement.dataset.activePursuitSirens=String(s.pursuit?.sirens?.filter(v=>v.distance<130).length||0);this.renderer.domElement.dataset.emergencyLightSpill=String(this.emergencyGlow.filter(l=>l.intensity>0).length);this.renderer.domElement.dataset.rearView=String(!!this.rearView);this.renderer.domElement.dataset.headlamps=String(beamCount);this.renderer.domElement.dataset.renderedInput=String(s.throttle||0);
  if(!sensorOnly){
   if(REGULAR_DRIVER_VIEWS&&this.driverViewRig)this.driverViewRig.withExteriorPaint(()=>this.wetReflection.render(this.scene,this.camera,dt,this.quality,this.weather,this.dayNight,[this.rainMesh,this.wetLights,this.sprayMesh,this.trafficBeams,...(this.dailyGhostAccent?[this.dailyGhostAccent]:[]),this.driverViewRig.cabin?.group]));
   else this.wetReflection.render(this.scene,this.camera,dt,this.quality,this.weather,this.dayNight,[this.rainMesh,this.wetLights,this.sprayMesh,this.trafficBeams,...(this.dailyGhostAccent?[this.dailyGhostAccent]:[])]);
  }
  const captureTime=sensorTime??performance.now()/1000;
  this.sensorLab?.capture(this.renderer,this.scene,this.player,this.sky,captureTime,sensorEgoSpeed??s.speed,{sensorOnly,frameEMA:this.frameEMA});
  if(!this.sensorLab?.pilotOnly)this.sensorLab?.showEvidence(captureTime);
  if(!sensorOnly){
   const layout=this.sensorLab?.atlas?.layout(this.renderer.domElement,this.sensorLab.panel);
   if(layout){
    const stripH=layout.height-layout.viewportHeight;
    this.renderer.setViewport(0,stripH,layout.width,layout.viewportHeight);this.renderer.setScissor(0,stripH,layout.width,layout.viewportHeight);this.renderer.setScissorTest(true);
    if(this.sensorLab.externalPrimaryTile){const color=this.renderer.getClearColor(new T.Color()),alpha=this.renderer.getClearAlpha();this.renderer.setClearColor(0x171617,1);this.renderer.clear(true,true,true);this.renderer.setClearColor(color,alpha);}
    else if(this.sensorLab.primaryView)this.sensorLab.renderPrimary(this.renderer,this.scene,this.player,this.sky,this.camera,layout);
    else if(!(import.meta.env.DEV&&new URLSearchParams(location.search).get('ap2perf')==='uncached')){this.displayMaterials??=new DisplayMaterialCache();this.displayMaterials.swap(this.scene,()=>this.renderer.render(this.scene,this.camera));}
    else this.renderer.render(this.scene,this.camera);
    this.sensorLab.atlas.composite(this.renderer,layout,this.sensorLab.primaryView);
    this.sensorLab.renderChaseTile(this.renderer,this.scene,this.sky,this.camera,layout);
   }else this.renderer.render(this.scene,this.camera);
  }
  this.renderer.domElement.dataset.rendered="yes";
 }
}
