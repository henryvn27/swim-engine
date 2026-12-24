// Physical region handoff, independent of AI perception. Only static
// world geometry is replaced, never the vehicle body or its velocity.
export function meshHeightNear(meshes,x,z,target,maxDistance=1.4){
 let best=null,bestDistance=maxDistance;
 for(const {vertices:v,indices:idx} of meshes){
  for(let i=0;i<idx.length;i+=3){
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
 replace(next){
  const check=this.verify(next);if(!check.ok)return check;
  const g=[],o=[];
  try{for(const m of next.ground)g.push(this.car.addGroundMesh(m));for(const m of next.obstacles??[])o.push(this.car.addObstacleMesh(m));}
  catch(err){for(const c of g)this.car.removeGroundMesh(c);for(const c of o)this.car.removeObstacleMesh(c);return {ok:false,reason:'collider-creation',error:String(err)};}
  // No physics step or browser frame occurs between adding and removing.
  for(const c of this.ground)this.car.removeGroundMesh(c);
  for(const c of this.obstacles)this.car.removeObstacleMesh(c);
  this.current=next;this.ground=g;this.obstacles=o;return check;
 }
}
