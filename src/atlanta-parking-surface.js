import {pcmParkingSurfaceOptions} from './atlanta-pcm-site.js';
import * as THREE from 'three';
const pVec=([x,z])=>new THREE.Vector2(x,-z);
export const isSurfaceParking=f=>!['multi-storey','underground'].includes(f.tags?.parking);
export function parkingPolygonGeometry(p,elev,{surfaceHeight=null,fineSpacing=1.25,spacing=6}={}){
 const shape=new THREE.Shape(p.outer.map(pVec));for(const h of p.holes??[])shape.holes.push(new THREE.Path(h.map(pVec)));
 const source=new THREE.ShapeGeometry(shape);source.rotateX(-Math.PI/2);const a=source.attributes.position;
 const vertices=[],uv=[],indices=[];const pt=i=>[a.getX(i),a.getZ(i)],mid=(p,q)=>[(p[0]+q[0])/2,(p[1]+q[1])/2],len=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
 function triangle(p,q,r,depth=0){
  const detail=surfaceHeight?.detailAt?.(p,q,r)?fineSpacing:spacing;
  if(depth<9&&Math.max(len(p,q),len(q,r),len(r,p))>detail){const x=mid(p,q),y=mid(q,r),z=mid(r,p);triangle(p,x,z,depth+1);triangle(x,q,y,depth+1);triangle(z,y,r,depth+1);triangle(x,y,z,depth+1);return}
  for(const [x,z] of [p,q,r]){indices.push(vertices.length/3);vertices.push(x,surfaceHeight?.(x,z)??((elev(x,z)??0)-.2),z);uv.push(x/6,z/6)}
 }
 for(let i=0;i<source.index.count;i+=3)triangle(pt(source.index.array[i]),pt(source.index.array[i+1]),pt(source.index.array[i+2]));source.dispose();
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
}
export function parkingGroundMesh(parking,elev,cx,cz,radius,{lotGrade=null}={}){
 const vertices=[],indices=[],uv=[],normals=[];
 for(const f of parking??[])if(isSurfaceParking(f))for(const p of f.polygons??[]){
  if(!p.outer.some(([x,z])=>Math.hypot(x-cx,z-cz)<radius))continue;
  const g=parkingPolygonGeometry(p,elev,{surfaceHeight:lotGrade?.(f)??null,...pcmParkingSurfaceOptions(f.id)}),offset=vertices.length/3,a=g.attributes.position;
  for(const component of a.array)vertices.push(component);for(const v of g.attributes.uv.array)uv.push(v);for(const v of g.attributes.normal.array)normals.push(v);if(g.index)for(const v of g.index.array)indices.push(v+offset);else for(let i=0;i<a.count;i++)indices.push(i+offset);g.dispose();
 }
 return {vertices:new Float32Array(vertices),indices:new Uint32Array(indices),uv:new Float32Array(uv),normals:new Float32Array(normals)};
}
