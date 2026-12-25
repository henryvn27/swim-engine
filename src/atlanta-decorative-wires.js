// Original illustrative streetscape silhouettes, NOT a utility map, actual
// pole survey, inferred electric network, or real installation specification.
// A short disconnected scene uses public road geometry only. No power tags,
// network endpoints, cable ownership, voltage, or operating data are used.
import * as THREE from 'three';
import {laneSpec,grade} from './atlanta-world-geometry.js';
import {finishViewWork} from './atlanta-view-work.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>a+(b-a)*t;
// Public road way ID, not a surveyed pole or utility feature. Keep the first
// illustrative pilot geographically bounded rather than filling all districts.
export const ATLANTA_WIRE_PILOT_ROAD_IDS=new Set(['1118731507']);
// The approved fictional composition is fixed to this road-relative station.
// A later tile handoff may omit it if it conflicts, but must not move it.
export const ATLANTA_WIRE_PILOT_LAYOUT=Object.freeze({station:40,side:-1,verge:2.8});
const pointsOK=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
// City planning's published streetscape photo shows ordinary overhead
// silhouettes on Auburn Avenue. This is an illustration of the character,
// not an assertion that a particular real block has these placements.
export function illustrativeWireRoad(road){
 const t=road?.tags??{};
 return /^Auburn Avenue(?: Northeast| NE)?$/i.test(t.name??'')&&['residential','tertiary','secondary'].includes(t.highway)&&grade(t).layer===0&&(!t.tunnel||t.tunnel==='no')&&(!t.bridge||t.bridge==='no')&&!['private','no'].includes(t.access)&&!['private','no'].includes(t.motor_vehicle);
}
function roadStations(points){
 const sections=[];let length=0;
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];if(!pointsOK(a)||!pointsOK(b))continue;const dx=b[0]-a[0],dz=b[1]-a[1],n=Math.hypot(dx,dz);if(n<.1)continue;sections.push({a,dx,dz,n,start:length});length+=n;}
 const at=(s,offset)=>{const piece=sections.find(p=>s>=p.start&&s<=p.start+p.n);if(!piece)return null;const p=piece,k=clamp((s-p.start)/p.n,0,1),ux=p.dx/p.n,uz=p.dz/p.n;return{x:p.a[0]+p.dx*k-uz*offset,z:p.a[1]+p.dz*k+ux*offset,ux,uz};};
 return {at,length};
}
function cablePoints(a,b,offset,drop){
 const result=[],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz),nx=-dz/length,nz=dx/length;
 for(let i=0;i<=24;i++){const t=i/24;result.push([lerp(a.x,b.x,t)+nx*offset,lerp(a.y+a.height,b.y+b.height,t)-drop-0.85*4*t*(1-t),lerp(a.z,b.z,t)+nz*offset]);}
 return result;
}
// Conservative horizontal crown envelopes mean no guessed canopy heights
// are needed to hide a wire passing through leaves or a trunk.
export function decorativeWireTreeClear(trees=[]){
 const grid=new Map(),cell=8;
 for(const t of trees){const radius=Math.max(.4,t.crownRadius??t.radius??1)+.35,x=t.cx??t.x,z=t.cz??t.z;
  if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(radius))continue;
  for(let i=Math.floor((x-radius)/cell);i<=Math.floor((x+radius)/cell);i++)for(let j=Math.floor((z-radius)/cell);j<=Math.floor((z+radius)/cell);j++){const key=i+','+j;if(!grid.has(key))grid.set(key,[]);grid.get(key).push({x,z,radius});}
 }
 return (x,z)=>!(grid.get(Math.floor(x/cell)+','+Math.floor(z/cell))??[]).some(t=>Math.hypot(x-t.x,z-t.z)<t.radius);
}
export function decorativeWireGeometryClear(cables,{groundAt,spanClear}){
 // Scene-space visual clearance, not a real engineering code or design.
 for(const line of cables){for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i];for(const f of [0,.5,1]){
   const x=lerp(a[0],b[0],f),y=lerp(a[1],b[1],f),z=lerp(a[2],b[2],f),g=groundAt(x,z);
   if(!Number.isFinite(g)||y-g<5.35||!spanClear(x,z))return false;
  }
 }}
 return true;
}
export function* planIllustrativeWiresWork(roads,{groundAt,poleClear,spanClear,cx=0,cz=0,radius=760,maxGroups=1,pilotRoadIds=null,pilotLayout=null}={}){
 const groups=[];let considered=0,rejected=0;
 // Deterministic road/way order. A group has just two spans and is never
 // joined to a group on another road or to actual mapped street lamps.
 const eligible=(roads??[]).filter(r=>illustrativeWireRoad(r)&&(!pilotRoadIds||pilotRoadIds.has(String(r.osmWay??r.id)))).sort((a,b)=>String(a.id).localeCompare(String(b.id)));
 for(const road of eligible){
  const {length,at}=roadStations(road.points??[]),half=laneSpec(road.tags).width/2;
  if(length<71)continue;
  const starts=pilotLayout?[pilotLayout.station]:Array.from({length:Math.max(0,Math.floor((length-71)/14)+1)},(_,i)=>12+i*14);
  for(const start of starts){
   if(start<12||start+50>length-9)continue;
   for(const side of pilotLayout?[pilotLayout.side]:[1,-1])for(const verge of pilotLayout?[pilotLayout.verge]:[2.8,3.6,4.4]){
    yield;considered++;
    const offset=(half+verge)*side,poles=[at(start,offset),at(start+25,offset),at(start+50,offset)];
    if(poles.some(p=>!p||Math.hypot(p.x-cx,p.z-cz)>radius-3||!poleClear(p.x,p.z))){rejected++;continue;}
    if(poles.slice(1).some((p,i)=>{const a=poles[i];return Math.hypot(p.x-a.x,p.z-a.z)<22||a.ux*p.ux+a.uz*p.uz<.96;})){rejected++;continue;}
    let invalid=false;
    for(const p of poles){p.y=groundAt(p.x,p.z);p.height=7.4;if(!Number.isFinite(p.y)){invalid=true;break;}}
    if(invalid){rejected++;continue;}
    // The cables are abstract, two ordinary curves with no circuit detail.
    const cables=poles.slice(1).flatMap((p,i)=>[cablePoints(poles[i],p,0,.18),cablePoints(poles[i],p,0,.74)]);
    if(!decorativeWireGeometryClear(cables,{groundAt,spanClear})){rejected++;continue;}
    groups.push({roadId:String(road.osmWay??road.id),station:start,offset,poles,cables,estimated:true});
    if(groups.length>=maxGroups)return {groups,considered,rejected};
   }
  }
 }
 return {groups,considered,rejected};
}
export const planIllustrativeWires=(...args)=>finishViewWork(planIllustrativeWiresWork(...args));
export function addIllustrativeWires(plan,group,mat){
 const poles=plan.groups.flatMap(g=>g.poles),segments=plan.groups.flatMap(g=>g.cables.flatMap(line=>line.slice(1).map((b,i)=>[line[i],b])));
 if(!poles.length)return {estimatedPoles:0,estimatedSpans:0,groups:0,considered:plan.considered,rejected:plan.rejected};
 const root=new THREE.Group();root.name='Atlanta estimated decorative overhead silhouettes';root.userData.atlantaEstimatedOverhead=true;root.userData.estimated=true;root.userData.estimatedLayout=plan.groups.map(({roadId,station,offset})=>({roadId,station,offset}));
 const pm=new THREE.InstancedMesh(new THREE.CylinderGeometry(.09,.14,1,9),mat('#625446'),poles.length),cm=new THREE.InstancedMesh(new THREE.CylinderGeometry(.018,.018,1,6),mat('#343739'),segments.length);
 pm.name='atlanta-estimated-decorative-pole';cm.name='atlanta-estimated-decorative-wire';
 const o=new THREE.Object3D(),up=new THREE.Vector3(0,1,0),dir=new THREE.Vector3();
 for(const [i,p] of poles.entries()){o.position.set(p.x,p.y+p.height/2-.06,p.z);o.scale.set(1,p.height+.12,1);o.rotation.set(0,0,0);o.updateMatrix();pm.setMatrixAt(i,o.matrix);}
 for(const [i,[a,b]] of segments.entries()){dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const length=dir.length();o.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);o.scale.set(1,length+.005,1);o.quaternion.setFromUnitVectors(up,dir.normalize());o.updateMatrix();cm.setMatrixAt(i,o.matrix);}
 for(const mesh of [pm,cm]){mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=mesh===pm;mesh.receiveShadow=true;mesh.userData.estimated=true;root.add(mesh);}
 group.add(root);return {estimatedPoles:poles.length,estimatedSpans:plan.groups.length*2,groups:plan.groups.length,considered:plan.considered,rejected:plan.rejected};
}
