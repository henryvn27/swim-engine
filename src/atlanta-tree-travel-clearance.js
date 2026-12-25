// Modeling targets, not a declaration of current legal or surveyed clearance:
// the city's historic published right-of-way proposal describes 14 ft over
// streets and 8 ft over walks. Use actual emitted surfaces, including their
// vertical separation, not a 2D road centerline or indiscriminate tree removal.
export const TREE_TRAVEL_CLEARANCE=Object.freeze({road:4.2672,walk:2.4384});
const edgeDistance=(x,z,a,b)=>{
 const dx=b[0]-a[0],dz=b[2]-a[2],den=dx*dx+dz*dz,t=den?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/den)):0;
 return Math.hypot(x-a[0]-dx*t,z-a[2]-dz*t);
};
function distanceToTriangle(x,z,t){
 const [a,b,c]=t.p,side=(p,q)=>(q[0]-p[0])*(z-p[2])-(q[2]-p[2])*(x-p[0]),u=side(a,b),v=side(b,c),w=side(c,a);
 if((u>=0&&v>=0&&w>=0)||(u<=0&&v<=0&&w<=0))return 0;
 return Math.min(edgeDistance(x,z,a,b),edgeDistance(x,z,b,c),edgeDistance(x,z,c,a));
}
// Each triangle is indexed once by its actual rendered horizontal extent with
// conservative vertical bounds. A crown wholly underneath an elevated deck
// clears the deck volume; tunnels do not enforce a street clearance above them.
export function* treeTravelIndexWork(roadPieces=[],pavement={}){
 const cells=new Map(),cell=16;let work=0;
 const add=function*(vertices,clearance,depth,kind){
  if(!vertices)return;
  for(let i=0;i+8<vertices.length;i+=9){
   if(++work%512===0)yield;
   const p=[[vertices[i],vertices[i+1],vertices[i+2]],[vertices[i+3],vertices[i+4],vertices[i+5]],[vertices[i+6],vertices[i+7],vertices[i+8]]];
   const [a,b,c]=p;if(Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))<1e-7)continue;
   const minX=Math.min(a[0],b[0],c[0]),maxX=Math.max(a[0],b[0],c[0]),minZ=Math.min(a[2],b[2],c[2]),maxZ=Math.max(a[2],b[2],c[2]);
   const tri={p,minX,maxX,minZ,maxZ,lo:Math.min(a[1],b[1],c[1])-depth,hi:Math.max(a[1],b[1],c[1])+clearance,kind};
   for(let x=Math.floor(minX/cell);x<=Math.floor(maxX/cell);x++)for(let z=Math.floor(minZ/cell);z<=Math.floor(maxZ/cell);z++){const key=x+','+z;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(tri);}
  }
 };
 for(const p of roadPieces){if(p.tunnel||p.layer<0)continue;
  const kind=p.hillPromenade?'walk':'road';
  // Source deck thickness, where available; the ordinary at-grade paved
  // surface gets a small visual contact margin, not a slab extending to earth.
  yield* add(p.vertices,TREE_TRAVEL_CLEARANCE[kind],Math.max(.12,p.structure?.thickness??0),kind);
 }
 for(const key of ['sidewalk','walkway','brickWalkway','concreteWalkway','bridgeWalkway'])
  yield* add(pavement?.[key],TREE_TRAVEL_CLEARANCE.walk,key==='bridgeWalkway'?.35:.12,'walk');
 return (x,z,radius)=>{
  const seen=new Set(),found=[];
  for(let i=Math.floor((x-radius)/cell);i<=Math.floor((x+radius)/cell);i++)for(let j=Math.floor((z-radius)/cell);j<=Math.floor((z+radius)/cell);j++)
   for(const t of cells.get(i+','+j)??[]){if(seen.has(t))continue;seen.add(t);if(x+radius+.05<t.minX||x-radius-.05>t.maxX||z+radius+.05<t.minZ||z-radius-.05>t.maxZ)continue;const distance=distanceToTriangle(x,z,t);if(distance<radius+.05)found.push({distance,lo:t.lo,hi:t.hi,kind:t.kind});}
  return found;
 };
}
export function treeTravelIndex(...args){const work=treeTravelIndexWork(...args);let step;do{step=work.next()}while(!step.done);return step.value;}

// Keep actual source trunk, source height/base/radius and existing building
// fit. Only visual render crown dimensions are constrained. Bands contain the
// whole normalized emitted crown + branch geometry at both LODs, not merely
// the center or a few sampled vertices. Prefer the largest retained volume;
// measured crown-base edits carry a slight stronger score penalty.
export function fitTreeTravelClearance(tree,ground,index,bands,baseFraction,buildingClearance=null){
 const h=tree.height,r=tree.crownRadius,base=Math.max(1,Math.min(h-.8,tree.crownBase??h*baseFraction));
 if(!Number.isFinite(ground)||!(r>0))return tree;
 const relevant=near=>near.filter(o=>o.lo<=ground+h+.03&&o.hi>=ground+base-.03);
 const obstacles=relevant(index(tree.cx,tree.cz,r));if(!obstacles.length)return tree;
 const maxRadius=(b,near,limit=r)=>{
  let max=limit;
  for(const o of near)for(const band of bands){
   if(!band.radius||Math.max(0,o.distance-.05)>=max*band.radius)continue;
   const low=ground+b+(h-b)*band.lo,high=ground+b+(h-b)*band.hi;
   if(low>o.hi+.03||high<o.lo-.03)continue;
   max=Math.min(max,Math.max(0,o.distance-.05)/band.radius);
  }
  return max;
 };
 const start=maxRadius(base,obstacles);if(start>=r-1e-6)return tree;
 // Avoid flattening an original species silhouette into a thin umbrella or
 // leaving a long bare pole. Measured source values remain untouched.
 const maxBase=Math.max(base,Math.min(h-.8,base+.45*(h-base),h*.70));
 let best=null;
 const consider=(b,cx,cz,near,limit,shift=0)=>{
  const heightFraction=(h-b)/(h-base);
  const radius=Math.min(maxRadius(b,near,limit),r*heightFraction*1.30);
  if(radius<.45||radius<r*heightFraction*.55)return;
  const retained=(radius/r)**2*(h-b)/(h-base),penalty=(b-base)/(h-base)*(tree.crownBase!=null?.065:.035)+shift*.035/r,score=retained-penalty;
  if(!best||score>best.score+1e-9)best={base:b,radius,retained,score,cx,cz};
 };
 const options=(cx,cz,near,limit,shift)=>{
  consider(base,cx,cz,near,limit,shift);for(let b=base+.20;b<maxBase;b+=.20)consider(b,cx,cz,near,limit,shift);if(maxBase>base)consider(maxBase,cx,cz,near,limit,shift);
 };
 options(tree.cx,tree.cz,obstacles,r,0);
 // In tight sites only, try a bounded asymmetry away from the actual
 // obstruction. The stem stays on the source point. Existing wall clearance
 // and the connecting stem's 3D path must both remain clear.
 if((!best||best.retained<.48)&&buildingClearance){
  const maxShift=Math.min(tree.radius*.55,1.8);
  for(const fraction of [.35,.65,1])for(let i=0;i<12;i++){
   const a=i*Math.PI/6,shift=maxShift*fraction,cx=tree.x+Math.cos(a)*shift,cz=tree.z+Math.sin(a)*shift;
   const wall=buildingClearance(cx,cz,Math.max(22,r*2)),limit=Math.min(r,wall.d-.45);
   if(wall.inside||limit<.45)continue;
   // A candidate connector may not traverse a facade or a travel volume.
   // Check the whole plausible interval of connector heights conservatively;
   // no invented opening or moved stem.
   let clear=true;
   for(let j=0;j<=8&&clear;j++){
    const t=j/8,x=tree.x+(cx-tree.x)*t,z=tree.z+(cz-tree.z)*t;
    const low=ground+base*.94,high=ground+h;
    if(buildingClearance(x,z,2).d<.20||index(x,z,.12).some(o=>o.distance<.16&&low<o.hi&&high>o.lo))clear=false;
   }
   if(clear)options(cx,cz,relevant(index(cx,cz,limit)),limit,shift);
  }
 }
 if(!best)return {...tree,travelClearanceUnresolved:true};
 return {...tree,cx:best.cx,cz:best.cz,crownRadius:best.radius,renderCrownBase:best.base,travelTrimmed:true,travelRetained:best.retained};
}
