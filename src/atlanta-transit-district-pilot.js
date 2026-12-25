// Local development-only district illustration. Uses existing mapped public
// surface line geometry and the actual render scene's ground and exclusions.
// Never installed as a physics, routing, navigation or real operating system.
import * as THREE from 'three';
import {treeExclusions} from './atlanta-tree-placement.js';
import {createFreightExterior} from './atlanta-freight-exterior.js';
import {createMappedRailScenery,illustrativeFreightPaths,placeIllustrativeFreight} from './atlanta-rail-scenery.js';
import {ATLANTA_LANDMARKS,ATLANTA_HILL_SUPPLEMENTAL} from './atlanta-landmarks.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function treeBlocker(trees){const size=16,grid=new Map(),key=(x,z)=>`${Math.floor(x/size)},${Math.floor(z/size)}`;
 const insert=(x,z,r)=>{if(![x,z,r].every(Number.isFinite))return;for(let i=Math.floor((x-r)/size);i<=Math.floor((x+r)/size);i++)for(let j=Math.floor((z-r)/size);j<=Math.floor((z+r)/size);j++){const k=`${i},${j}`;if(!grid.has(k))grid.set(k,[]);grid.get(k).push({x,z,r});}};
 for(const t of trees??[]){insert(t.cx??t.x,t.cz??t.z,Math.max(t.crownRadius??t.radius??2,.7)+.45);insert(t.x,t.z,.65);}
 return(x,z)=>(grid.get(key(x,z))??[]).some(t=>Math.hypot(x-t.x,z-t.z)<t.r);
}
export function districtRailPilotClearance({world,scenery,roadPieces,pavement,trees=[]}){
 if(!Array.isArray(world?.buildings)||!Array.isArray(roadPieces)||!roadPieces.length||!pavement)return null;
 // Conservatively withhold all projected road surfaces, even where another
 // grade might have allowed passage. No unsupported bridge/tunnel inference.
 const roads=roadPieces.filter(p=>p.vertices?.length).map(p=>({...p,tunnel:false,structure:false,layer:0}));
 const supplemental=ATLANTA_HILL_SUPPLEMENTAL.map(b=>({polygons:[{outer:b.ring,holes:[]}]}));
 const envelopes=world.buildings.flatMap(b=>{const e=ATLANTA_LANDMARKS[String(b.id).replace(/^w/,'')]?.siteEnvelope;if(!e)return [];return (b.polygons??[]).map(p=>{const xs=p.outer.map(q=>q[0]),zs=p.outer.map(q=>q[1]),x0=Math.min(...xs)-(e.west??0),x1=Math.max(...xs)+(e.east??0),z0=Math.min(...zs)-(e.north??0),z1=Math.max(...zs)+(e.south??0);return{polygons:[{outer:[[x0,z0],[x1,z0],[x1,z1],[x0,z1],[x0,z0]]}]};});});
 const buildings=[...world.buildings,...supplemental,...envelopes],occupied=treeExclusions({buildings,parking:scenery?.parking??[],roadPieces:roads,pavement}),vegetation=treeBlocker(trees),buildingOnly=treeExclusions({buildings});
 return {clear:(x,z)=>!occupied(x,z)&&!vegetation(x,z),cameraClear:(x,z)=>!buildingOnly(x,z)&&!vegetation(x,z)};
}
export function verifyIllustrativeSweep(consist,path,start,end,{groundAt,isClear,step=1}={}){
 if(!path?.fictional||typeof groundAt!=='function'||typeof isClear!=='function'||!Number.isFinite(start)||!Number.isFinite(end)||end<start||start<consist.length||end>path.length)return {ok:false,samples:0,reason:'invalid preview interval'};
 let samples=0,maxGroundError=0;
 const n=Math.max(1,Math.ceil((end-start)/step)),v=new THREE.Vector3();
 for(let i=0;i<=n;i++){
  const front=start+(end-start)*i/n;if(!placeIllustrativeFreight(consist,path,front))return {ok:false,samples,reason:'outside preview path'};
  for(const unit of consist.units){const length=unit.length,rows=Math.ceil(length/1.6);for(let j=0;j<=rows;j++)for(const x of [-1.80,0,1.80]){
   v.set(x,0,-length/2+length*j/rows).applyEuler(unit.model.rotation).add(unit.model.position);samples++;
   if(!isClear(v.x,v.z))return {ok:false,samples,reason:'modeled road/building/tree overlap'};
   if(x===0){const g=groundAt(v.x,v.z);if(!Number.isFinite(g))return {ok:false,samples,reason:'unresolved ground'};const error=Math.abs(v.y-.105-g);maxGroundError=Math.max(maxGroundError,error);if(error>.38)return {ok:false,samples,reason:'graphic car cannot follow scene ground'};}
  }}
 }
 placeIllustrativeFreight(consist,path,start);return {ok:true,samples,maxGroundError};
}
export function createDistrictRailPilot({world,scenery,roadPieces,pavement,trees=[],cx,cz,groundAt,radius=700}){
 const clearance=districtRailPilotClearance({world,scenery,roadPieces,pavement,trees});if(!clearance||typeof groundAt!=='function')return null;
 const {clear,cameraClear}=clearance,options={cx,cz,radius,groundAt,isVisualGroundClear:clear,limit:8,minLength:115};
 const paths=illustrativeFreightPaths(scenery.rail,options);if(!paths.length)return null;
 // Use one short illustrative consist if a full art train is not supported
 // in the bounded district. No assertion of real composition or assignment.
 let run=null;
 for(const cargo of [['box','intermodal','hopper','gondola','intermodal','box'],['box','intermodal','hopper']]){
  const consist=createFreightExterior({cargo});for(const path of paths){if(path.length<consist.length+44)continue;
   for(let start=consist.length+4;start+36<=path.length-2;start+=8){const end=start+36,proof=verifyIllustrativeSweep(consist,path,start,end,{groundAt,isClear:clear});if(proof.ok){run={consist,path,start,end,proof};break;}}if(run)break;
  }if(run)break;consist.root.traverse(o=>{if(o.isMesh)o.geometry.dispose()});Object.values(consist.materials).forEach(m=>m.dispose());
 }
 if(!run)return null;const {consist,path,start,end,proof}=run;
 // Exactly the selected public mapped line segment, not a duplicate broad
 // track layer. Reject if any scenic segment fails the same ground checks.
 const feature={id:'local-illustrative-corridor',geometryType:'line',points:path.samples.map(([x,,z])=>[x,z]),tags:{railway:'rail'}};
 const rail=createMappedRailScenery([feature],options);if(rail.stats.segments!==path.samples.length-1){rail.group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});consist.root.traverse(o=>{o.geometry?.dispose()});Object.values(consist.materials).forEach(m=>m.dispose());return null;}
 const group=new THREE.Group();group.name='Local dev rail exterior pilot';group.add(rail.group,consist.root);consist.root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
 // Arbitrary game-art pace: one local non-repeating 6s shot, not published
 // freight speed, schedule, fleet assignment, or timing at any location.
 const duration=6;
 function update(seconds){const t=clamp(Number(seconds)||0,0,duration),distance=start+(end-start)*t/duration;placeIllustrativeFreight(consist,path,distance);return{elapsed:t,travelled:distance-start,duration,units:consist.units.length,trainLength:consist.length,delta:consist.units.map(u=>u.model.position.toArray())};}
 function frame(side=1){const a=consist.units[0].model.position,b=consist.units.at(-1).model.position,heading=consist.units[0].model.rotation.y,dx=Math.sin(heading),dz=Math.cos(heading),tx=(a.x+b.x)/2,tz=(a.z+b.z)/2;
  for(const sideChoice of [side,-side])for(const width of [40,58,78]){const x=tx+dz*width*sideChoice+dx*28,z=tz-dx*width*sideChoice+dz*28;if(cameraClear(x,z)){const h=groundAt(x,z);if(Number.isFinite(h))return {position:[x,h+16,z],target:[tx,(a.y+b.y)/2+1.5,tz],fov:65};}}
  return {position:[tx,Math.max(a.y,b.y)+65,tz+22],target:[tx,(a.y+b.y)/2,tz],fov:65};}
 update(0);return {group,update,frame,stats:{...proof,candidates:paths.length,railSegments:rail.stats.segments,modelUnits:consist.units.length,trainLength:consist.length,illustrative:true}};
}
