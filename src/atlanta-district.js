import {EDGEWOOD_537_FORECOURT_GROUND,edgewood537ForecourtWithin} from './atlanta-edgewood-537-forecourt.js';
import {CAMPUS_WALK_SITE_GROUND} from './atlanta-campus-walk-ground.js';
import {buildPCMParkedPopulation,parkedVehicleObstacleMesh} from './atlanta-parked-vehicles.js';
import {REDEEMER_SITE_GROUND} from './atlanta-redeemer-ground.js';
import {MIDTOWN_SITE_GROUND} from './atlanta-midtown-ground.js';
import {MUSEUM_SITE_GROUND} from './atlanta-museum-ground.js';
import {EDGEWOOD_541_WALK_GROUND,EDGEWOOD_541_SIDE_GROUND,EDGEWOOD_541_SHOULDER_GROUND,EDGEWOOD_541_FINAL_ROW_GROUND,edgewood541WalkGroundTie} from './atlanta-edgewood-541-frontage.js';
import {CAFE_SITE_GROUND} from './atlanta-edgewood-cafe-frontage.js';
import {EDGEWOOD_525_SITE_GROUND} from './atlanta-edgewood-525-frontage.js';
import {EDGEWOOD_SITE_GROUND} from './atlanta-edgewood-public-ground.js';
import {EDGEWOOD_489_LOT_GROUND,EDGEWOOD_489_PAVED_ID,edgewoodObservedPaving,edgewoodLotSurfaceGrade} from './atlanta-edgewood-lot.js';
import {SPRING760_SITE_GROUND} from './atlanta-spring760-site.js';
import {NORTH_PATH_SITE_GROUND} from './atlanta-north-path-ground.js';
import {PCM_SITE_GROUND,pcmPavingForSite} from './atlanta-pcm-site.js';
import {STADIUM_FIELD_GROUND} from './atlanta-stadium-ground.js';
import {regradeHillServicePieces} from './atlanta-hill-service.js';
import {regradeHillPromenadePieces,HILL_PROMENADE_WAYS} from './atlanta-hill-promenade.js';
import {ATLANTA_HILL_SUPPLEMENTAL,ATLANTA_LANDMARKS} from './atlanta-landmarks.js';
import {createAdaptiveGround,adaptiveGroundMesh,siteGridIntersects} from './atlanta-site-ground.js';
import {meshHeightNear} from './atlanta-physical-region.js';
import {prepareGroundIndex,splitColliderMesh} from './atlanta-physical-region.js';
import {buildRoadSurfaces,buildGradeProfiles,mergeSurfaceTriangles} from './atlanta-road-network.js';
import {buildBridgeGeometry} from './atlanta-bridge-geometry.js';
import {elevationSampler} from './atlanta-terrain.js';
import {siteAdjustedElevation,varsityRetainingWall} from './atlanta-site-grades.js';
import {parkingGroundMesh,parkingGroundSupport,parkingUsesGroundSupport,parkingSharesRoadLevel} from './atlanta-parking-surface.js';
import {varsityFrontage,varsityParkingGrade,isVarsityParkingLot} from './atlanta-varsity-site.js';
import {buildingWallMesh} from './atlanta-building-colliders.js';
import {resolveAtlantaBuildingVolumes} from './atlanta-building-volumes.js';
import {buildPcmOvalLandscape} from './atlanta-pcm-oval-landscape.js';
import {mappedParkingGrade} from './atlanta-parking-connections.js';
import {serviceFanParkingGrade} from './atlanta-parking-road-interface.js';
import {isPcmMeasuredParkingLot,pcmMeasuredParkingGrade} from './atlanta-pcm-parking-grade.js';
import {visualBuildings} from './atlanta-tile-store.js';
import {buildAtlantaPavements,sampleDistrictGround,createPavementTerrainClipper,createSpring760TerrainClipper,integratePcmTerraceLowerGround} from './atlanta-pavement.js';
import {reconcileRoadTerrain} from './atlanta-road-terrain.js';
export function districtTerrain(elevation,cx,cz,radius,spacing=10){
 const n=Math.ceil(radius*2/spacing)+1,verts=[],idx=[];
 for(let iz=0;iz<n;iz++)for(let ix=0;ix<n;ix++){const x=cx-radius+ix*spacing,z=cz-radius+iz*spacing,h=elevation(x,z);verts.push(x,(h??-20)-.85,z);if(ix&&iz){let i=iz*n+ix;idx.push(i-n-1,i-1,i-n,i-n,i-1,i)}}
 return {vertices:new Float32Array(verts),indices:new Uint32Array(idx)};
}
const inside=(r,cx,cz,radius)=>{const xs=r.points.map(p=>p[0]),zs=r.points.map(p=>p[1]);return Math.min(...xs)<cx+radius&&Math.max(...xs)>cx-radius&&Math.min(...zs)<cz+radius&&Math.max(...zs)>cz-radius};
// One finite patch. All inputs are public world data used solely by the scene
// and static physics, not by any Autopilot controller.
export function buildAtlantaDistrict({roads,paths=[],controls=[],parking=[],buildings=[],terrain,cx,cz,radius=720,parked=false,serviceJunctionNodes=undefined}){
 const rawTerrainAt=elevationSampler(terrain,300),terrainAt=siteAdjustedElevation(rawTerrainAt);
 if(terrainAt(cx,cz)==null)throw Error('District outside available terrain');
 const nearby=roads.filter(r=>inside(r,cx,cz,radius+100)),profiles=buildGradeProfiles(roads,{elevation:terrainAt,paths});
 const pieces=buildRoadSurfaces(nearby,terrainAt,{profiles,step:5,paths,controls,serviceJunctionNodes,reservedServiceWays:terrain.hillGrid?HILL_PROMENADE_WAYS:null}).nearby(cx,cz,radius);
 const hillPromenade=regradeHillPromenadePieces(pieces,terrain.hillGrid,terrainAt),hillService=regradeHillServicePieces(pieces,terrain.hillGrid);
const siteGrade=varsityParkingGrade(pieces,terrainAt),genericGrade=mappedParkingGrade(pieces,terrainAt),pcmGrade=pcmMeasuredParkingGrade(pieces,terrainAt);
 const bridges=buildBridgeGeometry(pieces,terrainAt,paths),roadGround=prepareGroundIndex(mergeSurfaceTriangles(pieces));
 const site=terrain.hillGrid,siteGrids=[STADIUM_FIELD_GROUND,PCM_SITE_GROUND,NORTH_PATH_SITE_GROUND,REDEEMER_SITE_GROUND,MIDTOWN_SITE_GROUND,MUSEUM_SITE_GROUND,EDGEWOOD_SITE_GROUND,CAMPUS_WALK_SITE_GROUND,SPRING760_SITE_GROUND],near=g=>siteGridIntersects(g,cx-radius,cz-radius,cx+radius,cz+radius);
 const groundOptions={baseGroundAt:(x,z)=>(terrainAt(x,z)??-20)-.85,cx,cz,radius,spacing:10,siteGrid:site,roadSurfaceAt:(x,z,y)=>meshHeightNear([roadGround],x,z,y,1.5)};
 // Existing road, other lots and collision walls retain their original
 // terrain context. Only the bounded local exterior and adjacent
 // lot-side pedestrian/verge grades use the corrected measured ground.
 const contextAdaptive=[site,...siteGrids].some(near)?createAdaptiveGround({...groundOptions,siteGrids}):null;
 const priorCafeAdaptive=(near(CAFE_SITE_GROUND)||near(EDGEWOOD_525_SITE_GROUND))?createAdaptiveGround({...groundOptions,siteGrids:[...siteGrids,CAFE_SITE_GROUND,EDGEWOOD_525_SITE_GROUND]}):contextAdaptive;
 const local541=[EDGEWOOD_541_WALK_GROUND,EDGEWOOD_541_SHOULDER_GROUND,EDGEWOOD_541_SIDE_GROUND].some(near);
 const cafeAdaptive=local541?createAdaptiveGround({...groundOptions,siteGrids:[...siteGrids,CAFE_SITE_GROUND,EDGEWOOD_525_SITE_GROUND,EDGEWOOD_541_WALK_GROUND,EDGEWOOD_541_SHOULDER_GROUND,EDGEWOOD_541_SIDE_GROUND]}):priorCafeAdaptive;
 const full537=edgewood537ForecourtWithin(cx,cz,radius),measuredExteriors=[EDGEWOOD_489_LOT_GROUND,...(full537?[EDGEWOOD_537_FORECOURT_GROUND]:[])];
 const priorMeasuredAdaptive=measuredExteriors.some(near)?createAdaptiveGround({...groundOptions,siteGrids:[...siteGrids,CAFE_SITE_GROUND,EDGEWOOD_525_SITE_GROUND,...measuredExteriors]}):priorCafeAdaptive;
 const adaptive=local541?createAdaptiveGround({...groundOptions,siteGrids:[...siteGrids,CAFE_SITE_GROUND,EDGEWOOD_525_SITE_GROUND,EDGEWOOD_541_WALK_GROUND,EDGEWOOD_541_SHOULDER_GROUND,EDGEWOOD_541_FINAL_ROW_GROUND,EDGEWOOD_541_SIDE_GROUND,...measuredExteriors]}):measuredExteriors.some(near)?priorMeasuredAdaptive:cafeAdaptive;
 const fanGrade=serviceFanParkingGrade(pieces,genericGrade),pcmFanGrade=serviceFanParkingGrade(pieces,pcmGrade),supportedGrade=parkingGroundSupport(fanGrade,terrainAt,contextAdaptive);
 let land=adaptive?adaptiveGroundMesh(adaptive):districtTerrain(terrainAt,cx,cz,radius,10);const lots=parkingGroundMesh(edgewoodObservedPaving(pcmPavingForSite(parking,cx,cz,radius),cx,cz,radius),terrainAt,cx,cz,radius,{lotGrade:f=>f.id===EDGEWOOD_489_PAVED_ID?edgewoodLotSurfaceGrade(adaptive?.groundAt,supportedGrade):isVarsityParkingLot(f.id)?siteGrade:isPcmMeasuredParkingLot(f.id)?pcmFanGrade:parkingUsesGroundSupport(f)?supportedGrade:parkingSharesRoadLevel(f)?fanGrade:genericGrade}),frontage=varsityFrontage(pieces,terrainAt).physical;
 const sidewalks=buildAtlantaPavements(pieces,paths.filter(r=>inside(r,cx,cz,radius+10)),terrainAt,{groundAt:local541?edgewood541WalkGroundTie(priorCafeAdaptive?.groundAt??sampleDistrictGround(terrainAt,cx,cz,radius),cafeAdaptive?.groundAt??sampleDistrictGround(terrainAt,cx,cz,radius)):cafeAdaptive?.groundAt??sampleDistrictGround(terrainAt,cx,cz,radius),prior541GroundAt:local541?(priorCafeAdaptive?.groundAt??sampleDistrictGround(terrainAt,cx,cz,radius)):null,reservedMeshes:[frontage],edgewood489Ground:near(EDGEWOOD_489_LOT_GROUND)?adaptive?.groundAt:null,edgewood537Ground:full537?priorMeasuredAdaptive?.groundAt:null});
 sidewalks.pcmOvalLandscape=buildPcmOvalLandscape(lots,pieces,terrainAt,cx,cz,radius);
 if(adaptive)land=integratePcmTerraceLowerGround(createPavementTerrainClipper(sidewalks)(land),sidewalks);
 land=createSpring760TerrainClipper(sidewalks)(land);
 const roadTerrain=reconcileRoadTerrain(land,pieces,sidewalks);land=roadTerrain.land;sidewalks.roadTerrainCuts=roadTerrain.cuts;
 const wall=Math.hypot(cx+190,cz+2517)<radius?varsityRetainingWall(rawTerrainAt,terrainAt):[];
 const supplemental=ATLANTA_HILL_SUPPLEMENTAL.map(b=>({id:b.id,ring:b.ring,holes:[],tags:{building:"yes"}}));const buildingVolumes=resolveAtlantaBuildingVolumes(buildings,new Set(Object.keys(ATLANTA_LANDMARKS)));const buildingWalls=buildingWallMesh([...buildingVolumes.buildings,...supplemental],contextAdaptive?.groundAt??terrainAt,cx,cz,radius);
 const walls=wall.length?{vertices:new Float32Array(wall),indices:Uint32Array.from({length:wall.length/3},(_,i)=>i)}:null;
const ground=[roadGround,land,lots,frontage,sidewalks.physical,sidewalks.pcmOvalLandscape.plant,sidewalks.pcmOvalLandscape.curb,bridges.groundMesh].filter(m=>m?.indices.length).map(m=>m.sampleIndex?m:prepareGroundIndex(m)),obstacles=[bridges.solidMesh,walls,buildingWalls].filter(m=>m?.indices.length);
 const parkedVehicles=parked?buildPCMParkedPopulation({parking,lots,roadGround,obstacles,elev:terrainAt,cx,cz,radius}):[];
 if(parkedVehicles.length)obstacles.push(parkedVehicleObstacleMesh(parkedVehicles));
 const colliderGround=ground.flatMap(m=>splitColliderMesh(m)),colliderObstacles=obstacles.flatMap(m=>splitColliderMesh(m));
 return {cx,cz,radius,ground,obstacles,parkedVehicles,colliderGround,colliderObstacles,roadGround,land,siteGround:!!adaptive,hillPromenade,hillService,lots,frontage,sidewalks,pieces,bridges,profiles,buildingVolumes,terrainAt,rawTerrainAt};
}
export async function loadAtlantaDistrict({worldStore,sceneryStore,canopyStore=null,campusTreeStore=null,terrain,cx,cz,radius=720,parked=false,serviceJunctionNodes=undefined}){
 const [data,scenery,canopy,campusTrees]=await Promise.all([worldStore.around(cx,cz,radius+350),sceneryStore.around(cx,cz,radius+200),canopyStore?.around(cx,cz,radius).catch(()=>[])??[],campusTreeStore?.around(cx,cz,radius).catch(()=>[])??[]]);
 const styles=new Map((scenery.buildingStyle??[]).map(s=>[s.id,s.tags]));
 for(const b of data.buildings)if(styles.has(b.id))b.tags={...b.tags,...styles.get(b.id)};
 return {data,scenery,canopy,campusTrees,...buildAtlantaDistrict({roads:data.roads,paths:data.paths,controls:data.controls,parking:scenery.parking,buildings:visualBuildings(data.buildings),terrain,cx,cz,radius,parked})};
}
