// CPU-only geographic QA. No runtime/controller integration or source interpolation.
// All coordinates are local projected metres; observation heights must already
// use the same vertical datum as the actual emitted mesh.
import {prepareGroundIndex,meshHeightNear} from '../../src/atlanta-physical-region.js';

const key=(x,z)=>x+','+z;
const percentile=(a,q)=>a.length?[...a].sort((a,b)=>a-b)[Math.floor(q*(a.length-1))]:null;
const summarize=a=>({n:a.length,medianSigned:percentile(a.map(p=>p.dy),.5),p90Absolute:percentile(a.map(p=>Math.abs(p.dy)),.9),maxAbsolute:percentile(a.map(p=>Math.abs(p.dy)),1),slopeResidualP90:percentile(a.map(p=>p.slopeResidual),.9)});
const index=m=>m?.indices?.length?prepareGroundIndex({...m},12):null;
function span(m,x,z){
 if(!m)return null;
 const low=meshHeightNear([m],x,z,-1e5,2e5),high=meshHeightNear([m],x,z,1e5,2e5);
 return low===null||high===null?null:{low,high};
}
const neighbors=(p,s)=>[[p.x+s,p.z],[p.x-s,p.z],[p.x,p.z+s],[p.x,p.z-s]];
function coherentClusters(rows,spacing,offset,minSamples,ratio){
 const byKey=new Map(rows.map(p=>[key(p.x,p.z),p])),visited=new Set(),output=[];
 for(const p of rows){
  if(Math.abs(p.dy)<=offset||visited.has(key(p.x,p.z)))continue;
  const sign=Math.sign(p.dy),stack=[p],cluster=[];visited.add(key(p.x,p.z));
  while(stack.length){
   const q=stack.pop();cluster.push(q);
   for(const [x,z] of neighbors(q,spacing)){
    const k=key(x,z),n=byKey.get(k);
    if(!visited.has(k)&&n?.kind===p.kind&&Math.sign(n.dy)===sign&&Math.abs(n.dy)>offset){visited.add(k);stack.push(n);}
   }
  }
  // Include immediately adjacent observed same-surface good points in the
  // denominator; unknown/nodata do not become successes or fabricated values.
  const fringe=new Set();
  for(const q of cluster)for(const [x,z] of neighbors(q,spacing)){
   const n=byKey.get(key(x,z));
   if(n?.kind===p.kind&&(Math.abs(n.dy)<=offset||Math.sign(n.dy)!==sign))fringe.add(key(x,z));
  }
  const fraction=cluster.length/(cluster.length+fringe.size);
  if(cluster.length>=minSamples&&fraction>=ratio)output.push({
   kind:p.kind,sign:sign>0?'high':'low',fraction,...summarize(cluster),
   bounds:[Math.min(...cluster.map(q=>q.x)),Math.min(...cluster.map(q=>q.z)),Math.max(...cluster.map(q=>q.x)),Math.max(...cluster.map(q=>q.z))],
   example:cluster.reduce((a,b)=>Math.abs(a.dy)>Math.abs(b.dy)?a:b)
  });
 }
 return output.sort((a,b)=>b.p90Absolute-a.p90Absolute);
}

/**
 * Report confidence; no passing claim for unknown surfaces. Expected surface
 * callback is optional independent mapped/photo-reviewed evidence, NOT a
 * deduction from whichever current mesh happens to exist. unreviewedRoad
 * masks junctions/elevated/otherwise unsupported road layers; do not merge
 * these with ordinary road samples. Land is measured at boundary pairs, but
 * land alone never qualifies as missing pavement's replacement.
 */
export function auditMeasuredPublicSurface({
 observations,road,walk,land,unreviewedRoad,physical,expectedSurface,
 spacing=2,interiorMargin=.24,offset=.35,maxSourceSlope=.2,
 layerTolerance=.04,physicalTolerance=.035,minClusterSamples=6,clusterRatio=.75,minStableFraction=.5
}){
 const meshes={road:index(road),walk:index(walk),land:index(land),unreviewed:index(unreviewedRoad)},contact=index(physical);
 const valid=new Map(),conflicts=new Set();let sourceInvalid=0;
 for(const [x,z,h] of observations??[]){
  if(![x,z,h].every(Number.isFinite)||h===-9999){sourceInvalid++;continue;}
  const k=key(x,z);
  if(valid.has(k)&&Math.abs(valid.get(k).h-h)>layerTolerance)conflicts.add(k);
  valid.set(k,{x,z,h});
 }
 for(const k of conflicts)valid.delete(k);
 const unsupported={noPavement:0,ambiguous:0,edge:0,sourceNeighborhood:0,sourceConflict:conflicts.size};
 function classify(x,z){
  const r=span(meshes.road,x,z),w=span(meshes.walk,x,z),u=span(meshes.unreviewed,x,z);
  if(u||(r&&w)||(r&&r.high-r.low>layerTolerance)||(w&&w.high-w.low>layerTolerance))return {reason:'ambiguous'};
  if(r||w)return {kind:r?'road':'walk',y:(r??w).high};
  return {reason:'noPavement'};
 }
 const accepted=new Map(),landOnly=new Map();let expectedMissing=0,physicalMismatch=0;
 for(const p of valid.values()){
  const {x,z,h}=p,k=classify(x,z),expected=expectedSurface?.(x,z);
  if(expected&&expected!==k.kind)expectedMissing++;
  if(k.reason){
   unsupported[k.reason]++;
   // Land boundary is used for comparison only; a road/walk never receives
   // confidence from land alone, and an ambiguous deck cannot become land.
   if(k.reason==='noPavement'){
    const l=span(meshes.land,x,z);
    if(l&&l.high-l.low<=layerTolerance)landOnly.set(key(x,z),{...p,kind:'land',y:l.high,dy:l.high-h});
   }
   continue;
  }
  if([[interiorMargin,0],[-interiorMargin,0],[0,interiorMargin],[0,-interiorMargin]].some(([dx,dz])=>classify(x+dx,z+dz).kind!==k.kind)){unsupported.edge++;continue;}
  const a={...p,kind:k.kind,y:k.y,dy:k.y-h};
  if(contact){
   const actual=meshHeightNear([contact],x,z,k.y,100);
   if(actual===null||Math.abs(actual-k.y)>physicalTolerance)physicalMismatch++;
  }
  accepted.set(key(x,z),a);
 }
 const stable=[];
 for(const p of accepted.values()){
  const ns=neighbors(p,spacing).map(([x,z])=>accepted.get(key(x,z))).filter(n=>n?.kind===p.kind);
  if(ns.length<2||!ns.some(n=>n.x!==p.x)||!ns.some(n=>n.z!==p.z)||ns.some(n=>Math.abs(n.h-p.h)/spacing>maxSourceSlope)){
   unsupported.sourceNeighborhood++;continue;
  }
  stable.push({...p,slopeResidual:Math.max(...ns.map(n=>Math.abs(n.dy-p.dy)/spacing))});
 }
 const boundaryPairs=[];
 const byKey=new Map(stable.map(p=>[key(p.x,p.z),p]));
 for(const p of stable)for(const [x,z] of neighbors(p,spacing)){
  const q=byKey.get(key(x,z))??landOnly.get(key(x,z));
  // Count road→walk and pavement→land exactly once. Exclude source grade
  // breaks and layer ambiguity; a 2m pair is diagnostic, not a curb survey.
  if(!q||(q.kind!=='land'&&!(p.kind==='road'&&q.kind==='walk'))||Math.abs(q.h-p.h)/spacing>maxSourceSlope)continue;
  boundaryPairs.push({from:p.kind,to:q.kind,x:p.x,z:p.z,otherX:x,otherZ:z,observedStep:p.h-q.h,modelStep:p.y-q.y,stepResidual:p.dy-q.dy});
 }
 const clusters=coherentClusters(stable,spacing,offset,minClusterSamples,clusterRatio);
 // Even a clean result is only for the screened support, never the whole
 // site or for an unobserved source/correctness/accessibility claim.
 const stableFraction=accepted.size?stable.length/accepted.size:0;
 const status=physicalMismatch||clusters.length?'finding':stable.length<minClusterSamples||stableFraction<minStableFraction||expectedMissing?'insufficient-support':'screened-no-coherent-offset';
 return {status,sourceInvalid,directObservations:valid.size,admitted:accepted.size,stable:stable.length,stableFraction,unsupported,expectedMissing,physicalCompared:contact!==null,physicalMismatch,road:summarize(stable.filter(p=>p.kind==='road')),walk:summarize(stable.filter(p=>p.kind==='walk')),clusters,boundaryPairs};
}
