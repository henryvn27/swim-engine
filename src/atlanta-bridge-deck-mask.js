// Exact projected-triangle clipping for the already reviewed public elevated
// junction. No change to road topology, grade, lanes, rails, or underside.
const EPS=1e-5,GRID=16;
const cross=(a,b,c)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
const area=p=>Math.abs(p.reduce((s,v,i)=>s+v[0]*p[(i+1)%p.length][2]-v[2]*p[(i+1)%p.length][0],0))/2;
const bounds=p=>[Math.min(...p.map(v=>v[0])),Math.min(...p.map(v=>v[2])),Math.max(...p.map(v=>v[0])),Math.max(...p.map(v=>v[2]))];
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const intersects=(a,b)=>a[0]<b[2]-EPS && a[2]>b[0]+EPS && a[1]<b[3]-EPS && a[3]>b[1]+EPS;
function split(poly,a,b,sign){
 const inside=[],outside=[],d=p=>cross(a,b,p)*sign;
 for(let i=0;i<poly.length;i++){
  const p=poly[i],q=poly[(i+1)%poly.length],u=d(p),v=d(q);(u>=-EPS?inside:outside).push(p);
  if((u>EPS&&v<-EPS)||(u<-EPS&&v>EPS)){const s=mix(p,q,u/(u-v));inside.push(s);outside.push(s);}
  else if(Math.abs(u)<=EPS&&v<-EPS)outside.push(p);
  else if(u<-EPS&&Math.abs(v)<=EPS)outside.push(q);
 }
 return [inside,outside];
}
function subtract(poly,clip){
 let remain=poly;const fragments=[],sign=cross(...clip)>0?1:-1;
 for(let i=0;i<3&&remain.length>=3;i++){
  const [inside,outside]=split(remain,clip[i],clip[(i+1)%3],sign);
  if(outside.length>=3&&area(outside)>EPS)fragments.push(outside);remain=inside;
 }
 return remain.length<3||area(remain)<EPS?[poly]:fragments;
}
export function createReviewedBridgeTopMask(pieces){
 const junction=pieces.find(p=>p.structure?.kind==='elevated-junction'&&String(p.junctionId)==='69349913');if(!junction)return null;
 const ways=new Set(junction.mouths.map(m=>m.roadId)),applies=p=>p===junction||ways.has(p.roadId)&&p.layer===junction.layer&&!!p.structure;
 const grid=new Map(),cells=box=>{const out=[];for(let x=Math.floor(box[0]/GRID);x<=Math.floor(box[2]/GRID);x++)for(let z=Math.floor(box[1]/GRID);z<=Math.floor(box[3]/GRID);z++)out.push(x+','+z);return out;};
 for(const p of pieces)if(applies(p))for(let i=0;i<p.vertices.length;i+=9){
  const t=[p.vertices.slice(i,i+3),p.vertices.slice(i+3,i+6),p.vertices.slice(i+6,i+9)];if(Math.abs(cross(...t))<EPS)continue;const box=bounds(t),row={t,box};
  for(const key of cells(box)){const list=grid.get(key)??[];list.push(row);grid.set(key,list);}
 }
 const clip=(p,vertices)=>{
  if(!applies(p))return vertices;
  const out=[];
  for(let i=0;i<vertices.length;i+=9){
   const t=[vertices.slice(i,i+3),vertices.slice(i+3,i+6),vertices.slice(i+6,i+9)],box=bounds(t),near=new Set();
   for(const key of cells(box))for(const row of grid.get(key)??[])near.add(row);
   let polys=[t];for(const row of near){if(!intersects(box,row.box))continue;polys=polys.flatMap(q=>intersects(bounds(q),row.box)?subtract(q,row.t):[q]);if(!polys.length)break;}
   // Preserve the original top-face winding after clipping.
   const sign=Math.sign(cross(...t));for(const poly of polys)for(let j=1;j<poly.length-1;j++){const a=poly[0],b=poly[j],c=poly[j+1],d=cross(a,b,c);if(Math.abs(d)<EPS)continue;out.push(...a,...(Math.sign(d)===sign?b:c),...(Math.sign(d)===sign?c:b));}
  }
  return out;
 };
 return {applies,clip};
}
