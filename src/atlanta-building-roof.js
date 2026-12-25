// Estimated roof geometry only uses actual footprint and available OSM roof tags.
// Explicit unsupported forms retain a flat cap. Untagged small irregular houses
// can use a bounded, clearly estimated hip surface on their actual footprint.
import {BufferAttribute,BufferGeometry,Float32BufferAttribute,ShapeUtils,Vector2} from 'three';
const mix=(a,b,t=.5)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
// Piecewise-linear approximation to an inward pitched/hipped roof. Earcut
// decomposes the true outer polygon (never extends beyond it). Each triangle
// uses the same subdivision count on all shared edges, so the roof is closed
// with consistent height on internal diagonals and at entry notches.
function estimatedHip(points,style,detail){
 if(points.length<4||points.length>18||style.type!=='residential'||style.levels>2||style.roofSource!=='estimated'||!(style.height>3))return null;
 const perimeter=points.reduce((n,p,i)=>n+len(p,points[(i+1)%points.length]),0);
 const area=Math.abs(points.reduce((n,p,i)=>{const q=points[(i+1)%points.length];return n+p[0]*q[1]-q[0]*p[1]},0))/2;
 if(area<18||area>320||perimeter<12)return null;
 const tris=ShapeUtils.triangulateShape(points.map(([x,z])=>new Vector2(x,z)),[]);
 if(tris.length!==points.length-2)return null;
 const subdiv=detail==='far'?3:5, samples=[],faces=[];
 const distance=p=>Math.min(...points.map((a,i)=>{const b=points[(i+1)%points.length],dx=b[0]-a[0],dz=b[1]-a[1],m=dx*dx+dz*dz;if(m<1e-9)return len(p,a);const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/m));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz);}));
 for(const tri of tris){
  const [a,b,c]=tri.map(i=>points[i]),grid=[];
  for(let j=0;j<=subdiv;j++){grid[j]=[];for(let i=0;i<=subdiv-j;i++){const p=[a[0]+(b[0]-a[0])*i/subdiv+(c[0]-a[0])*j/subdiv,a[1]+(b[1]-a[1])*i/subdiv+(c[1]-a[1])*j/subdiv];grid[j][i]=samples.length;samples.push({p,d:distance(p)});}}
  for(let j=0;j<subdiv;j++)for(let i=0;i<subdiv-j;i++){
   faces.push([grid[j][i],grid[j][i+1],grid[j+1][i]]);
   if(i<subdiv-j-1)faces.push([grid[j][i+1],grid[j+1][i+1],grid[j+1][i]]);
  }
 }
 const maxD=Math.max(...samples.map(s=>s.d)),rise=Math.min(maxD*.72,style.height*.35,3.3);
 if(!(maxD>.8&&rise>.35))return null;
 const eave=style.height-rise,vertex=i=>{const {p,d}=samples[i];return [p[0],eave+rise*d/maxD,p[1]];};
 // Outward-facing tops, no phantom eave overhang.
 const vertices=faces.flatMap(f=>{const p=f.map(i=>samples[i].p);return (cross(...p)<0?f:[f[0],f[2],f[1]]).flatMap(vertex);});
 return {eave,vertices,gableWalls:[],roofForm:'estimated-hipped-footprint'};
}
// A source-tagged rectangle can include extra collinear survey/map nodes.
// Recognition must not erase the mapped perimeter. Only remove intermediate
// nodes within 1 cm of the final side and retain every original side chain.
const RECTANGLE_TOLERANCE=.01;
function rectangleChains(points){
 if(points.length<=4||points.length>24||points.some((p,i)=>len(p,points[(i+1)%points.length])<.02))return null;
 // Refuse repeated non-adjacent points or crossings rather than trying to
 // recover an invalid source outline. Near-collinear legitimate bends stay.
 for(let i=0;i<points.length;i++)for(let j=i+2;j<points.length;j++){if(i===0&&j===points.length-1)continue;const a=points[i],b=points[(i+1)%points.length],c=points[j],d=points[(j+1)%points.length];if(Math.min(a[0],b[0])>Math.max(c[0],d[0])||Math.min(c[0],d[0])>Math.max(a[0],b[0])||Math.min(a[1],b[1])>Math.max(c[1],d[1])||Math.min(c[1],d[1])>Math.max(a[1],b[1]))continue;if(cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0)return null;}
 const project=(a,b,p)=>{const dx=b[0]-a[0],dz=b[1]-a[1],q=dx*dx+dz*dz;if(q<1e-12)return null;const t=((p[0]-a[0])*dx+(p[1]-a[1])*dz)/q;return {t,d:Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz)};};
 const keep=points.map((_,i)=>i);let changed=true;
 while(changed&&keep.length>4){changed=false;for(let j=0;j<keep.length;j++){
  const a=points[keep[(j+keep.length-1)%keep.length]],p=points[keep[j]],b=points[keep[(j+1)%keep.length]],q=project(a,b,p);
  if(q&&q.t>0&&q.t<1&&q.d<=RECTANGLE_TOLERANCE+1e-9){keep.splice(j,1);changed=true;break;}
 }}
 if(keep.length!==4)return null;
 const corners=keep.map(i=>points[i]),chains=[];
 for(let j=0;j<4;j++){const a=keep[j],b=keep[(j+1)%4],chain=[points[a]];let prev=0;
  for(let k=(a+1)%points.length;k!==b;k=(k+1)%points.length){const q=project(points[a],points[b],points[k]);if(!q||q.t<=prev+1e-9||q.t>=1-1e-9||q.d>RECTANGLE_TOLERANCE+1e-9)return null;chain.push(points[k]);prev=q.t;}
  chain.push(points[b]);chains.push(chain);
 }
 if(!rectangleCorners(corners))return null;
 return {corners,chains};
}
function rectangleCorners(points){
 return points.every((a,i)=>{const b=points[(i+1)%4],c=points[(i+2)%4],u=len(a,b),v=len(b,c);return u>2&&v>2&&Math.abs((b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1]))/(u*v)<.4&&Math.sign(cross(a,b,c))===Math.sign(cross(points[0],points[1],points[2]));});
}
function sourceRectangleRoof(building,style,points){
 if(style.roofSource!=='osm')return null;
 const rect=rectangleChains(points);if(!rect)return null;
 let {corners:p,chains}=rect;
 const along=(len(p[0],p[1])+len(p[2],p[3]))>=(len(p[1],p[2])+len(p[3],p[0]));
 if(along===(building.tags?.['roof:orientation']==='across')){p=[...p.slice(1),p[0]];chains=[...chains.slice(1),chains[0]];}
 const width=(len(p[0],p[3])+len(p[1],p[2]))/2,rawHeight=/^\d+(\.\d+)?(\s*m)?$/.test(building.tags?.['roof:height']??'')?parseFloat(building.tags['roof:height']):null,rise=Math.min(rawHeight??width*.26,style.height*.35);
 if(!(rise>.35))return null;
 const eave=style.height-rise,v=(q,y=eave)=>[q[0],y,q[1]],vertices=[],gableWalls=[];
 // Earcut each real roof-side footprint, retaining every noncollinear source
 // perimeter point. The top normals consistently face out/up.
 function face(poly){const tris=ShapeUtils.triangulateShape(poly.map(q=>new Vector2(q[0],q[2])),[]);for(const t of tris){const q=t.map(i=>poly[i]),d=(q[1][0]-q[0][0])*(q[2][2]-q[0][2])-(q[1][2]-q[0][2])*(q[2][0]-q[0][0]);if(Math.abs(d)<1e-10)continue;vertices.push(...q[0],...(d<0?q[1]:q[2]),...(d<0?q[2]:q[1]));}}
 const e=chains.map(c=>c.map(q=>v(q)));
 if(style.roofShape==='hipped'){
  let a=mix(p[0],p[3]),b=mix(p[1],p[2]);const t=Math.min(.42,width/(2*len(a,b))),aa=mix(a,b,t);b=mix(b,a,t);a=aa;
  const r0=v(a,style.height),r1=v(b,style.height);
  face([...e[0],r1,r0]);face([...e[1],r1]);face([...e[2],r0,r1]);face([...e[3],r0]);
 }else{
  // The ridge must meet the real, possibly millimetre-bent end chain,
  // not a straight chord through it. Split at the projected midpoint;
  // wall and roof both use the exact same rising gable-edge polyline.
  const gable=chain=>{const a=chain[0],b=chain.at(-1),dx=b[0]-a[0],dz=b[1]-a[1],q=dx*dx+dz*dz,t=p=>((p[0]-a[0])*dx+(p[1]-a[1])*dz)/q;
   const source=chain.map(p=>({p,t:t(p)}));let i=source.findIndex(row=>row.t>=.5);if(i<1)return null;
   if(Math.abs(source[i].t-.5)>1e-9){const u=source[i-1],w=source[i];source.splice(i,0,{p:mix(u.p,w.p,(.5-u.t)/(w.t-u.t)),t:.5});}
   const upper=source.map(row=>v(row.p,eave+rise*(1-Math.abs(2*row.t-1))));
   for(let j=1;j<upper.length;j++){const a=upper[j-1],b=upper[j],l=[a[0],eave,a[2]],r=[b[0],eave,b[2]];if(a[1]>eave+1e-9)gableWalls.push(...l,...r,...a);if(b[1]>eave+1e-9)gableWalls.push(...a,...r,...b);}
   return {first:upper.slice(0,i+1),second:upper.slice(i),ridge:upper[i]};
  };
  const end1=gable(chains[1]),end0=gable(chains[3]);if(!end1||!end0)return null;
  face([...e[0],...end1.first.slice(1),...end0.second.slice(0,-1)]);
  face([...e[2],...end0.first.slice(1),...end1.second.slice(0,-1)]);
 }
 return vertices.length?{eave,vertices,gableWalls,roofForm:'source-collinear-rectangle'}:null;
}
export function roofProfile(building,style,{detail="near"}={}){
 const raw=building.ring??[],points=raw.slice(0,-1),flat={eave:style.height,vertices:[],gableWalls:[]};
 if(building.holes?.length||!['gabled','hipped'].includes(style.roofShape))return flat;
 if(points.length!==4)return sourceRectangleRoof(building,style,points)??estimatedHip(points,style,detail)??flat;
 if(!rectangleCorners(points))return estimatedHip(points,style,detail)??flat;
 let p=points;
 // Ridge parallel to longer sides unless the mapped roof orientation says across.
 const along=(len(p[0],p[1])+len(p[2],p[3]))>=(len(p[1],p[2])+len(p[3],p[0]));
 if(along===(building.tags?.['roof:orientation']==='across'))p=[p[1],p[2],p[3],p[0]];
 const width=(len(p[0],p[3])+len(p[1],p[2]))/2;
 const rawHeight=/^\d+(\.\d+)?(\s*m)?$/.test(building.tags?.['roof:height']??'')?parseFloat(building.tags['roof:height']):null;
 const rise=Math.min(rawHeight??width*.26,style.height*.35);
 if(!(rise>.35))return flat;
 const eave=style.height-rise;
 let a=mix(p[0],p[3]),b=mix(p[1],p[2]);
 if(style.roofShape==='hipped'){const t=Math.min(.42,width/(2*len(a,b)));const aa=mix(a,b,t);b=mix(b,a,t);a=aa;}
 const v=(q,y)=>[q[0],y,q[1]],l=p.map(q=>v(q,eave)),r=[v(a,style.height),v(b,style.height)];
 const faces=[l[0],l[1],r[1],l[0],r[1],r[0],l[2],l[3],r[0],l[2],r[0],r[1]];
 const ends=[l[3],l[0],r[0],l[1],l[2],r[1]];
 if(style.roofShape==='hipped')faces.push(...ends);
 return {eave,vertices:faces.flat(),gableWalls:style.roofShape==='gabled'?ends.flat():[]};
}

// Closed pitched roofs already cover the entire footprint. A second rendered
// top cap at eave level creates coplanar triangles and visible tan wedges.
// Remove only upward-facing cap triangles, preserving walls and underside.
export function withoutRoofTopCap(body){
 const p=body.attributes.position,n=body.attributes.normal,uv=body.attributes.uv;
 if(body.index||!p||!n||!uv)return body;
 const positions=[],normals=[],uvs=[];
 for(let i=0;i<p.count;i+=3){
  if(n.getY(i)>.99&&n.getY(i+1)>.99&&n.getY(i+2)>.99)continue;
  for(let j=i;j<i+3;j++){positions.push(p.getX(j),p.getY(j),p.getZ(j));normals.push(n.getX(j),n.getY(j),n.getZ(j));uvs.push(uv.getX(j),uv.getY(j));}
 }
 const mesh=new BufferGeometry();mesh.setAttribute('position',new Float32BufferAttribute(positions,3));mesh.setAttribute('normal',new Float32BufferAttribute(normals,3));mesh.setAttribute('uv',new Float32BufferAttribute(uvs,2));return mesh;
}

// Split the existing nonindexed flat extrusion, not a second approximate
// roof polygon. Its upward top cap belongs to the roof finish; the remaining
// shell retains the exact wall/underside triangles and original attributes.
export function splitFlatRoofCap(body){
 const p=body.attributes.position,n=body.attributes.normal,uv=body.attributes.uv,attrs=[p,n,uv];
 if(body.index||!p||!n||!uv||p.count%3||n.count!==p.count||uv.count!==p.count||p.itemSize!==3||n.itemSize!==3||uv.itemSize!==2||attrs.some(a=>!a.array?.subarray||a.isInterleavedBufferAttribute))return null;
 const isTop=i=>n.getY(i)>.99&&n.getY(i+1)>.99&&n.getY(i+2)>.99;
 let top=0;for(let i=0;i<p.count;i+=3)if(isTop(i))top+=3;
 if(!top||top===p.count)return null;
 const wall=p.count-top,roofArrays=attrs.map(a=>new Float32Array(top*a.itemSize)),wallArrays=attrs.map(a=>new Float32Array(wall*a.itemSize));
 let roofCursor=0,wallCursor=0;
 // Extrusions store long contiguous cap and wall runs. Copy those runs
 // directly instead of allocating a typed-array view for every triangle.
 for(let i=0;i<p.count;){
  const up=isTop(i),arrays=up?roofArrays:wallArrays,cursor=up?roofCursor:wallCursor;let end=i+3;
  while(end<p.count&&isTop(end)===up)end+=3;
  for(let j=0;j<attrs.length;j++){const a=attrs[j],s=a.itemSize;arrays[j].set(a.array.subarray(i*s,end*s),cursor*s);}
  if(up)roofCursor+=end-i;else wallCursor+=end-i;i=end;
 }
 const geometry=arrays=>{const g=new BufferGeometry();for(let j=0;j<attrs.length;j++)g.setAttribute(['position','normal','uv'][j],new BufferAttribute(arrays[j],attrs[j].itemSize));return g;};
 return {wall:geometry(wallArrays),roof:geometry(roofArrays)};
}
