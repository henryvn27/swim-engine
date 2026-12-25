// OSM Simple 3D Buildings outlines describe the union of their parts.
// Suppress the outline when measured part coverage is practically complete;
// otherwise retain a coherent estimated base and omit duplicate low volumes.
const area=r=>Math.abs(r.reduce((a,p,i)=>{const q=r[(i+1)%r.length];return a+p[0]*q[1]-p[1]*q[0]},0))/2;
const bounds=r=>{const x=r.map(p=>p[0]),z=r.map(p=>p[1]);return [Math.min(...x),Math.min(...z),Math.max(...x),Math.max(...z)];};
const contains=(r,x,z)=>{let yes=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};
const inside=(b,x,z)=>contains(b.ring,x,z)&&!(b.holes??[]).some(h=>contains(h,x,z));
// Crossings use the exact same strict comparison/arithmetic as contains().
// At each sampled z, cache intersections once instead of traversing every
// polygon edge again for hundreds of x positions on large mapped buildings.
const ringRow=(r,z)=>{const xs=[];for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>z)!==(b[1]>z))xs.push((b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]);}return xs;};
const preparedRow=(b,z)=>({outer:ringRow(b.ring,z),holes:(b.holes??[]).map(r=>ringRow(r,z))});
const rowContains=(crossings,x)=>{let yes=false;for(const v of crossings)if(x<v)yes=!yes;return yes;};
const rowInside=(row,x)=>rowContains(row.outer,x)&&!row.holes.some(h=>rowContains(h,x));
const part=b=>!!b.tags?.['building:part']&&b.tags['building:part']!=='no';
const roof=b=>['roof','carport','canopy'].includes(b.tags?.['building:part']??b.tags?.building);
export const explicitHeight=b=>{const t=b.tags??{},h=parseFloat(t.height);return Number.isFinite(h)?h:(Number(t['building:levels'])||0)*3.2||null;};
export function resolveBuildingVolumes(buildings,landmarkIds=new Set()){
 const entries=buildings.map(b=>({b,box:bounds(b.ring),area:area(b.ring)})),parents=entries.filter(e=>!part(e.b)),parts=entries.filter(e=>part(e.b)),grid=new Map(),n=80;
 for(const e of parents){const [a,b,c,d]=e.box;for(let i=Math.floor(a/n);i<=Math.floor(c/n);i++)for(let j=Math.floor(b/n);j<=Math.floor(d/n);j++){const k=i+','+j;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(e);}}
 const byParent=new Map(),assigned=new Map();
 for(const e of parts){const [a,b,c,d]=e.box,cx=(a+c)/2,cz=(b+d)/2;const candidates=grid.get(Math.floor(cx/n)+','+Math.floor(cz/n))??[];
  // a small boundary tolerance permits rounding at shared footprint vertices
  const p=candidates.filter(p=>a>=p.box[0]-.20&&b>=p.box[1]-.20&&c<=p.box[2]+.20&&d<=p.box[3]+.20&&p.area>=e.area*.98&&inside(p.b,cx,cz)).sort((u,v)=>u.area-v.area)[0];
  if(!p)continue;assigned.set(e.b.id,p.b.id);if(!byParent.has(p.b.id))byParent.set(p.b.id,[]);byParent.get(p.b.id).push(e);
 }
 const discard=new Set(),replacement=new Map();let outlines=0,overlapParts=0;
 for(const p of parents){const children=byParent.get(p.b.id)??[];if(!children.length)continue;
  if(landmarkIds.has(String(p.b.id))){for(const e of children)discard.add(e.b.id);continue;}
  const solids=children.filter(e=>!roof(e.b)&&!(Number(e.b.tags?.layer)<0));if(!solids.length)continue;
  const [a,b,c,d]=p.box,step=Math.max(.6,Math.min(2,Math.sqrt(p.area/900)));let total=0,covered=0;
  for(let z=b+step*.5;z<d;z+=step){const parentRow=preparedRow(p.b,z),childRows=solids.filter(e=>z>=e.box[1]&&z<=e.box[3]).map(e=>({box:e.box,row:preparedRow(e.b,z)}));
   for(let x=a+step*.5;x<c;x+=step)if(rowInside(parentRow,x)){total++;if(childRows.some(e=>x>=e.box[0]&&x<=e.box[2]&&rowInside(e.row,x)))covered++;}
  }
  if(total>0&&covered/total>=.88){discard.add(p.b.id);outlines++;for(const e of children)replacement.set(e.b.id,{...e.b,tags:{...p.b.tags,...e.b.tags}});}
  else {
   // Incomplete mapping: keep the original outline, remove duplicate volumes
   // with no actual height difference; preserve explicitly taller parts.
   const base=explicitHeight(p.b);
   for(const e of solids){const height=explicitHeight(e.b);if(!(base&&height&&height>base+.4)){discard.add(e.b.id);overlapParts++;}else replacement.set(e.b.id,{...e.b,tags:{...p.b.tags,...e.b.tags,min_height:String(Math.max(parseFloat(e.b.tags?.min_height)||0,base))}});}
  }
 }
 return {buildings:buildings.filter(b=>!discard.has(b.id)).map(b=>replacement.get(b.id)??b),outlines,overlapParts};
}
