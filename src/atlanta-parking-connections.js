// Shared parking grade uses real mapped service-road ribbons as anchors.
// No invented entrances or links to restricted lots. An unmapped driveway
// remains an explicitly incomplete part of the Atlanta world.
const SIZE=32,RAMP=2.1;
function gridKey(x,z){return Math.floor(x/SIZE)+','+Math.floor(z/SIZE)}
const clamp=t=>Math.max(0,Math.min(1,t));
const mix=(a,b,t)=>a+(b-a)*t;
const midpoint=(a,b)=>a.map((v,i)=>(v+b[i])/2);
function entry(p){
 if(p.junction||p.structure||p.tunnel||p.layer!==0||p.highway!=='service')return null;
 const a=p.vertices.slice(0,3),b=p.vertices.slice(3,6),c=p.vertices.slice(6,9),d=p.vertices.slice(15,18),u=midpoint(a,b),v=midpoint(c,d),dx=v[0]-u[0],dz=v[2]-u[2],len2=dx*dx+dz*dz;
 if(len2<1e-6)return null;
 const bounds=[Math.min(a[0],b[0],c[0],d[0])-RAMP,Math.min(a[2],b[2],c[2],d[2])-RAMP,Math.max(a[0],b[0],c[0],d[0])+RAMP,Math.max(a[2],b[2],c[2],d[2])+RAMP];
 // sample() measures lateral distance from the centreline against a
 // linearly interpolated half-width. Its possible influence does not
 // necessarily lie inside the original four-corner box at skewed ends.
 // A centreline capsule of max endpoint half-width + RAMP conservatively
 // encloses every sample with dist <= RAMP. Keep the existing grid/order.
 const pad=Math.max(Math.hypot(a[0]-b[0],a[2]-b[2]),Math.hypot(c[0]-d[0],c[2]-d[2]))/2+RAMP+1e-7;
 const envelope=[Math.min(u[0],v[0])-pad,Math.min(u[2],v[2])-pad,Math.max(u[0],v[0])+pad,Math.max(u[2],v[2])+pad];
 return {bounds,envelope:envelope.every(Number.isFinite)?envelope:null,sample(x,z){const t=clamp(((x-u[0])*dx+(z-u[2])*dz)/len2),cx=mix(u[0],v[0],t),cz=mix(u[2],v[2],t),left=[mix(a[0],c[0],t),mix(a[2],c[2],t)],right=[mix(b[0],d[0],t),mix(b[2],d[2],t)],half=Math.hypot(right[0]-left[0],right[1]-left[1])/2;
  const lateral=Math.abs((x-cx)*dz-(z-cz)*dx)/Math.sqrt(len2),along=Math.abs((x-cx)*dx+(z-cz)*dz)/Math.sqrt(len2),dist=Math.hypot(Math.max(0,lateral-half),along);
  return {dist,centerDistance:Math.hypot(x-cx,z-cz),y:mix(u[1],v[1],t)};
 }};
}
export function mappedParkingGrade(pieces,elev){
 const grid=new Map(),add=(e)=>{const [x0,z0,x1,z1]=e.bounds;for(let x=Math.floor(x0/SIZE);x<=Math.floor(x1/SIZE);x++)for(let z=Math.floor(z0/SIZE);z<=Math.floor(z1/SIZE);z++){const k=x+','+z;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(e)}};
 for(const p of pieces){const e=entry(p);if(e)add(e);}
 const nearest=(x,z)=>{let best=null;
  for(const e of grid.get(gridKey(x,z))??[]){const b=e.envelope;if(b&&(x<b[0]||z<b[1]||x>b[2]||z>b[3]))continue;const s=e.sample(x,z);if(s.dist>RAMP)continue;if(!best||s.dist<best.dist-.0001||Math.abs(s.dist-best.dist)<.0001&&s.centerDistance<best.centerDistance)best=s;}
  return best;
 };
 const grade=(x,z)=>{const best=nearest(x,z),base=(elev(x,z)??0)-.2;
  if(!best)return base;const t=clamp(best.dist/RAMP),weight=1-t*t*(3-2*t);return mix(base,best.y-.006,weight);
 };
 grade.onRoad=(x,z)=>(nearest(x,z)?.dist??Infinity)<.001;
 grade.detailAt=(p,q,r)=>{const x0=Math.min(p[0],q[0],r[0]),x1=Math.max(p[0],q[0],r[0]),z0=Math.min(p[1],q[1],r[1]),z1=Math.max(p[1],q[1],r[1]);
  for(let x=Math.floor(x0/SIZE);x<=Math.floor(x1/SIZE);x++)for(let z=Math.floor(z0/SIZE);z<=Math.floor(z1/SIZE);z++)if((grid.get(x+','+z)??[]).some(e=>e.bounds[0]<=x1&&e.bounds[2]>=x0&&e.bounds[1]<=z1&&e.bounds[3]>=z0))return true;return false;};
 return grade;
}
