// Synthetic-only offline geometry prototype. NOT an Atlanta world patch and
// never imported by the game. All source heights/curb offsets below are
// deliberately generated fixture truth, not observed public street data.
import {createHash} from 'node:crypto';
import {auditMeasuredJunctionComponent,auditSourceTriangleCoverage,createDirectSourceTriangles} from './audit-junction-source-area.mjs';
const H=(x,z)=>300+.02*x+.012*z,half=3.15,J=4,outerWalk=6,outerLand=7,end=12,walkRise=.12;
const eps=1e-8,key=p=>p[0].toFixed(8)+','+p[2].toFixed(8);
const xyz=v=>{const out=[];for(let i=0;i<v.length;i+=3)out.push(v.slice(i,i+3));return out;};
const edgeKey=(a,b)=>[key(a),key(b)].sort().join('|');
const cross=(a,b,c)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
const hash=rows=>createHash('sha256').update(JSON.stringify(rows)).digest('hex');
const matrixHash=ms=>{const h=createHash('sha256');for(const m of ms)for(const a of [m.vertices,m.indices])h.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));return h.digest('hex');};
function offset(layer){return layer==='road'?0:walkRise;}

// Native sample centres on a fractional local lattice. The two synthetic
// native blocks share global row/column identities; no region-centre anchoring.
export function makeSyntheticNativeSources({hole=false,interiorRipple=false}={}){
 const x0=-16.5,z0=-16.5,blocks=[[],[]],spacing=1;
 for(let i=0;i<34;i++)for(let j=0;j<34;j++){
  const x=x0+i,z=z0+j;
  if(hole&&x===.5&&z===.5)continue;
  const h=H(x,z)+(interiorRipple&&x===1.5&&z===1.5?.10:0);
  blocks[i<17?0:1].push({i,j,x,z,h});
 }
 const rows=blocks.flat().sort((a,b)=>a.i-b.i||a.j-b.j);
 const sources=Object.fromEntries(['road','walk','land'].map(layer=>[layer,createDirectSourceTriangles({x0,z0,spacing,observations:rows.map(p=>[p.x,p.z,p.h-300+offset(layer)])})]));
 return {sources,metadata:{synthetic:true,verticalDatum:'fixture NAVD88 metre convention',verticalOrigin:300,x0,z0,spacing,blocks:blocks.map(a=>a.length),declaredFixtureWalkRise:walkRise}};
}
function existingY(layer,x,z,terminalError=0){
 // Deliberate old-world smooth error in synthetic fixture; terminal values
 // at |x| or |z|=12 match the true source exactly unless test perturbs them.
 return H(x,z)-300+offset(layer)+.6*Math.max(0,1-Math.max(Math.abs(x),Math.abs(z))/end)+(layer==='road'&&x===-end?terminalError:0);
}
function point(layer,x,z,error){return [x,existingY(layer,x,z,error),z];}
function rect(layer,x0,z0,x1,z1,error){
 const a=point(layer,x0,z0,error),b=point(layer,x0,z1,error),c=point(layer,x1,z0,error),d=point(layer,x1,z1,error);
 return [...a,...b,...c,...c,...b,...d];
}
function endpoints(vertices){return [[vertices.slice(0,3),vertices.slice(3,6)],[vertices.slice(6,9),vertices.slice(15,18)]];}
function section(d,s,layer,err){
 const c=[d[0]*s,d[1]*s],left=[d[1],-d[0]];
 return [-half,half].map(w=>point(layer,c[0]+left[0]*w,c[1]+left[1]*w,err));
}
export function makeSyntheticOrdinaryComponent({terminalError=0,protectedArm=false}={}){
 const dirs=[[0,-1],[1,0],[0,1],[-1,0]],arms=[],terminalSets={road:{},walk:{},land:{}};
 const curbEdges=[];
 for(let i=0;i<4;i++){
  const d=dirs[i],id='synthetic-arm-'+i,pieces=[];
  for(let s=J;s<end;s++){
   const [a,b]=section(d,s,'road',terminalError),[c,e]=section(d,s+1,'road',terminalError);
   pieces.push({roadId:id,station:s-J,length:1,width:2*half,layer:protectedArm&&i===0?1:0,vertices:[...a,...b,...c,...c,...b,...e]});
   curbEdges.push([a,c],[b,e]);
  }
  const mouth=section(d,J,'road',terminalError),terminal=section(d,end,'road',terminalError);terminalSets.road[id]=terminal;
  arms.push({id,pieces,mouth});
 }
 const boundary=[[-J,-J],[-half,-J],[half,-J],[J,-J],[J,-half],[J,half],[J,J],[half,J],[-half,J],[-J,J],[-J,half],[-J,-half]].map(([x,z])=>point('road',x,z,terminalError));
 const center=point('road',0,0,terminalError),junction=[],mouthKeys=new Set(arms.map(a=>edgeKey(...a.mouth)));
 for(let i=0;i<boundary.length;i++){const a=boundary[i],b=boundary[(i+1)%boundary.length];junction.push(...center,...b,...a);if(!mouthKeys.has(edgeKey(a,b)))curbEdges.push([a,b]);}
 // Four disjoint quadrants. Rectangular sidewalk components share arm and
 // corner edge vertices; outer synthetic bare land is flush with the walk.
 const walk=[],land=[],grid=[half,J,5,outerWalk,outerLand,8,9,10,11,end];
 for(const sx of [-1,1])for(const sz of [-1,1])for(let i=1;i<grid.length;i++)for(let j=1;j<grid.length;j++){
  const a=grid[i-1],b=grid[i],c=grid[j-1],d=grid[j],mx=(a+b)/2,mz=(c+d)/2;
  const isWalk=(mx>=half&&mx<=outerWalk&&mz>=J)||(mx>=outerWalk&&mz>=half&&mz<=outerWalk)||(mx>=J&&mx<=outerWalk&&mz>=half&&mz<=J),
   isLand=(mx>=outerWalk&&mx<=outerLand&&mz>=outerWalk)||(mx>=outerLand&&mz>=outerWalk&&mz<=outerLand);
  const layer=isWalk?'walk':isLand?'land':null;if(!layer)continue;
  const x0=Math.min(sx*a,sx*b),x1=Math.max(sx*a,sx*b),z0=Math.min(sz*c,sz*d),z1=Math.max(sz*c,sz*d);
  (isWalk?walk:land).push(...rect(layer,x0,z0,x1,z1,terminalError));
  // Every subdivided shared outer cross-section has explicit inventory.
  if(b===end){const x=sx*end;terminalSets[layer]['x:'+sx+':'+z0+':'+z1]=[point(layer,x,z0,terminalError),point(layer,x,z1,terminalError)];}
  if(d===end){const z=sz*end;terminalSets[layer]['z:'+sz+':'+x0+':'+x1]=[point(layer,x0,z,terminalError),point(layer,x1,z,terminalError)];}
 }
 return {arms,junction,walk,land,curbEdges,terminalSets,metadata:{synthetic:true}};
}
function sourceHeight(source,p){
 const vals=[];
 for(const t of source.within([p])){
  const [a,b,c]=t,den=cross(a,b,c),u=cross(p,b,c)/den,v=cross(a,p,c)/den,w=1-u-v;
  if(Math.min(u,v,w)<-eps)continue;
  vals.push(u*a[1]+v*b[1]+w*c[1]);
 }
 if(!vals.length||Math.max(...vals)-Math.min(...vals)>1e-6)throw Error('unsupported-or-conflicting-native-field');
 return vals[0];
}
function geometryPlanHash(component){
 return hash([component.junction,...component.arms.flatMap(a=>a.pieces.map(p=>p.vertices)),component.walk,component.land].map(v=>v.filter((_,i)=>i%3!==1)));
}
export function fitSyntheticOrdinaryComponent(component,native){
 if(!component.metadata?.synthetic||!native.metadata?.synthetic)throw Error('fixture-only');
 if(component.arms.some(a=>a.pieces.some(p=>p.layer!==0||p.structure||p.tunnel)))return {eligible:false,reason:'protected-layer'};
 const oldParts={road:{junction:component.junction,...Object.fromEntries(component.arms.map(a=>[a.id,a.pieces.flatMap(p=>p.vertices)]))},walk:{walk:component.walk},land:{land:component.land}};
 const gates=Object.fromEntries(Object.entries(oldParts).map(([layer,parts])=>[layer,auditMeasuredJunctionComponent({source:native.sources[layer],parts,terminals:component.terminalSets[layer]})]));
 if(Object.values(gates).some(g=>!g.eligible))return {eligible:false,reason:'source-or-terminal-gate',gates};
 const registries={road:new Map(),walk:new Map(),land:new Map()},fixed={road:new Map(),walk:new Map(),land:new Map()};
 for(const layer of Object.keys(fixed))for(const segment of Object.values(component.terminalSets[layer]))for(const p of segment){
  const k=key(p),prior=fixed[layer].get(k);if(prior!==undefined&&Math.abs(prior-p[1])>eps)throw Error('conflicting-fixed-terminal');
  fixed[layer].set(k,p[1]);
 }
 function fittedPoint(layer,p){
  const k=key(p),reg=registries[layer];
  if(!reg.has(k))reg.set(k,fixed[layer].get(k)??sourceHeight(native.sources[layer],p));
  return [p[0],reg.get(k),p[2]];
 }
 const fit=(layer,v)=>xyz(v).flatMap(p=>fittedPoint(layer,p));
 const junction=fit('road',component.junction),walk=fit('walk',component.walk),land=fit('land',component.land),
 arms=component.arms.map(a=>({...a,mouth:a.mouth.map(p=>fittedPoint('road',p)),pieces:a.pieces.map(p=>({...p,vertices:fit('road',p.vertices)}))}));
 const curb=[],roadKeys=new Set(xyz([...junction,...arms.flatMap(a=>a.pieces.flatMap(p=>p.vertices))]).map(p=>JSON.stringify(p))),walkKeys=new Set(xyz(walk).map(p=>JSON.stringify(p)));let unmatchedCurbEdges=0;
 for(const [a,b] of component.curbEdges){
  const lo=[fittedPoint('road',a),fittedPoint('road',b)],hi=[fittedPoint('walk',a),fittedPoint('walk',b)];
  if(lo.some(p=>!roadKeys.has(JSON.stringify(p)))||hi.some(p=>!walkKeys.has(JSON.stringify(p))))unmatchedCurbEdges++;
  curb.push(...lo[0],...lo[1],...hi[0],...hi[0],...lo[1],...hi[1]);
 }
 const transformed={junction,arms,walk,land};
 const sharedMouths=arms.filter(a=>{const first=endpoints(a.pieces[0].vertices)[0];return first.every(p=>a.mouth.some(q=>JSON.stringify(p)===JSON.stringify(q))&&xyz(junction).some(q=>JSON.stringify(p)===JSON.stringify(q)));}).length;
 const topResults={road:auditSourceTriangleCoverage([...junction,...arms.flatMap(a=>a.pieces.flatMap(p=>p.vertices))],native.sources.road),walk:auditSourceTriangleCoverage(walk,native.sources.walk),land:auditSourceTriangleCoverage(land,native.sources.land)};
 const maxTargetError=Math.max(...Object.values(topResults).map(r=>r.maxAbsoluteError??Infinity)),planUnchanged=geometryPlanHash(component)===geometryPlanHash(transformed),
 oldRoadMeanError=Object.values(gates.road.partResults).reduce((sum,p)=>sum+p.meanSignedError*p.totalArea,0)/Object.values(gates.road.partResults).reduce((sum,p)=>sum+p.totalArea,0);
 if(Object.values(topResults).some(r=>!r.fullSupport)||maxTargetError>.06)return {eligible:false,reason:'resolved-geometry-residual',gates,topResults,maxTargetError};
 if(sharedMouths!==4||unmatchedCurbEdges||!planUnchanged)return {eligible:false,reason:'shared-edge-or-plan',sharedMouths,unmatchedCurbEdges,planUnchanged};
 return {eligible:true,...transformed,curb,sharedMouths,unmatchedCurbEdges,planUnchanged,maxTargetError,oldRoadMeanError,gates,topResults,patchHash:hash([junction,arms,walk,curb,land])};
}
// Two independently clipped region views from the identical world-anchored
// patch. Clipping in world coordinates preserves each original 3D plane.
function clipMesh(v,bounds){
 const [x0,z0,x1,z1]=bounds,planes=[p=>p[0]-x0,p=>x1-p[0],p=>p[2]-z0,p=>z1-p[2]],out=[];
 const triangleArea=(a,b,c)=>{const u=b.map((v,i)=>v-a[i]),w=c.map((v,i)=>v-a[i]);return Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]);};
 for(let i=0;i<v.length;i+=9){
  let p=xyz(v.slice(i,i+9));
  for(const f of planes){const input=p;p=[];for(let j=0;j<input.length;j++){const a=input[j],b=input[(j+1)%input.length],d=f(a),e=f(b),inside=d>=0,next=e>=0;if(inside)p.push(a);if(inside!==next){const t=d/(d-e);p.push(a.map((v,k)=>v+(b[k]-v)*t));}}}
  for(let j=1;j<p.length-1;j++)if(triangleArea(p[0],p[j],p[j+1])>eps)out.push(...p[0],...p[j],...p[j+1]);
 }
 return {vertices:Float32Array.from(out),indices:Uint32Array.from({length:out.length/3},(_,i)=>i)};
}
export function syntheticRegionView(fitted,[cx,cz],radius){
 if(!fitted.eligible)throw Error('ineligible-fixture');
 const b=[cx-radius,cz-radius,cx+radius,cz+radius],road=[...fitted.junction,...fitted.arms.flatMap(a=>a.pieces.flatMap(p=>p.vertices))],
 ground=[road,fitted.walk,fitted.curb,fitted.land].map(v=>clipMesh(v,b)).filter(m=>m.indices.length),
 colliderGround=ground.map(m=>({vertices:new Float32Array(m.vertices),indices:new Uint32Array(m.indices)}));
 return {bounds:b,ground,obstacles:[],colliderGround,colliderObstacles:[],visualHash:matrixHash(ground),collisionHash:matrixHash(colliderGround),patchHash:fitted.patchHash};
}
