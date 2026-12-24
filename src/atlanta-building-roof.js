// Estimated roof geometry only uses actual footprint and available OSM roof tags.
// Explicit unsupported forms retain a flat cap. Untagged small irregular houses
// can use a bounded, clearly estimated hip surface on their actual footprint.
import {BufferGeometry,Float32BufferAttribute,ShapeUtils,Vector2} from 'three';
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
export function roofProfile(building,style,{detail="near"}={}){
 const raw=building.ring??[],points=raw.slice(0,-1),flat={eave:style.height,vertices:[],gableWalls:[]};
 if(building.holes?.length||!['gabled','hipped'].includes(style.roofShape))return flat;
 if(points.length!==4)return estimatedHip(points,style,detail)??flat;
 if(!points.every((a,i)=>{const b=points[(i+1)%4],c=points[(i+2)%4];const u=len(a,b),v=len(b,c);return u>2&&v>2&&Math.abs((b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1]))/(u*v)<.4&&Math.sign(cross(a,b,c))===Math.sign(cross(points[0],points[1],points[2]));}))return estimatedHip(points,style,detail)??flat;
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
