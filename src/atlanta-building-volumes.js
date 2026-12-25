// OSM Simple 3D Buildings outlines describe the union of their parts.
// Replace the outline only when ground-contact part union covers its full
// footprint. Residual mapped geometry is never silently thrown away.
import {buildingHeight} from "./atlanta-world-geometry.js";
const area=r=>Math.abs(r.reduce((a,p,i)=>{const q=r[(i+1)%r.length];return a+p[0]*q[1]-p[1]*q[0]},0))/2;
const bounds=r=>{const x=r.map(p=>p[0]),z=r.map(p=>p[1]);return [Math.min(...x),Math.min(...z),Math.max(...x),Math.max(...z)];};
const contains=(r,x,z)=>{let yes=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};
const part=b=>!!b.tags?.['building:part']&&b.tags['building:part']!=='no';
// These public exteriors are separately authored outside the landmark registry.
const authoredStackParents=new Set(['886034013','234733555','234888045']);
const publicStackUse=/^(retail|commercial|supermarket|office|restaurant|hotel|museum|civic|theatre|cinema|public|university|college|industrial|warehouse|hospital|parking)$/;
function stackBaseRing(parent,child,base,landmarkIds){
 const p=parent.tags??{},c=child.tags??{};
 // Only the resolver-created slice of an independently mapped ground solid:
 // parent has a supported flat top and source (height or level) datum.
 // Explicitly raised/roof/ambiguous or authored volumes retain their own datum.
 if(landmarkIds.has(String(parent.id))||landmarkIds.has(String(child.id))||authoredStackParents.has(String(parent.id))||parent.visualBaseRing||child.visualBaseRing||!publicStackUse.test(p['building:use']??p.building??'')||p['roof:shape']&&p['roof:shape']!=='flat'||c.min_height!==undefined||c['building:min_level']!==undefined)return null;
 const h=buildingHeight(p);
 if(h.source==='estimated'||Math.abs(h.height-base)>1e-6)return null;
 return parent.ring;
}
const roof=b=>['roof','carport','canopy'].includes(b.tags?.['building:part']??b.tags?.building);
export const explicitHeight=b=>{const t=b.tags??{},h=parseFloat(t.height);return Number.isFinite(h)&&h>0?h:(Number(t['building:levels'])||0)*3.3||null;};
export function groundContactVolume(b){
 const t=b.tags??{};
 return !roof(b)&&!['steps','stair','staircase','balcony','bridge','passage'].includes(t['building:part'])&&!(Number(t.layer)!==0&&Number.isFinite(Number(t.layer)))&&!(parseFloat(t.min_height)>.1)&&!(Number(t['building:min_level'])>0)&&!(t.bridge&&t.bridge!=='no')&&!(t.tunnel&&t.tunnel!=='no');
}
const intervals=(ring,z)=>{
 const xs=[];for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z))xs.push((b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]);}
 xs.sort((a,b)=>a-b);const out=[];for(let i=1;i<xs.length;i+=2)out.push([xs[i-1],xs[i]]);return out;
};
const row=(b,z)=>{
 let out=intervals(b.ring,z);
 for(const h of b.holes??[])for(const [a,c] of intervals(h,z))out=out.flatMap(([x,y])=>c<=x||a>=y?[[x,y]]:[...(x<a?[[x,a]]:[]),...(c<y?[[c,y]]:[])]);
 return out;
};
const union=rows=>{const out=[];for(const [a,b] of rows.sort((u,v)=>u[0]-v[0])){const last=out.at(-1);if(last&&a<=last[1]+1e-7)last[1]=Math.max(last[1],b);else out.push([a,b]);}return out;};
const edges=b=>[b.ring,...(b.holes??[])].flatMap(r=>r.map((p,i)=>[p,r[(i+1)%r.length]]).filter(([p,q])=>Math.hypot(p[0]-q[0],p[1]-q[1])>1e-8));
// Coverage changes only at vertex heights or intersections of polygon edges.
// Check every linear scanline interval between these events, preserving even
// narrow residuals. Large/unusual polygons conservatively retain outline.
export function coversGroundFootprint(parent,parts,{tolerance=.035,maxEdges=512}={}){
 if(!parts.length)return false;
 const all=[parent,...parts].flatMap(edges);if(all.length>maxEdges)return false;
 const zSet=new Set(all.flatMap(([a,b])=>[a[1],b[1]]));
 for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){
  const [a,b]=all[i],[c,d]=all[j],ax=b[0]-a[0],az=b[1]-a[1],bx=d[0]-c[0],bz=d[1]-c[1],det=ax*bz-az*bx;
  if(Math.abs(det)<1e-10)continue;
  const dx=c[0]-a[0],dz=c[1]-a[1],u=(dx*bz-dz*bx)/det,v=(dx*az-dz*ax)/det;
  if(u>0&&u<1&&v>0&&v<1)zSet.add(a[1]+u*az);
 }
 const levels=[...zSet].sort((a,b)=>a-b);let observed=false;
 for(let i=1;i<levels.length;i++){
  const lo=levels[i-1],hi=levels[i],span=hi-lo;if(span<1e-7)continue;
  for(const z of [lo+span*1e-5,(lo+hi)/2,hi-span*1e-5]){
   const wanted=row(parent,z);if(!wanted.length)continue;observed=true;
   const coverage=union(parts.flatMap(p=>row(p,z)));
   for(const [a,b] of wanted){let cursor=a;for(const [x,y] of coverage){if(y<=cursor)continue;if(x>cursor+tolerance)break;cursor=Math.max(cursor,y);if(cursor>=b-tolerance)break;}if(cursor<b-tolerance)return false;}
  }
 }
 return observed;
}
// Custom landmark component suppression is shared by visual and physics.
export function removeCoveredLandmarkParts(buildings,landmarkIds){
 const models=buildings.filter(b=>landmarkIds.has(String(b.id)));
 return buildings.filter(b=>{if(!part(b))return true;if(models.some(m=>String(m.id)==='r18436011:0')&&['1343480984','1343480985','1343480986','1343480988','1343480989','1343480990','1343481000'].includes(String(b.id)))return false;
 const p=b.ring.reduce((s,v)=>[s[0]+v[0]/b.ring.length,s[1]+v[1]/b.ring.length],[0,0]);return !models.some(m=>contains(m.ring,...p)&&b.ring.every(([x,z])=>contains(m.ring,x,z)||Math.hypot(x-p[0],z-p[1])<2));});
}
export const resolveAtlantaBuildingVolumes=(buildings,landmarkIds=new Set())=>resolveBuildingVolumes(removeCoveredLandmarkParts(buildings,landmarkIds),landmarkIds);
export function resolveBuildingVolumes(buildings,landmarkIds=new Set()){
 const entries=buildings.map(b=>({b,box:bounds(b.ring),area:area(b.ring)})),parents=entries.filter(e=>!part(e.b)),parts=entries.filter(e=>part(e.b)),grid=new Map(),n=80;
 for(const e of parents){const [a,b,c,d]=e.box;for(let i=Math.floor(a/n);i<=Math.floor(c/n);i++)for(let j=Math.floor(b/n);j<=Math.floor(d/n);j++){const k=i+','+j;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(e);}}
 const byParent=new Map();
 for(const e of parts){const [a,b,c,d]=e.box,cx=(a+c)/2,cz=(b+d)/2;const candidates=grid.get(Math.floor(cx/n)+','+Math.floor(cz/n))??[];
  // a small boundary tolerance permits rounding at shared footprint vertices
  const p=candidates.filter(p=>a>=p.box[0]-.20&&b>=p.box[1]-.20&&c<=p.box[2]+.20&&d<=p.box[3]+.20&&p.area>=e.area*.98&&coversGroundFootprint(e.b,[p.b],{tolerance:.05})).sort((u,v)=>u.area-v.area)[0];
  if(!p)continue;if(!byParent.has(p.b.id))byParent.set(p.b.id,[]);byParent.get(p.b.id).push(e);
 }
 const discard=new Set(),replacement=new Map();let outlines=0,overlapParts=0;
 for(const p of parents){const children=byParent.get(p.b.id)??[];if(!children.length)continue;
  if(landmarkIds.has(String(p.b.id))){for(const e of children)discard.add(e.b.id);continue;}
  if(!groundContactVolume(p.b))continue;
  const solids=children.filter(e=>groundContactVolume(e.b));if(!solids.length)continue;
  if(coversGroundFootprint(p.b,solids.map(e=>e.b))){
   discard.add(p.b.id);outlines++;
   for(const e of children)replacement.set(e.b.id,{...e.b,tags:{...p.b.tags,...e.b.tags}});
  }else{
   // The parent footprint is source-backed. Preserve residuals as the
   // common base; if outline height is absent, a mapped ground-contact
   // part provides an explicitly estimated base-height anchor.
   const direct=explicitHeight(p.b),known=solids.map(e=>explicitHeight(e.b)).filter(h=>h!=null);
   const base=direct??(known.length?Math.min(...known):null);
   if(!direct&&base!=null)replacement.set(p.b.id,{...p.b,resolvedBaseHeight:base});
   for(const e of solids){const height=explicitHeight(e.b);if(!(base&&height&&height>base+.4)){discard.add(e.b.id);overlapParts++;}else {const anchor=stackBaseRing(p.b,e.b,base,landmarkIds);replacement.set(e.b.id,{...e.b,tags:{...p.b.tags,...e.b.tags,min_height:String(Math.max(parseFloat(e.b.tags?.min_height)||0,base))},...(anchor?{stackBaseRing:anchor}:{})});}}
  }
 }
 return {buildings:buildings.filter(b=>!discard.has(b.id)).map(b=>replacement.get(b.id)??b),outlines,overlapParts};
}
