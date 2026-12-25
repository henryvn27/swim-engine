// Shared cut-boundary elevation rule for independently measured same-level
// public sidewalks. The limits are simulator geometry tolerances, not
// surveyed accessibility standards. Never change XZ or the owner plane.
const area=(a,b,c)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
const edgeDistance=(v,a,b)=>{const dx=b[0]-a[0],dz=b[2]-a[2],l=dx*dx+dz*dz,t=l>1e-9?Math.max(0,Math.min(1,((v[0]-a[0])*dx+(v[2]-a[2])*dz)/l)):0;return Math.hypot(v[0]-a[0]-t*dx,v[2]-a[2]-t*dz)};
export function weldMeasuredWalkBoundary(v,owners,confidence){
 if(!(confidence>=.5))return v;
 const heights=[];
 for(const item of owners){if(item.owner!=='sidewalk'||!item.p.some((a,i)=>edgeDistance(v,a,item.p[(i+1)%3])<.002))continue;
  const [a,b,c]=item.p,d=area(a,b,c);if(Math.abs(d)<1e-5)continue;
  const h=(area(v,b,c)*a[1]+area(a,v,c)*b[1]+area(a,b,v)*c[1])/d;if(Number.isFinite(h))heights.push(h);
 }
 if(!heights.length||Math.max(...heights)-Math.min(...heights)>.002||Math.abs(heights[0]-v[1])>.25)return v;
 return [v[0],heights[0],v[2]];
}
