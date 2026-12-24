// Shared *world-only* geometry for SWIM's fictional shopping district.
// Driving/autopark controllers never import this module. The map transducer
// exposes quantized segment/progress, not this physical layout.
import {parkingActors,PERPENDICULAR_BAY_WIDTH,PERPENDICULAR_BAY_DEPTH,PARALLEL_BAY_LENGTH,PARALLEL_BAY_WIDTH} from './vision-ap2-parking-route.js';

export const DISTRICT_START=1800;
export const DISTRICT_END=2024;
export const MALL_LOT=Object.freeze({centerX:83,centerZ:1930,left:70,right:96,south:1880,north:1984});
const HALF=3.7;
const roads=[];
function vertical(id,label,x,south,north,next){roads.push(Object.freeze({id,label,left:x-HALF,right:x+HALF,south,north,axis:'north',next:Object.freeze(next)}));}
function horizontal(id,label,west,east,z,next){roads.push(Object.freeze({id,label,left:west,right:east,south:z-HALF,north:z+HALF,axis:'east',next:Object.freeze(next)}));}
// Each road is two-way in the local district; physical highway approaches
// enter from the south. Overlapping intersections are genuinely paved.
vertical('connector-local','Connector frontage',-3.7,1800,1830,['cross-south']);
vertical('east-through-local','East frontage',22.4,1800,1830,['cross-south']);
vertical('local-west-south','West Avenue',12.2,1800,1830,['cross-south','local-west-mid']);
vertical('local-east-south','East Avenue',41.1,1800,1830,['cross-south','local-east-mid']);
horizontal('cross-south','Market Street',-7.4,44.8,1830,['connector-local','east-through-local','local-west-south','local-east-south','local-west-mid','local-east-mid']);
vertical('local-west-mid','West Avenue',12.2,1830,1875,['cross-south','local-west-south','local-west-upper','cross-mid']);
vertical('local-west-upper','West Avenue',12.2,1875,1970,['local-west-mid','cross-mid','cross-north','local-west-north']);
horizontal('cross-mid','Commerce Street',12.2,41.1,1875,['local-west-mid','local-west-upper','local-east-mid','local-east-upper','mall-access']);
vertical('local-east-mid','East Avenue',41.1,1830,1875,['cross-south','local-east-south','local-east-upper','mall-access','cross-mid']);
vertical('local-east-upper','East Avenue',41.1,1875,1970,['local-east-mid','mall-access','cross-mid','cross-north','local-east-north']);
horizontal('mall-access','Mall Drive',41.1,86.7,1875,['local-east-mid','local-east-upper','cross-mid','mall-drive']);
vertical('mall-drive','Mall Entrance',83,1875,1885,['mall-access','mall']);
horizontal('cross-north','Plaza Street',8.5,86.7,1970,['local-west-upper','local-east-upper','local-west-north','local-east-north','mall']);
vertical('local-west-north','West Avenue',12.2,1970,2020,['cross-north','cross-top']);
vertical('local-east-north','East Avenue',41.1,1970,2020,['cross-north','cross-top']);
horizontal('cross-top','North Street',8.5,44.8,2020,['local-west-north','local-east-north']);
roads.push(Object.freeze({id:'mall',label:'Shopping mall',left:MALL_LOT.left,right:MALL_LOT.right,south:MALL_LOT.south,north:MALL_LOT.north,axis:'north',next:Object.freeze(['mall-drive','cross-north'])}));
export const districtStreetRects=Object.freeze(roads);
const contains=(r,x,z)=>x>=r.left&&x<=r.right&&z>=r.south&&z<=r.north;
const mergeBands=(bands)=>{
 const sorted=bands.sort((a,b)=>a.left-b.left),out=[];
 for(const r of sorted){const tail=out.at(-1);if(tail&&r.left<=tail.right+1e-8)tail.right=Math.max(tail.right,r.right);else out.push({...r});}
 return out;
};
export function districtPavedBands(z){
 if(!Number.isFinite(z)||z<DISTRICT_START||z>DISTRICT_END)return [];
 return mergeBands(roads.filter(r=>z>=r.south&&z<=r.north).map(r=>({left:r.left,right:r.right})));
}
export function districtMapSegments(){
 return roads.map(r=>({id:r.id,lengthM:r.axis==='north'?r.north-r.south:r.right-r.left,controlledAccess:false,manualOnly:true,next:r.next.map(to=>({to,kind:'continue'}))}));
}
// Exact geometry is used only at the virtual GNSS transducer. A fix in
// overlapping junction pavement is ambiguous unless there is one match;
// the caller must never guess a lane or road from driver intention.
export function districtMapMatch({eastM,northM,time}={}){
 if(![eastM,northM,time].every(Number.isFinite))return null;
 const candidates=roads.filter(r=>contains(r,eastM,northM));
 if(candidates.length!==1)return null;
 const r=candidates[0],distance=r.axis==='north'?northM-r.south:eastM-r.left;
 const length=r.axis==='north'?r.north-r.south:r.right-r.left;
 const progressM=Math.max(0,Math.min(length,Math.round(distance/10)*10));
 return Object.freeze({segmentId:r.id,progressM,confidence:.85,time});
}
export function districtParkingActors(seed=43){
 const {centerX,centerZ}=MALL_LOT;
 const right=parkingActors(seed,'perpendicular').filter(c=>c.x>0);
 const left=parkingActors(seed,'parallel').filter(c=>c.x<0);
 // A second genuine open parallel bay farther up the same lot.
 const additional=[28,42,49].map(z=>({...left.at(-1),z}));
 return [...left,...right,...additional].map((c,i)=>({...c,id:900001+i,x:c.x+centerX,z:c.z+centerZ,parkedDistrict:true}));
}
export function districtParkingMarkings(){
 const {centerX,centerZ,south,north}=MALL_LOT,marks=[];
 const add=(kind,x1,z1,x2,z2)=>marks.push({kind,x1,z1,x2,z2});
 // Preserve the real open mouths of perpendicular stalls: no line across
 // the front. Along the north/south aisle, the bay separators run across x.
 for(let z=centerZ-15*PERPENDICULAR_BAY_WIDTH+PERPENDICULAR_BAY_WIDTH/2;z<north-4;z+=PERPENDICULAR_BAY_WIDTH){
  if(z<south+4)continue;
  add('perpendicular-divider',centerX+8.1-PERPENDICULAR_BAY_DEPTH/2,z,centerX+8.1+PERPENDICULAR_BAY_DEPTH/2,z);
 }
 for(let z=centerZ-7*PARALLEL_BAY_LENGTH+PARALLEL_BAY_LENGTH/2;z<north-5;z+=PARALLEL_BAY_LENGTH){
  if(z<south+5)continue;
  add('parallel-divider',centerX-8.1-PARALLEL_BAY_WIDTH/2,z,centerX-8.1+PARALLEL_BAY_WIDTH/2,z);
 }
 for(const x of [centerX-6.6,centerX-9.6,centerX+11])add('parking-edge',x,south+5,x,north-5);
 return marks;
}

// Compute the union's physical perimeter from the actual rectangular road
// grid. Internal overlapping edges intentionally disappear at intersections.
const gridX=[...new Set(roads.flatMap(r=>[r.left,r.right]))].sort((a,b)=>a-b);
const gridZ=[...new Set(roads.flatMap(r=>[r.south,r.north]))].sort((a,b)=>a-b);
const cells=gridZ.slice(1).map((z,j)=>gridX.slice(1).map((x,i)=>roads.some(r=>contains(r,(x+gridX[i])*.5,(z+gridZ[j])*.5))));
const curbSegments=[];
function curb(x0,z0,x1,z1){
 if(z0===DISTRICT_START&&z1===DISTRICT_START)return; // leave all highway arrivals open
 curbSegments.push(Object.freeze({name:'district-curb-'+curbSegments.length,x0,x1,from:z0,to:z1,heightM:.14}));
}
for(let j=0;j<cells.length;j++)for(let i=0;i<cells[j].length;i++)if(cells[j][i]){
 const l=gridX[i],r=gridX[i+1],s=gridZ[j],n=gridZ[j+1];
 if(!cells[j][i-1])curb(l,s,l,n);
 if(!cells[j][i+1])curb(r,s,r,n);
 if(!cells[j-1]?.[i])curb(l,s,r,s);
 if(!cells[j+1]?.[i])curb(l,n,r,n);
}
export const MALL_BUILDING=Object.freeze({left:100,right:126,south:1890,north:1976,height:8});
export const DISTRICT_BUILDINGS=Object.freeze([
 {left:18,right:35,south:1838,north:1867,height:7,kind:'retail'},
 {left:18,right:35,south:1883,north:1920,height:11,kind:'office'},
 {left:18,right:35,south:1928,north:1962,height:8,kind:'retail'},
 {left:48,right:66,south:1883,north:1915,height:6,kind:'retail'},
 {left:48,right:65,south:1924,north:1961,height:9,kind:'office'},
 {left:19,right:34,south:1978,north:2012,height:10,kind:'office'}
].map(Object.freeze));
const blockWalls=DISTRICT_BUILDINGS.flatMap((b,i)=>[
 {x0:b.left,x1:b.left,from:b.south,to:b.north},
 {x0:b.right,x1:b.right,from:b.south,to:b.north},
 {x0:b.left,x1:b.right,from:b.south,to:b.south},
 {x0:b.left,x1:b.right,from:b.north,to:b.north}
].map((r,j)=>({...r,name:'district-block-'+i+'-'+j,heightM:2})));
const buildingWalls=[
 {x0:MALL_BUILDING.left,x1:MALL_BUILDING.left,from:MALL_BUILDING.south,to:MALL_BUILDING.north},
 {x0:MALL_BUILDING.right,x1:MALL_BUILDING.right,from:MALL_BUILDING.south,to:MALL_BUILDING.north},
 {x0:MALL_BUILDING.left,x1:MALL_BUILDING.right,from:MALL_BUILDING.south,to:MALL_BUILDING.south},
 {x0:MALL_BUILDING.left,x1:MALL_BUILDING.right,from:MALL_BUILDING.north,to:MALL_BUILDING.north}
].map((r,i)=>({...r,name:'district-mall-wall-'+i,heightM:2}));
export function districtBoundarySegments(from,to){
 if(!Number.isFinite(from)||!Number.isFinite(to)||to<=from)return [];
 return [...curbSegments,...buildingWalls,...blockWalls].flatMap(s=>{
  if(s.from===s.to)return s.from>=from&&s.from<to?[s]:[];
  const a=Math.max(from,s.from),b=Math.min(to,s.to);
  return b>a?[{...s,from:a,to:b}]:[];
 });
}
export function districtPaintSegments(from,to){
 const marks=[];
 const add=(kind,x1,z1,x2,z2)=>{if(Math.max(z1,z2)>=from&&Math.min(z1,z2)<to)marks.push({kind,x1,z1,x2,z2});};
 // Broken yellow centre lines only on local through streets, not in
 // intersection boxes, driveways, or the parking aisle.
 for(const r of roads){
  if(r.id==='mall'||r.id==='mall-drive')continue;
  const other=roads.filter(q=>q!==r&&(q.axis!==r.axis||q.id==='mall'));
  if(r.axis==='north'){
   const x=(r.left+r.right)/2;
   for(let z=r.south+2;z+3<=r.north-2;z+=7)if(!other.some(q=>contains(q,x,z)||contains(q,x,z+3)))add('yellow',x,z,x,z+3);
  }else{
   const z=(r.south+r.north)/2;
   for(let x=r.left+2;x+3<=r.right-2;x+=7)if(!other.some(q=>contains(q,x,z)||contains(q,x+3,z)))add('yellow',x,z,x+3,z);
  }
 }
 for(const m of districtParkingMarkings())add(m.kind,m.x1,m.z1,m.x2,m.z2);
 return marks;
}
export function districtCuts(from,to){return [from,to,...gridZ.filter(z=>z>from&&z<to)].sort((a,b)=>a-b);}
