// CPU/read-only source-overlap witness. Never selects an active terrain grid,
// modifies grade, or infers public land from a bare rendered triangle.
const key=(x,z)=>x+','+z;
const Q=(a,q)=>a.length?[...a].sort((a,b)=>a-b)[Math.floor((a.length-1)*q)]:null;
function stats(rows){
 const a=rows.map(p=>Math.abs(p.currentError)),b=rows.map(p=>Math.abs(p.alternateError));
 return {n:rows.length,currentMedian:Q(a,.5),currentP90:Q(a,.9),alternateMedian:Q(b,.5),alternateP90:Q(b,.9),worsened:rows.filter(p=>p.gain< -1e-6).length};
}
function agreement(a,b){
 return a?.source&&a.source===b?.source&&a.datum&&a.datum===b.datum&&a.semantics==='bare-ground'&&b.semantics==='bare-ground'&&
  ['verticalOrigin','spacing','allowance'].every(k=>Number.isFinite(a[k])&&a[k]===b[k])&&a.spacing>0&&a.allowance>=0;
}
function rawRows(g,{sourceTolerance,minPoints,maxSpread,rejected}){
 const map=new Map(),conflicts=new Set();
 for(const p of g.observations??[]){
  const {x,z,h,count,spread}=p;
  if(![x,z,h].every(Number.isFinite)||h===-9999){rejected.invalid++;continue;}
  // Some retained source grids document the minimum count for every valid
  // cell, rather than retaining each individual count. Missing quality
  // metadata is not evidence of support.
  const n=count??g.documentedMinimumPoints;
  if(!Number.isFinite(n)||n<minPoints||(spread!=null&&(!Number.isFinite(spread)||spread>maxSpread||spread<0))){rejected.sourceQuality++;continue;}
  const k=key(x,z);
  if(map.has(k)&&Math.abs(map.get(k).h-h)>sourceTolerance)conflicts.add(k);
  map.set(k,p);
 }
 for(const k of conflicts)map.delete(k);
 rejected.conflict+=conflicts.size;
 return map;
}
function clusters(rows,spacing,minClusterSamples){
 const byKey=new Map(rows.map(p=>[key(p.x,p.z),p])),seen=new Set(),out=[];
 for(const p of rows){
  if(seen.has(key(p.x,p.z)))continue;
  const queue=[p],group=[],sign=Math.sign(p.currentError);seen.add(key(p.x,p.z));
  while(queue.length){
   const q=queue.pop();group.push(q);
   for(const [dx,dz] of [[spacing,0],[-spacing,0],[0,spacing],[0,-spacing]]){
    const k=key(q.x+dx,q.z+dz),n=byKey.get(k);
    if(n&&Math.sign(n.currentError)===sign&&!seen.has(k)){seen.add(k);queue.push(n);}
   }
  }
  const xs=group.map(p=>p.x),zs=group.map(p=>p.z);
  if(group.length<minClusterSamples||Math.max(...xs)===Math.min(...xs)||Math.max(...zs)===Math.min(...zs))continue;
  out.push({...stats(group),sign:sign>0?'high':'low',bounds:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],largestGain:group.reduce((a,b)=>a.gain>b.gain?a:b)});
 }
 return out.sort((a,b)=>b.largestGain.gain-a.largestGain.gain);
}
/**
 * Inputs use direct absolute height rows and explicit, identical source
 * dataset, datum, local origin, spacing and intended target allowance.
 * screenBareLand must inspect actual emitted geometry. publicBareLand must
 * independently confirm an ordinary public bare-land surface; an unknown
 * context stays exploratory even if the numeric witness is convincing.
 *
 * activeAt and alternateAt are read-only field evaluations, never a request
 * to install either field. emittedAt independently samples emitted land.
 */
export function auditGroundOverlap({
 first,second,screenBareLand,publicBareLand,emittedAt,activeAt,alternateAt,
 sourceTolerance=.06,minPoints=4,maxSpread=.4,activeTolerance=.04,targetTolerance=.12,minGain=.25,minClusterSamples=4
}){
 const rejected={invalid:0,sourceQuality:0,conflict:0,missing:0,unmatchedSecond:0,disagreement:0,geometry:0,fieldMissing:0,activeMismatch:0,publicContext:0};
 if(!agreement(first,second))return {status:'incompatible-source-semantics',rejected,metrics:stats([]),publicClusters:[],exploratoryClusters:[]};
 const quality={sourceTolerance,minPoints,maxSpread,rejected},a=rawRows(first,quality),b=rawRows(second,quality),rows=[];
 for(const [k,p] of a){
  const q=b.get(k),{x,z}=p;
  if(!q){rejected.missing++;continue;}
  if(Math.abs(p.h-q.h)>sourceTolerance+1e-9){rejected.disagreement++;continue;}
  if(screenBareLand?.(x,z)!==true){rejected.geometry++;continue;}
  const emitted=emittedAt?.(x,z),active=activeAt?.(x,z),alternate=alternateAt?.(x,z);
  if(![emitted,active,alternate].every(Number.isFinite)){rejected.fieldMissing++;continue;}
  if(Math.abs(emitted-active)>activeTolerance){rejected.activeMismatch++;continue;}
  // Both direct measurements agree within the declared tolerance. Do not
  // average them: compare to the active source target AND confirm the other.
  const target=p.h-first.verticalOrigin-first.allowance,otherTarget=q.h-second.verticalOrigin-second.allowance;
  const currentError=emitted-target,alternateError=alternate-target,gain=Math.abs(currentError)-Math.abs(alternateError),
   publicConfirmed=publicBareLand?.(x,z)===true;
  if(!publicConfirmed)rejected.publicContext++;
  rows.push({x,z,target,otherTarget,currentError,alternateError,gain,publicConfirmed,
   strong:gain>minGain&&Math.abs(alternateError)<=targetTolerance&&Math.abs(alternate-otherTarget)<=targetTolerance});
 }
 for(const k of b.keys())if(!a.has(k))rejected.unmatchedSecond++;
 const strong=rows.filter(p=>p.strong),publicClusters=clusters(strong.filter(p=>p.publicConfirmed),first.spacing,minClusterSamples),
 exploratoryClusters=clusters(strong.filter(p=>!p.publicConfirmed),first.spacing,minClusterSamples);
 const status=publicClusters.length?'public-overlap-witness':exploratoryClusters.length?'public-context-unverified':rows.length<minClusterSamples?'insufficient-support':'screened-no-coherent-witness';
 return {status,rejected,metrics:stats(rows),publicClusters,exploratoryClusters};
}
