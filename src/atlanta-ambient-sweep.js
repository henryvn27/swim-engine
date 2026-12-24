// Continuous projected tire sweep against the actual static road mesh.
// Each ambientLanePose interval has linear position and constant yaw/pitch,
// so each authored tire moves along an exact straight line in projected
// space; intersect it with every road triangle in that local index cell.
const EPS=1e-6,HEIGHT_LIMIT=.4195;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
export function ambientWheelPoint(p,w){
 const sy=Math.sin(p.yaw),cy=Math.cos(p.yaw);
 return [p.x+cy*w.x+sy*w.z,p.y-Math.tan(p.pitch??0)*w.z,p.z-sy*w.x+cy*w.z];
}
function candidates(mesh,a,b){
 const g=mesh.sampleIndex,idx=mesh.indices;if(!g)return Array.from({length:idx.length/3},(_,i)=>i*3);
 const minX=Math.floor((Math.min(a[0],b[0])-.001)/g.cellSize)-g.x0,maxX=Math.floor((Math.max(a[0],b[0])+.001)/g.cellSize)-g.x0,minZ=Math.floor((Math.min(a[2],b[2])-.001)/g.cellSize)-g.z0,maxZ=Math.floor((Math.max(a[2],b[2])+.001)/g.cellSize)-g.z0,ids=new Set();
 for(let z=Math.max(minZ,0);z<=Math.min(maxZ,g.height-1);z++)for(let x=Math.max(minX,0);x<=Math.min(maxX,g.width-1);x++){const k=z*g.width+x;for(let i=g.offsets[k];i<g.offsets[k+1];i++)ids.add(g.triangles[i]);}
 return ids;
}
function clippedInterval(valuesA,valuesB){
 let lo=0,hi=1;
 for(let i=0;i<valuesA.length;i++){const a=valuesA[i],b=valuesB[i],d=b-a;if(Math.abs(d)<1e-12){if(a<0)return null;continue;}const t=-a/d;if(d>0)lo=Math.max(lo,t);else hi=Math.min(hi,t);if(lo>hi)return null;}
 return [lo,hi];
}
export function sweptWheelIntervals(mesh,a,b){
 const v=mesh.vertices,idx=mesh.indices,intervals=[];
 for(const i of candidates(mesh,a,b)){
  const ia=idx[i]*3,ib=idx[i+1]*3,ic=idx[i+2]*3,ax=v[ia],az=v[ia+2],bx=v[ib],bz=v[ib+2],cx=v[ic],cz=v[ic+2];
  if(Math.max(a[0],b[0])<Math.min(ax,bx,cx)-.001||Math.min(a[0],b[0])>Math.max(ax,bx,cx)+.001||Math.max(a[2],b[2])<Math.min(az,bz,cz)-.001||Math.min(a[2],b[2])>Math.max(az,bz,cz)+.001)continue;
  const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(det)<1e-10)continue;
  const evaluate=p=>{const u=((bz-cz)*(p[0]-cx)+(cx-bx)*(p[2]-cz))/det,w=((cz-az)*(p[0]-cx)+(ax-cx)*(p[2]-cz))/det,k=1-u-w,h=u*v[ia+1]+w*v[ib+1]+k*v[ic+1];return {bary:[u+EPS,w+EPS,k+EPS,HEIGHT_LIMIT-(h-p[1]),HEIGHT_LIMIT+(h-p[1])],error:h-p[1]};};
  const q=evaluate(a),r=evaluate(b),span=clippedInterval(q.bary,r.bary);if(span&&span[1]>=0&&span[0]<=1)intervals.push({lo:clamp(span[0],0,1),hi:clamp(span[1],0,1),error0:q.error,error1:r.error});
 }
 return intervals.sort((a,b)=>a.lo-b.lo||b.hi-a.hi);
}
export function sweptWheelCoverage(mesh,a,b){
 const intervals=sweptWheelIntervals(mesh,a,b);let covered=0;const boundaries=[0,1];
 for(const span of intervals){if(span.hi<span.lo)continue;if(span.lo>covered+1e-5)return {ok:false,gap:[covered,span.lo]};covered=Math.max(covered,span.hi);boundaries.push(span.lo,span.hi);}
 if(covered<1-1e-5)return {ok:false,gap:[covered,1]};
 // meshHeightNear selects smallest absolute height residual. Along the
 // interval each triangle has a linear residual. Include pair crossings
 // where the selected surface can change in overlapped triangles.
 for(let i=0;i<intervals.length;i++)for(let j=i+1;j<intervals.length;j++){
  const p=intervals[i],q=intervals[j],lo=Math.max(p.lo,q.lo),hi=Math.min(p.hi,q.hi);if(hi-lo<1e-6)continue;
  for(const sign of [-1,1]){const a=p.error0-sign*q.error0,b=p.error1-sign*q.error1,d=b-a;if(Math.abs(d)<1e-9)continue;const t=-a/d;if(t>lo&&t<hi)boundaries.push(t);}
 }
 return {ok:true,boundaries};
}
export function sweptAxles(mesh,wheels,poseA,poseB,support){
 const boundaries=[0,1];for(const w of wheels){const result=sweptWheelCoverage(mesh,ambientWheelPoint(poseA,w),ambientWheelPoint(poseB,w));if(!result.ok)return {ok:false,wheel:w.id,gap:result.gap};boundaries.push(...result.boundaries);}
 // Tire planes remain linear between chosen triangle/residual crossings.
 // Evaluate both sides of each transition and midpoint to ensure body fit,
 // plus every endpoint. This never changes the actual road geometry.
 const sorted=[...new Set(boundaries.map(t=>Math.round(t*1e8)/1e8))].sort((a,b)=>a-b);
 const at=t=>({...poseA,x:lerp(poseA.x,poseB.x,t),y:lerp(poseA.y,poseB.y,t),z:lerp(poseA.z,poseB.z,t),yaw:poseA.yaw,pitch:poseA.pitch});
 for(let i=0;i<sorted.length;i++){const t=sorted[i];if(!support(at(t)))return {ok:false,fit:t};if(i&&t-sorted[i-1]>1e-7){const a=sorted[i-1],eps=Math.min(1e-5,(t-a)*.1);for(const m of [a+eps,(a+t)/2,t-eps])if(!support(at(m)))return {ok:false,fit:m};}}
 return {ok:true};
}
