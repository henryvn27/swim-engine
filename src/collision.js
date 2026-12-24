// Separating-axis test for oriented vehicle body boxes. MTV points from B to A.
export function contact(a,b){
 const axes=q=>[[Math.cos(q.yaw),-Math.sin(q.yaw)],[Math.sin(q.yaw),Math.cos(q.yaw)]];
 const av=axes(a),bv=axes(b),dx=b.x-a.x,dz=b.z-a.z;
 const dot=(x,y)=>x[0]*y[0]+x[1]*y[1],radius=(q,v,axis)=>q.width*.5*Math.abs(dot(v[0],axis))+q.length*.5*Math.abs(dot(v[1],axis));
 let min=Infinity,best=null;
 for(const axis of [...av,...bv]){
  const distance=dx*axis[0]+dz*axis[1],depth=radius(a,av,axis)+radius(b,bv,axis)-Math.abs(distance);
  if(depth<=.015)return null;
  if(depth<min){min=depth;let sign=distance>=0?-1:1;best={nx:axis[0]*sign,nz:axis[1]*sign,depth:depth+.018}}
 }
 return best;
}
export const overlaps=(a,b)=>contact(a,b)!==null;
