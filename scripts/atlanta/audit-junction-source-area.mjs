// Offline CPU QA only: exact planar support area, independent of terrain/road
// generation. No extrapolation, grade edits, physics, sensor or route inputs.
const eps=1e-9;
const cross=(a,b,c)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
function area(p){let a=0;for(let i=1;i<p.length-1;i++)a+=cross(p[0],p[i],p[i+1]);return Math.abs(a)/2;}
function height(t,x,z){
 const [a,b,c]=t,den=cross(a,b,c),q=[x,0,z],u=cross(q,b,c)/den,v=cross(a,q,c)/den;
 return u*a[1]+v*b[1]+(1-u-v)*c[1];
}
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
function clipPolygon(poly,t){
 let out=poly;const wind=Math.sign(cross(...t));
 for(let k=0;k<3&&out.length;k++){
  const a=t[k],b=t[(k+1)%3],input=out;out=[];
  for(let i=0;i<input.length;i++){
   const p=input[i],q=input[(i+1)%input.length],d=wind*cross(a,b,p),e=wind*cross(a,b,q);
   const inside=d>=-eps,nextInside=e>=-eps;
   if(inside)out.push(p);
   if(inside!==nextInside)out.push(mix(p,q,d/(d-e)));
  }
 }
 return out;
}
function clipSegment(a,b,t){
 let lo=0,hi=1;const wind=Math.sign(cross(...t));
 for(let k=0;k<3;k++){
  const p=t[k],q=t[(k+1)%3],d=wind*cross(p,q,a),e=wind*cross(p,q,b);
  if(d< -eps&&e< -eps)return null;
  if(d< -eps)lo=Math.max(lo,d/(d-e));
  if(e< -eps)hi=Math.min(hi,d/(d-e));
  if(hi<lo)return null;
 }
 return [lo,hi];
}
const slope=t=>Math.hypot(height(t,t[0][0]+1,t[0][2])-t[0][1],height(t,t[0][0],t[0][2]+1)-t[0][1]);

/** Direct projected grid samples [x,z,y] in metres, same vertical datum.
 * Four-corner interpolation is never used: a selected triangle requires all
 * its own three observed vertices and a same-level plausibility gate. */
export function createDirectSourceTriangles({observations,x0,z0,spacing=2,maxSourceSlope=.2,conflictTolerance=.04}){
 if(!Number.isFinite(x0)||!Number.isFinite(z0)||!Number.isFinite(spacing)||spacing<=0)throw Error('invalid-source-grid');
 const observed=new Map(),conflicts=new Set(),cache=new Map(),key=(i,j)=>i+','+j;
 let invalid=0;
 for(const [x,z,h] of observations??[]){
  const i=Math.round((x-x0)/spacing),j=Math.round((z-z0)/spacing);
  if(![x,z,h].every(Number.isFinite)||h===-9999||Math.hypot(x-(x0+i*spacing),z-(z0+j*spacing))>1e-6){invalid++;continue;}
  const k=key(i,j);
  if(observed.has(k)&&Math.abs(observed.get(k)[1]-h)>conflictTolerance)conflicts.add(k);
  observed.set(k,[x,h,z]);
 }
 for(const k of conflicts)observed.delete(k);
 function cell(i,j){
  const k=key(i,j);if(cache.has(k))return cache.get(k);
  const a=observed.get(k),b=observed.get(key(i+1,j)),c=observed.get(key(i,j+1)),d=observed.get(key(i+1,j+1));
  const out=[[a,b,c],[b,d,c]].filter(t=>t.every(Boolean)&&slope(t)<=maxSourceSlope);
  cache.set(k,out);return out;
 }
 function* within(points){
  const loX=Math.min(...points.map(p=>p[0])),hiX=Math.max(...points.map(p=>p[0])),
   loZ=Math.min(...points.map(p=>p[2])),hiZ=Math.max(...points.map(p=>p[2]));
  // Include both sides when a terminal falls exactly on a grid edge.
  const i0=Math.floor((loX-x0-eps)/spacing),i1=Math.floor((hiX-x0+eps)/spacing),
   j0=Math.floor((loZ-z0-eps)/spacing),j1=Math.floor((hiZ-z0+eps)/spacing);
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++)yield* cell(i,j);
 }
 return {within,observed:observed.size,invalid,conflicts:conflicts.size,spacing};
}
const triples=vertices=>{
 if(!vertices||vertices.length%9!==0)throw Error('invalid-triangle-soup');
 return vertices;
};

/** Exact projected area of the actual triangle soup intersected with
 * non-overlapping supported source triangles. Both surfaces are affine on
 * each resulting polygon, so the maximum signed error is at its vertices. */
export function auditSourceTriangleCoverage(vertices,source,{areaTolerance=1e-6}={}){
 let totalArea=0,supportedArea=0,maxAbsoluteError=0,integral=0,minimumError=Infinity,maximumError=-Infinity,maxSourceSlope=0,subpolygons=0;
 const v=triples(vertices);
 for(let i=0;i<v.length;i+=9){
  const t=[Array.from(v.slice(i,i+3)),Array.from(v.slice(i+3,i+6)),Array.from(v.slice(i+6,i+9))],A=area(t);
  if(t.some(p=>!p.every(Number.isFinite)))throw Error('nonfinite-geometry');
  if(A<=eps)continue;totalArea+=A;
  for(const s of source.within(t)){
   const p=clipPolygon(t,s),B=area(p);if(B<=eps)continue;supportedArea+=B;subpolygons++;
   maxSourceSlope=Math.max(maxSourceSlope,slope(s));
   const errors=p.map(q=>q[1]-height(s,q[0],q[2]));
   for(const e of errors){minimumError=Math.min(minimumError,e);maximumError=Math.max(maximumError,e);maxAbsoluteError=Math.max(maxAbsoluteError,Math.abs(e));}
   for(let k=1;k<p.length-1;k++)integral+=area([p[0],p[k],p[k+1]])*(errors[0]+errors[k]+errors[k+1])/3;
  }
 }
 const meanSignedError=supportedArea?integral/supportedArea:null;
 if(Math.abs(totalArea-supportedArea)<=areaTolerance)supportedArea=totalArea;
 const unsupportedArea=Math.max(0,totalArea-supportedArea);
 return {totalArea,supportedArea,unsupportedArea,fraction:totalArea?supportedArea/totalArea:0,fullSupport:totalArea>eps&&Math.abs(totalArea-supportedArea)<=areaTolerance,
 meanSignedError,minimumError:supportedArea?minimumError:null,maximumError:supportedArea?maximumError:null,maxAbsoluteError:supportedArea?maxAbsoluteError:null,maxSourceSlope,subpolygons};
}

/** Terminal cross-section endpoints of an *unchanged* outer boundary. A
 * source-supported but vertically mismatched boundary is not eligible:
 * expand the measured component or hold; never invent a connecting ramp. */
export function auditTerminalSection(segment,source,{heightTolerance=.12,lengthTolerance=1e-6}={}){
 const [a,b]=segment??[];
 if(a?.length!==3||b?.length!==3||![...a,...b].every(Number.isFinite))throw Error('invalid-terminal');
 const totalLength=Math.hypot(b[0]-a[0],b[2]-a[2]),intervals=[];
 let maxAbsoluteError=0;
 if(totalLength>eps)for(const s of source.within([a,b])){
  const interval=clipSegment(a,b,s);if(!interval||interval[1]-interval[0]<=eps)continue;
  intervals.push(interval);
  for(const t of interval){const p=mix(a,b,t);maxAbsoluteError=Math.max(maxAbsoluteError,Math.abs(p[1]-height(s,p[0],p[2])));}
 }
 // Shared cell/diagonal lines can overlap exactly. Union, not sum.
 intervals.sort((a,b)=>a[0]-b[0]);
 let length=0,start=null,end=null;
 for(const [lo,hi] of intervals){if(start===null){start=lo;end=hi;}else if(lo<=end+eps)end=Math.max(end,hi);else{length+=end-start;start=lo;end=hi;}}
 if(start!==null)length+=end-start;
 const supportedLength=length*totalLength,unsupportedLength=Math.max(0,totalLength-supportedLength),
 fullSupport=totalLength>eps&&unsupportedLength<=lengthTolerance;
 return {totalLength,supportedLength,unsupportedLength,fullSupport,maxAbsoluteError:supportedLength?maxAbsoluteError:null,compatible:fullSupport&&maxAbsoluteError<=heightTolerance};
}
export function auditMeasuredJunctionComponent({source,parts,terminals,requiredParts=Object.keys(parts??{}),requiredTerminals=Object.keys(terminals??{}),heightTolerance=.12}){
 const partResults={},terminalResults={};
 for(const name of requiredParts)partResults[name]=parts?.[name]?auditSourceTriangleCoverage(parts[name],source):null;
 for(const name of requiredTerminals)terminalResults[name]=terminals?.[name]?auditTerminalSection(terminals[name],source,{heightTolerance}):null;
 const unsupportedParts=requiredParts.filter(name=>!partResults[name]?.fullSupport),incompatibleTerminals=requiredTerminals.filter(name=>!terminalResults[name]?.compatible);
 return {eligible:requiredParts.length>0&&requiredTerminals.length>0&&!unsupportedParts.length&&!incompatibleTerminals.length,unsupportedParts,incompatibleTerminals,partResults,terminalResults};
}
