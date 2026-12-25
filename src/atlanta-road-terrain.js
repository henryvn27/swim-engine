import {campusWalkGround,CAMPUS_WALK_SITE_GROUND} from './atlanta-campus-walk-ground.js';
import {createPavementTerrainClipper} from './atlanta-pavement.js';
// Ordinary mapped same-level roadway takes precedence over a conflicting
// coarse heightfield. Freeways, elevated/grade-separated footprints, tunnels
// and service/parking surfaces are intentionally excluded. Road triangles are never moved.
const EPS=1e-7,CELL=20;
const cross=(a,b,c)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
const box=p=>[Math.min(...p.map(q=>q[0])),Math.min(...p.map(q=>q[2])),Math.max(...p.map(q=>q[0])),Math.max(...p.map(q=>q[2]))];
const overlap=(a,b)=>a[0]<b[2]-EPS&&a[2]>b[0]+EPS&&a[1]<b[3]-EPS&&a[3]>b[1]+EPS;
const lerp=(a,b,t)=>a.map((q,i)=>q+(b[i]-q)*t);
const polyArea=p=>Math.abs(p.reduce((n,q,i)=>n+q[0]*p[(i+1)%p.length][2]-q[2]*p[(i+1)%p.length][0],0))/2;
function clip(poly,t){
 const sign=Math.sign(cross(...t));
 for(let i=0;i<3&&poly.length;i++){
  const a=t[i],b=t[(i+1)%3],next=[];
  for(let j=0;j<poly.length;j++){
   const p=poly[j],q=poly[(j+1)%poly.length],u=cross(a,b,p)*sign,v=cross(a,b,q)*sign;
   if(u>=-EPS)next.push(p);
   if(u>EPS&&v<-EPS||u<-EPS&&v>EPS)next.push(lerp(p,q,u/(u-v)));
  }
  poly=next;
 }
 return poly;
}
function height(t,x,z){
 const d=cross(...t),p=[x,0,z],a=cross(p,t[1],t[2])/d,b=cross(t[0],p,t[2])/d;
 return a*t[0][1]+b*t[1][1]+(1-a-b)*t[2][1];
}
function makeIndex(rows){
 const cells=new Map(),keys=(b,fn)=>{for(let x=Math.floor(b[0]/CELL);x<=Math.floor(b[2]/CELL);x++)for(let z=Math.floor(b[1]/CELL);z<=Math.floor(b[3]/CELL);z++)fn(x+','+z);};
 for(const row of rows)keys(row.b,k=>{if(!cells.has(k))cells.set(k,[]);cells.get(k).push(row);});
 return b=>{const found=new Set();keys(b,k=>{for(const r of cells.get(k)??[])if(overlap(b,r.b))found.add(r);});return found;};
}
function readFaces(v,meta,rows){
 for(let i=0;i+8<v.length;i+=9){
  const t=[Array.from(v.slice(i,i+3)),Array.from(v.slice(i+3,i+6)),Array.from(v.slice(i+6,i+9))];
  if(Math.abs(cross(...t))<EPS)continue;
  rows.push({t,b:box(t),selected:false,...meta});
 }
}
function gradeSeparated(p){
 return p.tunnel||p.structure||p.layer!==0||(p.terrainGap??0)>.9||
  /^(motorway|trunk)(?:_|$)/.test(p.highway??'');
}
function groundRoadFaces(pieces){
 const rows=[],protectedRows=[];
 for(const p of pieces){
  if(gradeSeparated(p)){
   readFaces(Float32Array.from(p.vertices),{},protectedRows);
   continue;
  }
  if(p.highway==='service'||p.hillPromenade||p.hillMeasuredService)continue;
  readFaces(Float32Array.from(p.vertices),{way:p.way,highway:p.highway,kind:'road'},rows);
 }
 // No reconciliation beneath an actual distinct-level surface or its
 // approach footprint: leave the independent engineering of those grades
 // and structures untouched. Reject whole conflicting faces conservatively.
 const protectedIndex=makeIndex(protectedRows);
 const crossesProtected=r=>[...protectedIndex(r.b)].some(q=>polyArea(clip(r.t,q.t))>EPS);
 return {rows:rows.filter(r=>!crossesProtected(r)),crossesProtected};
}
function selectConflicts(land,rows,clearance){
 const query=makeIndex(rows),{vertices:v,indices:idx}=land;let maxBurial=0;
 for(let i=0;i<idx.length;i+=3){
  const g=[idx[i],idx[i+1],idx[i+2]].map(j=>[v[j*3],v[j*3+1],v[j*3+2]]);
  if(Math.abs(cross(...g))<EPS)continue;
  for(const r of query(box(g))){
   // Both planes are linear: the extrema of their height difference
   // occur at vertices of the exact footprint intersection.
   const p=clip(g,r.t);if(p.length<3||polyArea(p)<EPS)continue;
   const delta=Math.max(...p.map(q=>q[1]-height(r.t,q[0],q[2])));
   if(delta>clearance){r.selected=true;maxBurial=Math.max(maxBurial,delta);}
  }
 }
 return {selected:rows.filter(r=>r.selected),maxBurial};
}
function pointSegmentDistance(p,a,b){
 const dx=b[0]-a[0],dz=b[2]-a[2],l=dx*dx+dz*dz;
 const t=l?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[2]-a[2])*dz)/l)):0;
 return Math.hypot(p[0]-a[0]-t*dx,p[2]-a[2]-t*dz);
}
function faceDistance(a,b){
 if(clip(a,b).length>=3)return 0;
 let best=Infinity;
 for(const [p,t] of [[a,b],[b,a]])for(const q of p)for(let i=0;i<3;i++)best=Math.min(best,pointSegmentDistance(q,t[i],t[(i+1)%3]));
 return best;
}
export function selectRoadTerrainCuts(land,pieces,{clearance=.025,pavement=null}={}){
 const {rows,crossesProtected}=groundRoadFaces(pieces);
 const {selected:roads,maxBurial}=selectConflicts(land,rows,clearance);
 // On ordinary streets, reveal the existing curb, walkway and graded
 // shoulder rather than leaving an earth wall on the newly exposed road.
 // These are already emitted shared physical surfaces. Only bounded
 // neighbors of an actually conflicting road may be selected, and only
 // if the existing terrain obscures them as well.
 const ordinary=roads,nearRoad=makeIndex(ordinary),near=[],measured=[],site=CAMPUS_WALK_SITE_GROUND,siteBounds=[site.x0-5,site.z0-5,site.x0+(site.width-1)*site.spacing+5,site.z0+(site.height-1)*site.spacing+5],measuredPossible=rows.some(r=>overlap(r.b,siteBounds));let measuredRoadIndex=null;
 if(pavement&&(ordinary.length||measuredPossible))for(const kind of ['curb','sidewalk','verge']){
  const pavementRows=[];readFaces(pavement[kind]??[],{kind},pavementRows);
  const range=kind==='verge'?8.2:kind==='sidewalk'?5.0:.5;
  for(const r of pavementRows){
   const [x0,z0,x1,z1]=r.b,bounds=[x0-range,z0-range,x1+range,z1+range];
   const ordinaryNeighbor=ordinary.length&&[...nearRoad(bounds)].some(q=>faceDistance(r.t,q.t)<=range);
   // An independently observed public sidewalk can be buried even when
   // its adjoining ordinary road is not. Require measured support over
   // the existing face, plus an actual eligible same-level road nearby.
   // This is a source-confidence gate, not a city-wide terrain cut.
   const supported=measuredPossible&&kind==='sidewalk'&&overlap(r.b,siteBounds)&&r.t.every(v=>(campusWalkGround(v[0],v[2])?.w??0)>=.5)&&(campusWalkGround((r.t[0][0]+r.t[1][0]+r.t[2][0])/3,(r.t[0][2]+r.t[1][2]+r.t[2][2])/3)?.w??0)>.8;
   const measuredNeighbor=supported&&[...(measuredRoadIndex??=makeIndex(rows))(bounds)].some(q=>faceDistance(r.t,q.t)<=range);
   if((ordinaryNeighbor||measuredNeighbor)&&!crossesProtected(r)){if(ordinaryNeighbor)near.push(r);if(measuredNeighbor)measured.push(r);}
  }
 }
 const edge=near.length?selectConflicts(land,near,clearance):{selected:[],maxBurial:0};
 // The measured pavement plane is authoritative to a 5mm simulator
 // tolerance; exact footprint subtraction is shared by physics and view.
 const exposed=measured.length?selectConflicts(land,measured,.005):{selected:[],maxBurial:0};
 const edgeSelected=[...new Set([...edge.selected,...exposed.selected])];
 const selected=[...roads,...edgeSelected],vertices=new Float32Array(selected.length*9);
 for(let i=0;i<selected.length;i++)vertices.set(selected[i].t.flat(),i*9);
 return {vertices,maxBurial,edgeMaxBurial:Math.max(edge.maxBurial,exposed.maxBurial),triangles:selected.length,roadTriangles:roads.length,edgeTriangles:edgeSelected.length,measuredEdgeTriangles:exposed.selected.length,ways:new Set(roads.map(r=>r.way)).size};
}
export function createRoadTerrainClipper(cuts,{closeEdges=true}={}){
 if(!cuts?.vertices?.length)return land=>land;
 const v=cuts.vertices;let west=Infinity,east=-Infinity,north=Infinity,south=-Infinity;
 for(let i=0;i<v.length;i+=3){west=Math.min(west,v[i]);east=Math.max(east,v[i]);north=Math.min(north,v[i+2]);south=Math.max(south,v[i+2]);}
 return createPavementTerrainClipper({roadTerrainCuts:v},{west:west-.01,east:east+.01,north:north-.01,south:south+.01,onlyTypes:['roadTerrainCuts'],closeEdges,exposedClosure:true,preserveAllVertical:true,forceClip:true});
}
export function reconcileRoadTerrain(land,pieces,pavement=null){
 const cuts=selectRoadTerrainCuts(land,pieces,{pavement});
 return {land:createRoadTerrainClipper(cuts)(land),cuts};
}
