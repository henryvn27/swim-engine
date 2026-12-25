// Public mapped rail *scenery* pilot. No railroad network graph, actual
// freight assignment, operations, real-time tracking or access geometry.
import * as THREE from 'three';
import {scenicRailMaterial,appendScenicRailUV} from './atlanta-rail-material.js';
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const finite=p=>Array.isArray(p)&&p.length>=2&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
const present=v=>v!==undefined&&v!==null&&v!==''&&v!=='no'&&v!=='0';
export function classifyRailVisual(feature){
 const tags=feature?.tags??{},type=tags.railway;
 if(feature?.geometryType!=='line'||!['rail','subway','tram','light_rail'].includes(type)||!Array.isArray(feature.points)||feature.points.length<2||!feature.points.every(finite))return null;
 const layer=Number(tags.layer??0),visibility=present(tags.tunnel)||layer<0||tags.location==='underground'?'hidden':present(tags.bridge)||layer>0?'elevated':'surface';
 const category=type==='rail'?'conventional':type==='subway'?'metro':'light-rail';
 // OSM ordinary rail does not establish freight-only ownership, service,
 // operation or physical usability. Missing tags stay unknown.
 const freightIllustration=category==='conventional'&&visibility==='surface'&&(!tags.service||tags.service==='main')&&!['industrial','military','tourism','test'].includes(tags.usage)&&!['private','no'].includes(tags.access);
 return {category,visibility,freightIllustration};
}
function distanceToSegment(p,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/l)):0;return d(p,mix(a,b,t));}
export function visibleMappedRail(features,{cx=0,cz=0,radius=760}={}){
 const seen=new Set(),out=[];for(const f of features??[]){const info=classifyRailVisual(f);if(!info||info.visibility==='hidden'||seen.has(String(f.id)))continue;const near=f.points.some((b,i)=>i>0&&distanceToSegment([cx,cz],f.points[i-1],b)<radius);if(!near)continue;seen.add(String(f.id));out.push({feature:f,...info});}return out;
}
function subdivide(points,spacing=6){const out=[points[0]];for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],length=d(a,b);if(length<.01)continue;const n=Math.ceil(length/spacing);for(let j=1;j<=n;j++)out.push(mix(a,b,j/n));}return out;}
function visualClear(a,b,isClear){const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<.01)return false;const nx=dz/len,nz=-dx/len;return [a,mix(a,b,.5),b].every(p=>[-2.1,0,2.1].every(o=>isClear(p[0]+nx*o,p[1]+nz*o)));}
function ribbon(vertices,a,b,offset,width,groundAt,raise){const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<.01)return false;const nx=dz/len,nz=-dx/len;
 const p=(v,side)=>{const x=v[0]+nx*(offset+width*side/2),z=v[1]+nz*(offset+width*side/2),y=groundAt(x,z);return Number.isFinite(y)?[x,y+raise,z]:null;};
 const aa=p(a,-1),ab=p(a,1),ba=p(b,-1),bb=p(b,1);if(!aa||!ab||!ba||!bb)return false;vertices.push(...aa,...ba,...bb,...aa,...bb,...ab);return true;}
// Decorative edges of two adjacent accepted segments share the same mapped
// bend. No route/track centerline, eligible segment, or terrain is changed.
// The small-angle limit is the existing scenic train path turn guard.
const normal=(a,b)=>{const l=d(a,b);return [(b[1]-a[1])/l,(a[0]-b[0])/l];};
const ribbonSpecs=[[0,3.6,.045],[-.72,.09,.105],[.72,.09,.105]];
const signedArea=(a,b,c)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
// Check old and proposed whole ribbon triangles, not just the join vertices.
// Sample spacing/tolerance are visual game geometry limits, not survey or
// railroad engineering criteria. The caller owns the existing clearance.
function supportedRibbon(v,raise,groundAt,isClear,original=v){
 for(let i=0;i<v.length;i+=9){
  const a=v.slice(i,i+3),b=v.slice(i+3,i+6),c=v.slice(i+6,i+9),old=original.slice(i,i+9);
  if(signedArea(a,b,c)*signedArea(old.slice(0,3),old.slice(3,6),old.slice(6,9))<=0)return false;
  const len=(p,q)=>Math.hypot(p[0]-q[0],p[2]-q[2]),n=Math.max(1,Math.ceil(Math.max(len(a,b),len(b,c),len(c,a))/.25));
  for(let u=0;u<=n;u++)for(let w=0;w<=n-u;w++){
   const q=a.map((x,j)=>(x*u+b[j]*w+c[j]*(n-u-w))/n),h=groundAt(q[0],q[2]);
   if(!isClear(q[0],q[2])||!Number.isFinite(h)||Math.abs(q[1]-h-raise)>.08)return false;
  }
 }
 return true;
}
function joinRibbonSegments(left,right,groundAt,isClear){
 // Never bridge a skipped, clipped, budget-truncated or separate feature.
 if(left.index+1!==right.index||left.b!==right.a)return;
 const u=normal(left.a,left.b),v=normal(right.a,right.b),cos=u[0]*v[0]+u[1]*v[1];
 if(cos>=1-1e-10||cos<.92)return;
 const m=[(u[0]+v[0])/(1+cos),(u[1]+v[1])/(1+cos)];
 // Keep the very small miter within the old +/-2.1m scenic guard. Very
 // short source edges cannot safely own an angled full-width cross-section.
 const shift=1.8*Math.max(d(m,u),d(m,v));
 if(Math.hypot(...m)*1.8>2.1||Math.min(d(left.a,left.b),d(right.a,right.b))<Math.max(.5,4*shift))return;
 const proposed=[left.ribbons.map(v=>v.slice()),right.ribbons.map(v=>v.slice())];
 for(const [k,[offset,width,raise]] of ribbonSpecs.entries()){
  const section=side=>{const o=offset+width*side/2,x=left.b[0]+m[0]*o,z=left.b[1]+m[1]*o,h=groundAt(x,z);return Number.isFinite(h)?[x,h+raise,z]:null;};
  const lo=section(-1),hi=section(1);if(!lo||!hi)return;
  proposed[0][k].splice(3,3,...lo);
  for(const i of [2,4])proposed[0][k].splice(i*3,3,...hi);
  for(const i of [0,3])proposed[1][k].splice(i*3,3,...lo);
  proposed[1][k].splice(15,3,...hi);
  for(const [j,old] of [left.ribbons[k],right.ribbons[k]].entries())
   if(!supportedRibbon(old,raise,groundAt,isClear)||!supportedRibbon(proposed[j][k],raise,groundAt,isClear,old))return;
 }
 left.ribbons=proposed[0];right.ribbons=proposed[1];
}
// `isVisualGroundClear` belongs to the synthetic scene (e.g. paved road
// footprint/terrain verification). Never infer crossing/bridge clearance.
export function createMappedRailScenery(features,{cx=0,cz=0,radius=760,groundAt,isVisualGroundClear=()=>false,maxSegments=5000}={}){
 if(typeof groundAt!=='function')throw new TypeError('groundAt required');const group=new THREE.Group(),bed=[],rails=[],bedUV=[],railUV=[],stats={mapped:0,rendered:0,hiddenOrUnresolved:0,segments:0};
 for(const item of visibleMappedRail(features,{cx,cz,radius})){stats.mapped++;if(item.visibility!=='surface'){stats.hiddenOrUnresolved++;continue;}
  const pts=subdivide(item.feature.points),before=stats.segments,accepted=[];let station=0;
  for(let i=1;i<pts.length&&stats.segments<maxSegments;i++){
   const a=pts[i-1],b=pts[i],mid=mix(a,b,.5),s0=station;station+=d(a,b);if(distanceToSegment([cx,cz],a,b)>radius||!visualClear(a,b,isVisualGroundClear))continue;
   const heights=[a,mid,b].map(p=>groundAt(...p));if(!heights.every(Number.isFinite)||Math.max(...heights)-Math.min(...heights)>2.5)continue;
   // Broad conventional scenic ribbon; not a surveyed rail cross-section.
   const ribbons=ribbonSpecs.map(()=>[]);
   if(ribbonSpecs.every(([offset,width,raise],k)=>ribbon(ribbons[k],a,b,offset,width,groundAt,raise))){accepted.push({a,b,index:i,ribbons,s0,s1:station});stats.segments++;}
  }
  for(let i=1;i<accepted.length;i++)if(d(accepted[i].a,[cx,cz])+2.1<radius)joinRibbonSegments(accepted[i-1],accepted[i],groundAt,isVisualGroundClear);
  for(const {ribbons,s0,s1} of accepted){bed.push(...ribbons[0]);rails.push(...ribbons[1],...ribbons[2]);appendScenicRailUV(bedUV,s0,s1);appendScenicRailUV(railUV,s0,s1);appendScenicRailUV(railUV,s0,s1);}
  if(stats.segments>before)stats.rendered++;else stats.hiddenOrUnresolved++;
 }
 for(const [name,vertices,uv,material] of [['rail-bed',bed,bedUV,'bed'],['rail-lines',rails,railUV,'steel']])if(vertices.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();const mesh=new THREE.Mesh(g,scenicRailMaterial(material));mesh.name=name;group.add(mesh);}
 group.name='Public mapped rail exterior scenery pilot';group.userData={illustrative:true,stats};return{group,stats};
}
function pathData(points,groundAt){const stations=[0],samples=[];for(let i=0;i<points.length;i++){const [x,z]=points[i],y=groundAt(x,z);if(!Number.isFinite(y))return null;samples.push([x,y+.105,z]);if(i)stations.push(stations[i-1]+d(points[i-1],points[i]));}return{samples,stations,length:stations.at(-1)};}
// A bounded decorative run along one contiguous visible line in the game,
// not a route graph or real-world operating schedule. No train assignment
// unless the caller explicitly proves the modeled scene's clear ground.
function illustrativeSurfacePaths(features,eligible,{cx=0,cz=0,radius=760,groundAt,isVisualGroundClear=()=>false,minLength=180,limit=4}={}){
 if(typeof groundAt!=='function')throw new TypeError('groundAt required');const out=[];
 for(const item of visibleMappedRail(features,{cx,cz,radius})){
  if(!eligible(item))continue;const pts=subdivide(item.feature.points,5);let span=[];
  function flush(){if(span.length>1){const path=pathData(span,groundAt);if(path&&path.length>=minLength)out.push({...path,fictional:true});}span=[];}
  for(const p of pts){const y=groundAt(...p),inside=d(p,[cx,cz])<=radius,previous=span.at(-1);
   if(!inside||!Number.isFinite(y)||!isVisualGroundClear(...p)||previous&&!visualClear(previous,p,isVisualGroundClear)){flush();continue;}
   if(previous&&Math.abs(y-groundAt(...previous))>1.6)flush();
   // Reject abrupt corners in this preview rather than make the long graphic
   // car bodies visibly cut through adjacent scenery.
   const before=span.at(-2);if(before&&previous){const u=[previous[0]-before[0],previous[1]-before[1]],v=[p[0]-previous[0],p[1]-previous[1]],cos=(u[0]*v[0]+u[1]*v[1])/(Math.hypot(...u)*Math.hypot(...v));if(cos<.92)flush();}
   span.push(p);
  }flush();
 }
 return out.sort((a,b)=>b.length-a.length).slice(0,limit);
}
export function illustrativeFreightPaths(features,options){return illustrativeSurfacePaths(features,item=>item.freightIllustration,options);}
export function illustrativeMetroPaths(features,options){
 return illustrativeSurfacePaths(features,item=>{
  const tags=item.feature.tags??{};
  return item.category==='metro'&&item.visibility==='surface'&&(!tags.service||tags.service==='main')&&!['private','no'].includes(tags.access)&&!['industrial','military','tourism','test'].includes(tags.usage);
 },options);
}
function sample(path,s){const a=path.stations;let lo=0,hi=a.length-1;while(lo+1<hi){const i=(lo+hi)>>>1;if(a[i]<=s)lo=i;else hi=i;}const t=(s-a[lo])/Math.max(.0001,a[lo+1]-a[lo]),p=path.samples[lo],q=path.samples[lo+1];return p.map((v,i)=>v+(q[i]-v)*t);}
// Non-repeating, simulated movement only. The caller must start/end offscreen
// or remain in a dedicated preview. No wrapping/teleports, hidden route choice,
// or collision ownership on a real-world mapped rail feature.
export function placeIllustrativeFreight(consist,path,frontDistance){
 if(!path?.fictional||!Number.isFinite(frontDistance)||frontDistance<consist.length||frontDistance>path.length)return false;
 for(const unit of consist.units){const center=frontDistance-unit.offset,pa=sample(path,center-unit.length*.40),pb=sample(path,center+unit.length*.40),p=sample(path,center);unit.model.position.set(...p);unit.model.rotation.order='YXZ';unit.model.rotation.y=Math.atan2(pb[0]-pa[0],pb[2]-pa[2]);unit.model.rotation.x=-Math.atan2(pb[1]-pa[1],Math.hypot(pb[0]-pa[0],pb[2]-pa[2]));}
 return true;
}
