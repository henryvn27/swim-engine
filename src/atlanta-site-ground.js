
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
// Short nodata gaps (tree occlusions, roof edges) are interpolated from
// nearby class-2 returns, with support distance controlling the blend to the
// coarse ground. Never insert a zero elevation or bridge a large unknown area.
function siteSamples(g,baseAt,origin){
 const rows=[],maxCells=4,valid=v=>Number.isFinite(v)&&v!==g.nodata;
 for(let j=0;j<g.height;j++){const row=[];for(let i=0;i<g.width;i++){
  const value=g.elevations[j]?.[i],x=g.x0+i*g.spacing,z=g.z0+j*g.spacing,base=baseAt(x,z);
  if(valid(value)){row.push(value-origin);continue;}
  let nearest=Infinity,total=0,weights=0;
  for(let v=Math.max(0,j-maxCells);v<=Math.min(g.height-1,j+maxCells);v++)for(let u=Math.max(0,i-maxCells);u<=Math.min(g.width-1,i+maxCells);u++){
   const h=g.elevations[v]?.[u],d=Math.hypot(u-i,v-j);if(!valid(h)||d>maxCells||d===0)continue;
   nearest=Math.min(nearest,d);const w=1/(d*d);total+=(h-origin)*w;weights+=w;
  }
  const confidence=weights?smooth(1-(nearest-1)/(maxCells-1)):0;row.push(weights?base+(total/weights-base)*confidence:base);
 }rows.push(row);}
 return rows;
}
function observedGrid(g,rows,x,z){
 const fx=(x-g.x0)/g.spacing,fz=(z-g.z0)/g.spacing;if(fx<0||fz<0||fx>g.width-1||fz>g.height-1)return null;
 const ix=Math.min(Math.floor(fx),g.width-2),iz=Math.min(Math.floor(fz),g.height-2),u=fx-ix,v=fz-iz;
 return rows[iz][ix]*(1-u)*(1-v)+rows[iz][ix+1]*u*(1-v)+rows[iz+1][ix]*(1-u)*v+rows[iz+1][ix+1]*u*v;
}
// A measured, local surface patch tapers into the existing coarse terrain.
// The source uses the same projected metre axes and a documented datum;
// the caller supplies the actual underlying coarse triangle height.
export function createSiteGround({grid,baseGroundAt,verticalOrigin=300,blendMetres=12,roadSurfaceAt=null}){
 const xmin=grid.x0,zmin=grid.z0,xmax=xmin+(grid.width-1)*grid.spacing,zmax=zmin+(grid.height-1)*grid.spacing,rows=siteSamples(grid,baseGroundAt,verticalOrigin);
 return (x,z)=>{
  const base=baseGroundAt(x,z),sample=observedGrid(grid,rows,x,z);
  if(sample==null)return base;
  const blend=smooth(Math.min(x-xmin,xmax-x,z-zmin,zmax-z)/blendMetres);
  let y=base+(sample-base)*blend;
  if(roadSurfaceAt){
   // Thin mapped roads can cross between refined grid nodes. On the specific
   // measured Midtown crop, cap nodes in the one-cell edge band too so
   // interpolated terrain cannot poke through a road between samples.
   const padding=grid.roadClearancePadding??0,probes=padding?[[0,0],[-padding,0],[padding,0],[0,-padding],[0,padding],[-padding,-padding],[-padding,padding],[padding,-padding],[padding,padding]]:[[0,0]];
   for(const [dx,dz] of probes){const road=roadSurfaceAt(x+dx,z+dz,y);if(Number.isFinite(road))y=Math.min(y,road-.20);}
  }
  return y;
 };
}
export function groundPatchMesh(grid,groundAt){
 const vertices=[],indices=[],uv=[];
 for(let j=0;j<grid.height;j++)for(let i=0;i<grid.width;i++){const x=grid.x0+i*grid.spacing,z=grid.z0+j*grid.spacing;vertices.push(x,groundAt(x,z),z);uv.push(x/5,z/5);if(i&&j){const a=j*grid.width+i;indices.push(a-grid.width-1,a-1,a-grid.width,a-grid.width,a-1,a);}}
 return {vertices:new Float32Array(vertices),indices:new Uint32Array(indices),uv:new Float32Array(uv)};
}

// Exact piecewise-linear sample helper; matches orientation of district ground
// triangles. Refined coarse cells outside the edge taper use the old plane,
// and therefore share the old mesh's boundaries without cracks.
function triangleSample(at,x0,z0,spacing,x,z){
 const ix=Math.floor((x-x0)/spacing),iz=Math.floor((z-z0)/spacing),x1=x0+ix*spacing,z1=z0+iz*spacing,u=(x-x1)/spacing,v=(z-z1)/spacing;
 const a=at(x1,z1),b=at(x1+spacing,z1),c=at(x1,z1+spacing),d=at(x1+spacing,z1+spacing);
 return u+v<=1?a*(1-u-v)+b*u+c*v:b*(1-v)+c*(1-u)+d*(u+v-1);
}
export const siteGridIntersects=(g,x0,z0,x1,z1)=>!!g&&x1>g.x0&&x0<g.x0+(g.width-1)*g.spacing&&z1>g.z0&&z0<g.z0+(g.height-1)*g.spacing;
export function createAdaptiveGround({baseGroundAt,cx,cz,radius,spacing=10,siteGrid=null,siteGrids=[],roadSurfaceAt=null}){
 const x0=cx-radius,z0=cz-radius,coarse=(x,z)=>triangleSample(baseGroundAt,x0,z0,spacing,x,z);
 const grids=[siteGrid,...siteGrids].filter(g=>siteGridIntersects(g,x0,z0,cx+radius,cz+radius));
 const fineSpacing=spacing/Math.max(1,Math.round(spacing/2)),refined=(x,z)=>grids.some(g=>siteGridIntersects(g,x,z,x+spacing,z+spacing));
 const samplers=grids.map(grid=>({grid,at:grid.fineGroundAt?(x,z)=>{
  let y=grid.fineGroundAt(coarse,x,z,roadSurfaceAt);if(roadSurfaceAt){const road=roadSurfaceAt(x,z,y);if(Number.isFinite(road))y=Math.min(y,road-(grid.roadClearanceAt?.(x,z)??.20));}return y;
 }:createSiteGround({grid,baseGroundAt:coarse,roadSurfaceAt})}));
 // Geographically separate measured patches share the very same coarse
 // terrain. Overlap, if any, deterministically prefers the original patch.
 const site=samplers.length===1&&!samplers[0].grid.containsPoint?samplers[0].at:(x,z)=>samplers.find(({grid:g})=>x>=g.x0&&x<=g.x0+(g.width-1)*g.spacing&&z>=g.z0&&z<=g.z0+(g.height-1)*g.spacing&&(!g.containsPoint||g.containsPoint(x,z)))?.at(x,z)??coarse(x,z);
 // Sample each fine grid node once; a road crossing may query indexed triangles.
 const cache=new Map(),fine=(x,z)=>{const key=Math.round(x*10000)+','+Math.round(z*10000);if(cache.has(key))return cache.get(key);const y=site(x,z);cache.set(key,y);return y;};
 const groundAt=(x,z)=>{const x1=x0+Math.floor((x-x0)/spacing)*spacing,z1=z0+Math.floor((z-z0)/spacing)*spacing;return refined(x1,z1)?triangleSample(fine,x1,z1,fineSpacing,x,z):coarse(x,z);};
 return {cx,cz,radius,spacing,fineSpacing,refined,groundAt,coarse,site};
}
export function adaptiveGroundMesh(surface){
 const {cx,cz,radius,spacing,fineSpacing,refined,groundAt}=surface,x0=cx-radius,z0=cz-radius,n=Math.ceil(radius*2/spacing),verts=[],idx=[],uv=[],cache=new Map();
 const vertex=(x,z)=>{const key=Math.round(x*1e4)+','+Math.round(z*1e4);let i=cache.get(key);if(i===undefined){i=verts.length/3;cache.set(key,i);verts.push(x,groundAt(x,z),z);uv.push(x/5,z/5);}return i;};
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){const x=x0+i*spacing,z=z0+j*spacing,m=refined(x,z)?Math.round(spacing/fineSpacing):1,h=spacing/m;
  for(let u=0;u<m;u++)for(let v=0;v<m;v++){const a=vertex(x+u*h,z+v*h),b=vertex(x+(u+1)*h,z+v*h),c=vertex(x+u*h,z+(v+1)*h),d=vertex(x+(u+1)*h,z+(v+1)*h);idx.push(a,c,b,b,c,d);}
 }
 return {vertices:new Float32Array(verts),indices:new Uint32Array(idx),uv:new Float32Array(uv)};
}
