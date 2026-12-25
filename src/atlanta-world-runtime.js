import {atlantaVehicleSpec} from './atlanta-vehicle-scale.js';
// Both products can construct this scene/physics adapter from the same
// versioned geography. Prototype district bounds are explicit, not the final
// Atlanta beta. No map positions are delivered to a driving-assist controller.
import {RigidCar,initRigidPhysics} from './rigid-vehicle.js';
import {laneSpec} from './atlanta-world-geometry.js';
import {buildAtlantaDistrict,districtTerrain} from './atlanta-district.js';
import {PhysicalRegion,meshHeightNear} from './atlanta-physical-region.js';
import {visualBuildings} from './atlanta-tile-store.js';
const sq=(x,z)=>x*x+z*z;
export const terrainPatch=districtTerrain;
export function resolvePilot(roads,way='337901413'){
 const r=roads.find(r=>r.osmWay===way);if(!r||r.points.length<2)throw Error('Mapped pilot road absent');
 const a=r.points[0], b=r.points[1], dx=b[0]-a[0],dz=b[1]-a[1], length=Math.hypot(dx,dz);if(length<50)throw Error('Pilot segment too short');
 const spec=laneSpec(r.tags),m=14,offset=spec.oneWay===-1?-spec.width/2+spec.width/spec.lanes*.5:spec.width/2-spec.width/spec.lanes*1.5;
 const x=a[0]+dx/length*m-dz/length*offset,z=a[1]+dz/length*m+dx/length*offset,yaw=Math.atan2(-dx,-dz)+(spec.oneWay===-1?Math.PI:0);
 return {way:r.osmWay,x,z,yaw,centre:a,heading:[dx/length,dz/length],spec};
}
export async function createAtlantaPilot({roads,paths=[],controls=[],parking=[],buildings,terrain,way='337901413',spawn=null,radius=720,carId='tesla',parked=false}){
 const start=spawn?{...spawn,way,heading:[-Math.sin(spawn.yaw),-Math.cos(spawn.yaw)]}:resolvePilot(roads,way),district=buildAtlantaDistrict({roads,paths,controls,parking,buildings,terrain,cx:start.x,cz:start.z,radius,parked});
 const {terrainAt:elev,profiles,pieces}=district;
 const r=roads.find(r=>r.osmWay===way),a=r.points[0],b=r.points[1],d=Math.hypot(b[0]-a[0],b[1]-a[1]);
 const startPiece=pieces.find(p=>p.roadId===r.id&&p.station<=14&&p.station+p.length>=14);
 const h0=elev(...a)+(profiles.offsets.get(r.nodes[0])||0),h1=elev(...b)+(profiles.offsets.get(r.nodes[1])||0);
 const y=spawn?meshHeightNear(district.ground,start.x,start.z,elev(start.x,start.z)+.06,2):startPiece?startPiece.vertices[1]+(startPiece.vertices[7]-startPiece.vertices[1])*(14-startPiece.station)/startPiece.length:h0+(h1-h0)*14/d+.06;
 if(y==null)throw Error('Mapped spawn surface unavailable');
 await initRigidPhysics();
 const car=new RigidCar({x:start.x,z:start.z,y,yaw:start.yaw,carId,specOverride:atlantaVehicleSpec(carId),groundMeshes:district.colliderGround??district.ground,obstacleMeshes:district.colliderObstacles??district.obstacles});
 const region=new PhysicalRegion(car,district);
 const visibleBuildings=buildings.filter(b=>b.ring.some(p=>sq(p[0]-start.x,p[1]-start.z)<radius*radius));
 const result={...district,start:{...start,y},visibleBuildings,region,car,step:(input,dt)=>car.step(input,dt),pose:()=>car.pose(),dispose:()=>car.dispose()};
 const adopt=(next,check)=>{if(check.ok){Object.assign(result,next);if(next.data?.buildings)result.visibleBuildings=visualBuildings(next.data.buildings);}return check;};
 result.replaceDistrict=next=>adopt(next,region.replace(next));result.installPreparedDistrict=stage=>adopt(stage.next,region.install(stage));

 return result;
}
