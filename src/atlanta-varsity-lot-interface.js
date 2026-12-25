// Exact XZ partition of the reviewed Varsity lot and existing same-level
// service mesh. Road triangles stay authoritative, without double pavement.
const EPS=1e-7, CELL=6, RAMP=2.1;
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const cross=(a,b,c)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
const area=p=>Math.abs(p.reduce((s,a,i)=>s+a[0]*p[(i+1)%p.length][2]-a[2]*p[(i+1)%p.length][0],0))/2;
const box=p=>[Math.min(...p.map(v=>v[0])),Math.min(...p.map(v=>v[2])),Math.max(...p.map(v=>v[0])),Math.max(...p.map(v=>v[2]))];
const intersects=(a,b)=>a[0]<=b[2]+EPS&&a[2]>=b[0]-EPS&&a[1]<=b[3]+EPS&&a[3]>=b[1]-EPS;
function split(poly,a,b,sign){
 const yes=[],no=[];
 for(let i=0;i<poly.length;i++){
  const p=poly[i],q=poly[(i+1)%poly.length],u=cross(a,b,p)*sign,v=cross(a,b,q)*sign;
  if(u>=-EPS)yes.push(p);if(u<=EPS)no.push(p);
  if(u>EPS&&v<-EPS||u<-EPS&&v>EPS){const r=mix(p,q,u/(u-v));yes.push(r);no.push(r);}
 }
 return [yes,no];
}
function subtract(poly,face){
 let inside=poly;const out=[],sign=Math.sign(cross(...face));
 for(let i=0;i<3&&inside.length>=3;i++){
  const [a,b]=split(inside,face[i],face[(i+1)%3],sign);
  if(b.length>=3&&area(b)>EPS)out.push(b);inside=a;
 }
 return inside.length<3||area(inside)<EPS?[poly]:out;
}
function faceHeight(face,x,z){
 const [a,b,c]=face,det=cross(a,b,c),p=[x,0,z];
 const u=cross(p,b,c)/det,v=cross(a,p,c)/det,w=1-u-v;
 return Math.min(u,v,w)>=-EPS?u*a[1]+v*b[1]+w*c[1]:null;
}
function project(a,b,x,z){
 const dx=b[0]-a[0],dz=b[2]-a[2],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/Math.max(EPS,dx*dx+dz*dz)));
 const p=mix(a,b,t);return {d:Math.hypot(x-p[0],z-p[2]),y:p[1]};
}
export function createVarsityLotInterface(pieces,base){
 const cells=new Map(),key=(x,z)=>x+','+z;
 function forCells(b,fn){for(let x=Math.floor(b[0]/CELL);x<=Math.floor(b[2]/CELL);x++)for(let z=Math.floor(b[1]/CELL);z<=Math.floor(b[3]/CELL);z++)fn(key(x,z));}
 for(const piece of pieces){
  // Only actual ground-level service triangles. The existing North Avenue
  // curb/apron tie remains authored and unchanged; this cannot extend access.
  if(piece.layer!==0||piece.highway!=='service'&&!piece.serviceJunction||piece.tunnel||piece.structure||!piece.centre||Math.abs(piece.centre[0]+192)>=55||piece.centre[1]>=-2486||piece.centre[1]<=-2593)continue;
  const v=Float32Array.from(piece.vertices);
  for(let i=0;i<v.length;i+=9){const f=[Array.from(v.slice(i,i+3)),Array.from(v.slice(i+3,i+6)),Array.from(v.slice(i+6,i+9))];if(Math.abs(cross(...f))<EPS)continue;const b=box(f),r={f,b};forCells(b,k=>{if(!cells.has(k))cells.set(k,[]);cells.get(k).push(r);});}
 }
 function query(b){const out=new Set();forCells(b,k=>{for(const r of cells.get(k)??[])if(intersects(r.b,b))out.add(r);});return out;}
 function sample(x,z){
  let exact=null,best=null;
  for(const {f} of query([x-RAMP,z-RAMP,x+RAMP,z+RAMP])){
   const y=faceHeight(f,x,z);if(y!=null)exact=Math.max(exact??-Infinity,y);
   for(let i=0;i<3;i++){const q=project(f[i],f[(i+1)%3],x,z);if(q.d<=RAMP&&(!best||q.d<best.d-EPS||Math.abs(q.d-best.d)<=EPS&&q.y>best.y))best=q;}
  }
  return {exact,best};
 }
 const grade=(x,z)=>{
  const a=base(x,z),{exact,best}=sample(x,z);
  if(exact!=null)return exact;
  if(!best)return a;
  const s=Math.min(1,best.d/RAMP),w=1-s*s*(3-2*s);
  return a+(best.y-a)*w;
 };
 grade.overlaps=(p,q,r)=>query([Math.min(p[0],q[0],r[0])-RAMP,Math.min(p[1],q[1],r[1])-RAMP,Math.max(p[0],q[0],r[0])+RAMP,Math.max(p[1],q[1],r[1])+RAMP]).size>0;
 grade.trimTriangle=triangle=>{
  const b=box(triangle),faces=[...query(b)];let fragments=[triangle];
  for(const {f,b:fb} of faces){
   fragments=fragments.flatMap(p=>intersects(box(p),fb)?subtract(p,f):[p]);
   if(!fragments.length)break;
  }
  const out=[];
  for(const poly of fragments){
   // Even when the road only touches an existing lot triangle edge,
   // retain its exact endpoint as a shared boundary vertex.
   const subdivided=[];
   for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dz=b[2]-a[2],ll=dx*dx+dz*dz,ts=[];
    subdivided.push(a);if(ll<EPS)continue;
    for(const {f} of faces)for(const v of f){
     const t=((v[0]-a[0])*dx+(v[2]-a[2])*dz)/ll;
     if(t>EPS&&t<1-EPS&&Math.abs(cross(a,b,v))<1e-5&&!ts.some(q=>Math.abs(q-t)<EPS))ts.push(t);
    }
    for(const t of ts.sort((a,b)=>a-b))subdivided.push(mix(a,b,t));
   }
   if(poly===triangle&&subdivided.length===3){out.push(poly);continue;}
   // Reproject the exact partition edge to the original road surface.
   const q=subdivided.map(p=>{const {exact,best}=sample(p[0],p[2]);return [p[0],exact??(best&&best.d<1e-5?best.y:p[1]),p[2]];});
   const center=q.reduce((a,v)=>a.map((n,i)=>n+v[i]/q.length),[0,0,0]);center[1]=grade(center[0],center[2]);
   for(let i=0;i<q.length;i++)if(Math.abs(cross(center,q[i],q[(i+1)%q.length]))>EPS)out.push([center,q[i],q[(i+1)%q.length]]);
  }
  return out;
 };
 return grade;
}
