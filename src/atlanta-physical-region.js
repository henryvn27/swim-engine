// Physical region handoff, independent of AI perception. Only static
// world geometry is replaced, never the vehicle body or its velocity.
// Worker-preparable grid of actual triangle indices. The fallback remains
// exact for small test fixtures; large regions sample only the containing cell.
export function prepareGroundIndex(mesh,cellSize=24){
 const {vertices:v,indices:idx}=mesh;let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
 for(let i=0;i<v.length;i+=3){minX=Math.min(minX,v[i]);minZ=Math.min(minZ,v[i+2]);maxX=Math.max(maxX,v[i]);maxZ=Math.max(maxZ,v[i+2]);}
 const x0=Math.floor(minX/cellSize),z0=Math.floor(minZ/cellSize),width=Math.floor(maxX/cellSize)-x0+1,height=Math.floor(maxZ/cellSize)-z0+1;
 if(!Number.isFinite(width*height)||width*height<1||width*height>25000)return mesh;
 const counts=new Uint32Array(width*height),each=(fn)=>{for(let i=0;i<idx.length;i+=3){const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3,loX=Math.floor((Math.min(v[a],v[b],v[c])-.0001)/cellSize)-x0,hiX=Math.floor((Math.max(v[a],v[b],v[c])+.0001)/cellSize)-x0,loZ=Math.floor((Math.min(v[a+2],v[b+2],v[c+2])-.0001)/cellSize)-z0,hiZ=Math.floor((Math.max(v[a+2],v[b+2],v[c+2])+.0001)/cellSize)-z0;
  for(let z=Math.max(0,loZ);z<=Math.min(height-1,hiZ);z++)for(let x=Math.max(0,loX);x<=Math.min(width-1,hiX);x++)fn(z*width+x,i);
 }};
 each(k=>counts[k]++);const offsets=new Uint32Array(counts.length+1);for(let i=0;i<counts.length;i++)offsets[i+1]=offsets[i]+counts[i];
 const triangles=new Uint32Array(offsets.at(-1));counts.fill(0);each((k,i)=>{triangles[offsets[k]+counts[k]++]=i;});
 mesh.sampleIndex={x0,z0,width,height,cellSize,offsets,triangles};return mesh;
}
export function meshHeightNear(meshes,x,z,target,maxDistance=1.4){
 let best=null,bestDistance=maxDistance;
 for(const {vertices:v,indices:idx,sampleIndex:grid} of meshes){
  let begin=0,end=idx.length/3,list=null;
  if(grid){const xCell=Math.floor(x/grid.cellSize)-grid.x0,zCell=Math.floor(z/grid.cellSize)-grid.z0;if(xCell<0||zCell<0||xCell>=grid.width||zCell>=grid.height)continue;const k=zCell*grid.width+xCell;begin=grid.offsets[k];end=grid.offsets[k+1];list=grid.triangles;}
  for(let j=begin;j<end;j++){const i=list?list[j]:j*3;
   const ai=idx[i]*3,bi=idx[i+1]*3,ci=idx[i+2]*3;
   const ax=v[ai],az=v[ai+2],bx=v[bi],bz=v[bi+2],cx=v[ci],cz=v[ci+2];
   if(x<Math.min(ax,bx,cx)-1e-4||x>Math.max(ax,bx,cx)+1e-4||z<Math.min(az,bz,cz)-1e-4||z>Math.max(az,bz,cz)+1e-4)continue;
   const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(det)<1e-8)continue;
   const a=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/det,b=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/det,c=1-a-b;
   if(Math.min(a,b,c)<-1e-4)continue;
   const y=a*v[ai+1]+b*v[bi+1]+c*v[ci+1],d=Math.abs(y-target);
   if(d<bestDistance){best=y;bestDistance=d;}
  }
 }
 return best;
}
const validMesh=m=>m?.vertices instanceof Float32Array&&m?.indices instanceof Uint32Array&&m.vertices.length>=9&&m.indices.length>=3;
const valid=r=>r&&Array.isArray(r.ground)&&r.ground.length>0&&r.ground.every(validMesh)&&(r.obstacles??[]).every(validMesh);
// Split large physical triangle soups into bounded batches, preserving every
// triangle and position. Rapier meshes can then be constructed in small slices.
export function splitColliderMesh(mesh,maxTriangles=18000){
 const {vertices:v,indices:idx}=mesh;if(idx.length/3<=maxTriangles)return [mesh];const out=[];
 for(let i=0;i<idx.length;i+=maxTriangles*3){
  const end=Math.min(idx.length,i+maxTriangles*3),map=new Map(),positions=[],ids=[];
  for(let j=i;j<end;j++){const old=idx[j];let id=map.get(old);if(id===undefined){id=positions.length/3;map.set(old,id);positions.push(v[old*3],v[old*3+1],v[old*3+2]);}ids.push(id);}
  out.push({vertices:new Float32Array(positions),indices:new Uint32Array(ids)});
 }
 return out;
}
export class PhysicalRegion {
 constructor(car,initial){
  if(car.ground||!valid(initial))throw Error('Streaming requires finite custom ground');
  this.car=car;this.current=initial;
  this.ground=[...car.groundHandles].map(h=>car.world.getCollider(h));
  this.obstacles=[...car.obstacleMeshHandles].map(h=>car.world.getCollider(h));
 }
 // When the car is at a covered overlap, validate all four contact areas
 // against both physical meshes. Layer matching is nearest the fitted ground,
 // so an upper bridge deck cannot replace the road beneath it by accident.
 verify(next){
  if(!valid(next))return {ok:false,reason:'invalid-region'};
  const p=this.car.pose(),c=Math.cos(p.yaw),s=Math.sin(p.yaw),target=p.y-.69;
  let maxDelta=0;
  for(const [wx,wz] of this.car.wheels){
   const x=p.x+wx*c+wz*s,z=p.z-wx*s+wz*c;
   const old=meshHeightNear(this.current.ground,x,z,target),fresh=old==null?null:meshHeightNear(next.ground,x,z,old,.35);
   if(old==null||fresh==null)return {ok:false,reason:'missing-height-overlap'};
   maxDelta=Math.max(maxDelta,Math.abs(fresh-old));
   if(maxDelta>.12)return {ok:false,reason:'height-discontinuity',maxDelta};
  }
  return {ok:true,maxDelta};
 }
 async stage(next,{pause=()=>new Promise(resolve=>requestAnimationFrame(resolve))}={}){
  if(!valid(next))return {ok:false,reason:"invalid-region"};const g=[],o=[];let worstMs=0;
  try{for(const m of next.colliderGround??next.ground){const start=performance.now();g.push(this.car.addGroundMesh(m,{enabled:false}));worstMs=Math.max(worstMs,performance.now()-start);await pause();}for(const m of next.colliderObstacles??next.obstacles??[]){const start=performance.now();o.push(this.car.addObstacleMesh(m,{enabled:false}));worstMs=Math.max(worstMs,performance.now()-start);await pause();}}catch(err){for(const c of g)this.car.removeGroundMesh(c);for(const c of o)this.car.removeObstacleMesh(c);return {ok:false,reason:"collider-staging",error:String(err)};}
  return {ok:true,next,g,o,worstMs};
 }
 discard(stage){if(!stage?.ok)return;for(const c of stage.g)this.car.removeGroundMesh(c);for(const c of stage.o)this.car.removeObstacleMesh(c);}
 install(stage){if(!stage?.ok)return stage;const check=this.verify(stage.next);if(!check.ok){this.discard(stage);return check;}
  for(const c of stage.g)c.setEnabled(true);for(const c of stage.o)c.setEnabled(true);
  for(const c of this.ground)this.car.removeGroundMesh(c);for(const c of this.obstacles)this.car.removeObstacleMesh(c);
  this.current=stage.next;this.ground=stage.g;this.obstacles=stage.o;return check;
 }
 replace(next){
  const check=this.verify(next);if(!check.ok)return check;
  const g=[],o=[];
  try{for(const m of next.colliderGround??next.ground)g.push(this.car.addGroundMesh(m));for(const m of next.colliderObstacles??next.obstacles??[])o.push(this.car.addObstacleMesh(m));}
  catch(err){for(const c of g)this.car.removeGroundMesh(c);for(const c of o)this.car.removeObstacleMesh(c);return {ok:false,reason:'collider-creation',error:String(err)};}
  // No physics step or browser frame occurs between adding and removing.
  for(const c of this.ground)this.car.removeGroundMesh(c);
  for(const c of this.obstacles)this.car.removeObstacleMesh(c);
  this.current=next;this.ground=g;this.obstacles=o;return check;
 }
}
