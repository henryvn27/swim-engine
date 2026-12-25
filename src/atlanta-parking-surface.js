import {pcmParkingSurfaceOptions} from './atlanta-pcm-site.js';
import * as THREE from 'three';
const pVec=([x,z])=>new THREE.Vector2(x,-z);
export const isSurfaceParking=f=>!['multi-storey','underground'].includes(f.tags?.parking);
// Reviewed site grades and explicitly separated levels are not generic soil.
export function parkingSharesRoadLevel(f){
 const t=f.tags??{};
 return (!t.layer||String(t.layer)==='0')&&(!t.level||String(t.level)==='0')&&!(t.bridge&&t.bridge!=='no')&&!(t.tunnel&&t.tunnel!=='no')&&!(t.covered&&t.covered!=='no')&&!['underground','roof','rooftop'].includes(t.location);
}
export function parkingUsesGroundSupport(f){const id=String(f.id??'');return parkingSharesRoadLevel(f)&&!['w234941898','w234941901','w334574756','w431542501'].includes(id)&&!id.startsWith('pcm-public-paving-');}
// Keep the existing mapped service-ribbon height wherever supported by road.
// Elsewhere a surface lot cannot sit buried beneath the measured terrain.
export function parkingGroundSupport(grade,elev,surface){
 if(!surface?.groundAt||!surface?.refined)return grade;
 const applies=(x,z)=>{const x0=surface.cx-surface.radius,z0=surface.cz-surface.radius,s=surface.spacing;return surface.refined(x0+Math.floor((x-x0)/s)*s,z0+Math.floor((z-z0)/s)*s)};
 const height=(x,z)=>{const original=grade?.(x,z)??((elev(x,z)??0)-.2);if(!applies(x,z)||grade?.onRoad?.(x,z))return original;const land=surface.groundAt(x,z);return Number.isFinite(land)?Math.max(original,land+.055):original;};
 height.detailAt=(p,q,r)=>grade?.detailAt?.(p,q,r)||[p,q,r,[(p[0]+q[0]+r[0])/3,(p[1]+q[1]+r[1])/3]].some(([x,z])=>applies(x,z));
 height.supportAt=(x,z)=>applies(x,z)&&!grade?.onRoad?.(x,z)?surface.groundAt(x,z):null;
 height.trimTriangle=grade?.trimTriangle;
 height.onRoad=grade?.onRoad;
 return height;
}
export function parkingPolygonGeometry(p,elev,{surfaceHeight=null,fineSpacing=1.25,spacing=6}={}){
 const shape=new THREE.Shape(p.outer.map(pVec));for(const h of p.holes??[])shape.holes.push(new THREE.Path(h.map(pVec)));
 const source=new THREE.ShapeGeometry(shape);source.rotateX(-Math.PI/2);const a=source.attributes.position;
 const vertices=[],uv=[],indices=[],leaves=[],edgeSplits=new Map(),points=new Map(),heights=[];
 const point=(x,z)=>{const k=x+','+z,existing=points.get(k);if(existing)return existing;const p=[x,z];p.id=points.size;points.set(k,p);return p;};
 const pt=i=>point(a.getX(i),a.getZ(i)),mid=(p,q)=>[(p[0]+q[0])/2,(p[1]+q[1])/2],len=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
 const height=p=>{const [x,z]=p,id=p.id;if(id!==undefined&&heights[id]!==undefined)return heights[id];const h=surfaceHeight?.(x,z)??((elev(x,z)??0)-.2);if(id!==undefined)heights[id]=h;return h;};
 // Recursive detail and terrain-support refinement can select different
 // depths on either side of a shared source edge. Record every exact
 // midpoint, then propagate it to the opposite leaf before emission.
 // This avoids T-junction height discontinuities on nonlinear lot grade.
 const edge=p=>p.id;
 const edgeMid=(p,q)=>edgeSplits.get(Math.min(edge(p),edge(q)))?.get(Math.max(edge(p),edge(q)));
 const splitEdge=(p,q)=>{const existing=edgeMid(p,q);if(existing)return existing;const m=point(...mid(p,q));if(len(p,m)>1e-8&&len(m,q)>1e-8){const lo=Math.min(edge(p),edge(q)),hi=Math.max(edge(p),edge(q));if(!edgeSplits.has(lo))edgeSplits.set(lo,new Map());edgeSplits.get(lo).set(hi,m);}return m;};
 const edgeInterior=(p,q,out)=>{const m=edgeMid(p,q);if(!m)return;edgeInterior(p,m,out);out.push(m);edgeInterior(m,q,out);};
 const emit=face=>{for(const part of surfaceHeight?.trimTriangle?.(face,(x,z)=>height([x,z]))??[face])for(const [x,y,z] of part){indices.push(vertices.length/3);vertices.push(x,y,z);uv.push(x/6,z/6);}};
 function triangle(p,q,r,depth=0){
  const detail=surfaceHeight?.detailAt?.(p,q,r)?fineSpacing:spacing;
  const longest=Math.max(len(p,q),len(q,r),len(r,p));
  const split=()=>{const x=splitEdge(p,q),y=splitEdge(q,r),z=splitEdge(r,p);triangle(p,x,z,depth+1);triangle(x,q,y,depth+1);triangle(z,y,r,depth+1);triangle(x,y,z,depth+1);};
  if(depth<9&&longest>detail){split();return;}
  const hp=height(p),hq=height(q),hr=height(r);
  // Measured terrain is itself triangulated. Independent parking triangles
  // can interpolate below a ridge even if every corner has clearance.
  if(depth<9&&longest>.22&&surfaceHeight?.supportAt){
   const probes=[[mid(p,q),(hp+hq)/2],[mid(q,r),(hq+hr)/2],[mid(r,p),(hr+hp)/2],[[(p[0]+q[0]+r[0])/3,(p[1]+q[1]+r[1])/3],(hp+hq+hr)/3]];
   if(probes.some(([point,y])=>{const ground=surfaceHeight.supportAt(...point);return ground!=null&&ground+.025>y;})){split();return;}
  }
  leaves.push({p,q,r,hp,hq,hr});
 }
 for(let i=0;i<source.index.count;i+=3)triangle(pt(source.index.array[i]),pt(source.index.array[i+1]),pt(source.index.array[i+2]));source.dispose();
 for(const {p,q,r,hp,hq,hr} of leaves){
  const ab=[],bc=[],ca=[];edgeInterior(p,q,ab);edgeInterior(q,r,bc);edgeInterior(r,p,ca);
  if(!ab.length&&!bc.length&&!ca.length){emit([[p[0],hp,p[1]],[q[0],hq,q[1]],[r[0],hr,r[1]]]);continue;}
  // Only a leaf with a real neighboring edge split needs a small fan.
  // Shared edge samples use the same exact grade as the finer neighbor.
  const vertex=p=>[p[0],height(p),p[1]],ring=[p,...ab,q,...bc,r,...ca].map(vertex),center=vertex([(p[0]+q[0]+r[0])/3,(p[1]+q[1]+r[1])/3]);
  for(let i=0;i<ring.length;i++)emit([center,ring[i],ring[(i+1)%ring.length]]);
 }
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
