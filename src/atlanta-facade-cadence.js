// A mapped intermediate point on a straight facade is not a second corner.
// Redistribute existing, generic commercial glazing only; no observed window
// schedule or building/physics envelope is inferred or changed.
const commercial=new Set(['retail','commercial','office']);
const denied=new Set(['private','no','customers','delivery','destination']);
const EPS=.01,MIN_EDGE=2.8;
const bounds=r=>r.reduce((b,[x,z])=>[Math.min(b[0],x),Math.min(b[1],z),Math.max(b[2],x),Math.max(b[3],z)],[Infinity,Infinity,-Infinity,-Infinity]);
export function facadeCadencePartBounds(sourceBuildings){
 const result=[];
 for(const b of sourceBuildings??[]){
  if(!b.tags?.['building:part']||b.tags['building:part']==='no')continue;
  // Input is the real atlas record (not the post-resolution building shell).
  for(const p of b.polygons??[])if(p.outer?.length)result.push(bounds(p.outer));
 }
 return result;
}
function supported(building,style,partBounds){
 const t=building.tags??{};
 if(!commercial.has(t.building)||t['building:use']&&!commercial.has(t['building:use'])||
    !(style.type==='office'||style.type==='retail')||style.typeSource||
    t['building:part']&&t['building:part']!=='no'||building.holes?.length||
    building.resolvedBaseHeight!==undefined||building.visualBaseRing||
    denied.has(t.access)||Number(t.layer??0)!==0||
    parseFloat(t.min_height??0)!==0||Number(t['building:min_level']??0)!==0||
    t.bridge&&t.bridge!=='no'||t.tunnel&&t.tunnel!=='no')return false;
 const ring=building.ring;if(!ring?.every(p=>p.length===2&&p.every(Number.isFinite)))return false;
 const box=bounds(ring);
 // Conservative bbox rejection keeps any mapped overlapping/adjacent
 // volume part out, even if volume resolution discarded that source part.
 return !partBounds.some(b=>b[0]<=box[2]+EPS&&b[2]>=box[0]-EPS&&b[1]<=box[3]+EPS&&b[3]>=box[1]-EPS);
}
function runChord(ring,start,end){
 const a=ring[start],b=ring[end],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
 if(!(length>MIN_EDGE))return null;
 const ux=dx/length,uz=dz/length;let previous=0;
 for(let i=start+1;i<=end;i++){
  const p=ring[i],v=p[0]-a[0],w=p[1]-a[1],s=v*ux+w*uz;
  if(Math.hypot(p[0]-ring[i-1][0],p[1]-ring[i-1][1])<MIN_EDGE||s<=previous||Math.abs(v*uz-w*ux)>EPS)return null;
  previous=s;
 }
 return {a,length,ux,uz};
}
export function regularizeFacadeCadence(building,windows,style,partBounds=[]){
 if(!windows.length||!supported(building,style,partBounds))return windows;
 const src=building.ring,ring=src[0][0]===src.at(-1)[0]&&src[0][1]===src.at(-1)[1]?src:[...src,src[0]];
 // Never cross the original ring origin: preserve traversal/order and do
 // not merge ambiguous wraps or features at its first edge.
 let twice=0;for(let i=1;i<ring.length;i++)twice+=ring[i-1][0]*ring[i][1]-ring[i][0]*ring[i-1][1];
 if(Math.abs(twice)<1e-8)return windows;
 const sign=twice>=0?1:-1,byEdge=new Map();
 for(let i=0;i<windows.length;i++){const w=windows[i];if(!byEdge.has(w.edge))byEdge.set(w.edge,[]);byEdge.get(w.edge).push({w,i});}
 let output=windows;
 for(let start=0;start<ring.length-2;){
  let end=start+1,chord=null;
  while(end+1<ring.length){const next=runChord(ring,start,end+1);if(!next)break;end++;chord=next;}
  if(!chord){start++;continue;}
  const {a,length,ux,uz}=chord,nx=sign*uz,nz=-sign*ux,groups=new Map(),allEdges=end-start;
  let complete=true;
  for(let edge=start+1;edge<=end;edge++){
   const rows=byEdge.get(edge);if(!rows?.length){complete=false;break;}
   for(const v of rows){const key=v.w.y+'|'+v.w.profile;if(!groups.has(key))groups.set(key,{items:[],edges:new Set()});const group=groups.get(key);group.items.push(v);group.edges.add(edge);}
  }
  const updates=[];
  if(complete)for(const {items,edges} of groups.values()){
   if(edges.size!==allEdges){complete=false;break;}
   const count=items.length,spacing=length/(count+1);
   // Do not merge where varying original widths would cause overlap or
   // reduce the original safety margin at an actual end/corner.
   if(items.some(({w},i)=>w.width/2+.05>spacing||
      i>0&&(w.width+items[i-1].w.width)/2+.10>spacing)){complete=false;break;}
   // Only correct a material cadence defect, not a negligible change.
   const stations=items.map(({w})=>(w.x-a[0])*ux+(w.z-a[1])*uz);
   if(!stations.slice(1).some((s,i)=>s-stations[i]>spacing*1.45))continue;
   // Stay near the original illustrative bay layout even on a long facade.
   // A very large reposition is not justified by an unsurveyed window rhythm.
   if(stations.some((s,i)=>Math.abs(s-spacing*(i+1))>Math.min(2.5,spacing*.75))){complete=false;break;}
   for(let i=0;i<count;i++){const {w,i:index}=items[i],s=spacing*(i+1);updates.push({index,w:{...w,x:a[0]+ux*s+nx*.045,z:a[1]+uz*s+nz*.045,yaw:Math.atan2(nx,nz)}});}
  }
  if(complete&&updates.length){if(output===windows)output=windows.slice();for(const {index,w} of updates)output[index]=w;}
  start=end;
 }
 return output;
}
