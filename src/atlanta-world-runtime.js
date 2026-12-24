// Both products can construct this scene/physics adapter from the same
// versioned geography. Prototype district bounds are explicit, not the final
// Atlanta beta. No map positions are delivered to a driving-assist controller.
import {RigidCar,initRigidPhysics} from './rigid-vehicle.js';
import {buildRoadSurfaces,buildGradeProfiles,mergeSurfaceTriangles} from './atlanta-road-network.js';
import {elevationSampler} from './atlanta-terrain.js';
import {buildBridgeGeometry} from './atlanta-bridge-geometry.js';
import {laneSpec} from './atlanta-world-geometry.js';
import {parkingGroundMesh} from './atlanta-parking-surface.js';
import {siteAdjustedElevation,varsityRetainingWall} from './atlanta-site-grades.js';
import {varsityFrontage} from './atlanta-varsity-site.js';
const sq=(x,z)=>x*x+z*z;
const inside=(r,cx,cz,radius)=>{const xs=r.points.map(p=>p[0]),zs=r.points.map(p=>p[1]);return Math.min(...xs)<cx+radius&&Math.max(...xs)>cx-radius&&Math.min(...zs)<cz+radius&&Math.max(...zs)>cz-radius};
export function terrainPatch(elevation,cx,cz,radius,spacing=10){
 const n=Math.ceil(radius*2/spacing)+1,verts=[],idx=[];
 for(let iz=0;iz<n;iz++)for(let ix=0;ix<n;ix++){const x=cx-radius+ix*spacing,z=cz-radius+iz*spacing,h=elevation(x,z);verts.push(x,(h??-20)-.85,z);if(ix&&iz){let i=iz*n+ix;idx.push(i-n-1,i-1,i-n,i-n,i-1,i)}}
 return {vertices:new Float32Array(verts),indices:new Uint32Array(idx)};
}
export function resolvePilot(roads,way='337901413'){
 const r=roads.find(r=>r.osmWay===way);if(!r||r.points.length<2)throw Error('Mapped pilot road absent');
 const a=r.points[0], b=r.points[1], dx=b[0]-a[0],dz=b[1]-a[1], length=Math.hypot(dx,dz);if(length<50)throw Error('Pilot segment too short');
 const spec=laneSpec(r.tags),m=14,offset=spec.oneWay===-1?-spec.width/2+spec.width/spec.lanes*.5:spec.width/2-spec.width/spec.lanes*1.5;
 const x=a[0]+dx/length*m-dz/length*offset,z=a[1]+dz/length*m+dx/length*offset,yaw=Math.atan2(-dx,-dz)+(spec.oneWay===-1?Math.PI:0);
 return {way:r.osmWay,x,z,yaw,centre:a,heading:[dx/length,dz/length],spec};
}
export async function createAtlantaPilot({roads,paths=[],controls=[],parking=[],buildings,terrain,way='337901413',radius=720,carId='tesla'}){
 const start=resolvePilot(roads,way), rawElev=elevationSampler(terrain,300),elev=siteAdjustedElevation(rawElev);
 const nearby=roads.filter(r=>inside(r,start.x,start.z,radius+100));
 const profiles=buildGradeProfiles(roads,{elevation:elev,paths});
 const network=buildRoadSurfaces(nearby,elev,{profiles,step:5,controls});
 const pieces=network.nearby(start.x,start.z,radius);
 const bridges=buildBridgeGeometry(pieces,elev);
 const roadGround=mergeSurfaceTriangles(pieces),frontage=varsityFrontage(pieces,elev).physical;
 const land=terrainPatch(elev,start.x,start.z,radius,10);
 const lots=parkingGroundMesh(parking,elev,start.x,start.z,radius);
 const siteWall=Math.hypot(start.x+190,start.z+2517)<radius?varsityRetainingWall(rawElev,elev):[];
 const wallMesh=siteWall.length?{vertices:new Float32Array(siteWall),indices:Uint32Array.from({length:siteWall.length/3},(_,i)=>i)}:null;
 const r=roads.find(r=>r.osmWay===way),a=r.points[0],b=r.points[1],d=Math.hypot(b[0]-a[0],b[1]-a[1]);
 const startPiece=pieces.find(p=>p.roadId===r.id&&p.station<=14&&p.station+p.length>=14);
 const h0=elev(...a)+(profiles.offsets.get(r.nodes[0])||0),h1=elev(...b)+(profiles.offsets.get(r.nodes[1])||0);
 const y=startPiece?startPiece.vertices[1]+(startPiece.vertices[7]-startPiece.vertices[1])*(14-startPiece.station)/startPiece.length:h0+(h1-h0)*14/d+.06;
 await initRigidPhysics();
 const car=new RigidCar({x:start.x,z:start.z,y,yaw:start.yaw,carId,groundMeshes:[roadGround,land,...(lots.indices.length?[lots]:[]),...(frontage.indices.length?[frontage]:[]),...(bridges.groundMesh?[bridges.groundMesh]:[])],obstacleMeshes:[...(bridges.solidMesh?[bridges.solidMesh]:[]),...(wallMesh?[wallMesh]:[])]});
 const visibleBuildings=buildings.filter(b=>b.ring.some(p=>sq(p[0]-start.x,p[1]-start.z)<radius*radius));
 const result={start:{...start,y},roadGround,land,lots,pieces,bridges,visibleBuildings,terrainAt:elev,rawTerrainAt:rawElev,car,step:(input,dt)=>car.step(input,dt),pose:()=>car.pose(),dispose:()=>car.dispose()};
 return result;
}
