// Original bounded visual reconstruction, independently traced from the
// 2024 public Fulton County orthophoto (1110 x 1020; 3px/m). No occupancy,
// private access, new road graph, or current planting inventory inferred.
const world=([x,y])=>[1822.9895191483+x/3,-2813.6398837077+y/3];
const traces=[
 [[463,794],[466,792],[474,794],[476,800],[475,862],[473,872],[466,872],[463,868]],
 [[495,791],[498,788],[503,789],[508,794],[508,862],[506,872],[496,873],[494,868]],
 [[527,797],[531,793],[535,795],[537,801],[536,863],[535,873],[526,872],[525,869]],
];
export const PCM_PLANTED_BEDS=Object.freeze(traces.map(r=>Object.freeze(r.map(p=>Object.freeze(world(p))))));
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],add=(a,b)=>[a[0]+b[0],a[1]+b[1]],mul=(a,n)=>[a[0]*n,a[1]*n];
const unit=v=>mul(v,1/Math.hypot(...v));
// Convex traced rings; mitered inset retains the rounded/beveled source
// corners. Nominal curb width and height are modeled, not survey data.
export function insetPcmBed(ring,d=.14){
 const sign=Math.sign(ring.reduce((s,p,i)=>s+cross(p,ring[(i+1)%ring.length]),0)),n=v=>mul([-v[1],v[0]],sign*d);
 return ring.map((p,i)=>{
  const a=unit(sub(p,ring[(i+ring.length-1)%ring.length])),b=unit(sub(ring[(i+1)%ring.length],p)),u=n(a),v=n(b),den=cross(a,b);
  return Math.abs(den)<1e-7?add(p,u):add(add(p,u),mul(a,cross(sub(v,u),b)/den));
 });
}
