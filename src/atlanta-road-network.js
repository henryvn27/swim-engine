import {laneSpec,grade,offsetPolyline} from './atlanta-world-geometry.js';
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const key=(x,z,s)=>Math.floor(x/s)+','+Math.floor(z/s);
class Heap{
 constructor(){this.a=[]}
 push(v){let i=this.a.length;this.a.push(v);while(i){let p=(i-1)>>1;if(this.a[p].cost<=v.cost)break;this.a[i]=this.a[p];i=p;this.a[i]=v}}
 pop(){if(!this.a.length)return null;const top=this.a[0],v=this.a.pop();if(this.a.length){let i=0;this.a[0]=v;while(2*i+1<this.a.length){let j=2*i+1;if(j+1<this.a.length&&this.a[j+1].cost<this.a[j].cost)j++;if(this.a[j].cost>=v.cost)break;this.a[i]=this.a[j];i=j;this.a[i]=v}}return top}
}
// Grade offsets are estimates, not bridge surveys. Propagation only across real
// shared OSM nodes. An overpass crossing without a shared node stays separate.
export function buildGradeProfiles(roads,{maxRampGrade=.06}={}){
 const graph=new Map(), positive=new Map(),negative=new Map(),coords=new Map();
 function edge(a,b,d){if(!graph.has(a))graph.set(a,[]);graph.get(a).push({to:b,d});}
 for(const r of roads){
  const g=grade(r.tags).deckOffset;
  for(let i=0;i<r.nodes.length;i++){let id=r.nodes[i],p=r.points[i];coords.set(id,p);
   if(g>0)positive.set(id,Math.max(positive.get(id)||0,g));
   if(g<0)negative.set(id,Math.max(negative.get(id)||0,-g));
   if(i>0){let d=dist(r.points[i-1],p);if(d>0){edge(r.nodes[i-1],id,d);edge(id,r.nodes[i-1],d)}}
  }
 }
 function spread(seeds){
  const best=new Map(seeds),heap=new Heap();
  for(const [id,h] of best)heap.push({id,cost:-h});
  for(let q;(q=heap.pop());){const h=-q.cost;if(h<(best.get(q.id)||0)-1e-8)continue;
   for(const e of graph.get(q.id)||[]){const nh=h-maxRampGrade*e.d;if(nh>0&&nh>(best.get(e.to)||0)+1e-8){best.set(e.to,nh);heap.push({id:e.to,cost:-nh})}}
  }
  return best;
 }
 const up=spread(positive),down=spread(negative);
 const offsets=new Map(); for(const id of coords.keys()){const a=up.get(id)||0,b=down.get(id)||0;offsets.set(id,a>=b?a:-b);}
 return {offsets,coords};
}
// Sample metre-based pieces from OSM nodes, retaining original way and actual
// links. One shared surface representation is used for renderer and colliders.
export function buildRoadSurfaces(roads,elevation,{tileSize=256,step=5,profiles=null}={}){
 const {offsets,coords}=profiles??buildGradeProfiles(roads);
 const pieces=[],tiles=new Map();
 const insert=(piece)=>{
  const idx=pieces.push(piece)-1, v=piece.vertices, xs=[],zs=[];
  for(let i=0;i<v.length;i+=3){xs.push(v[i]);zs.push(v[i+2]);}
  for(let i=Math.floor(Math.min(...xs)/tileSize);i<=Math.floor(Math.max(...xs)/tileSize);i++)for(let j=Math.floor(Math.min(...zs)/tileSize);j<=Math.floor(Math.max(...zs)/tileSize);j++){
   const k=i+','+j;if(!tiles.has(k))tiles.set(k,[]);tiles.get(k).push(idx);
  }
 };
 for(const r of roads){
  if(r.points.length<2)continue;
  const spec=laneSpec(r.tags), {width}=spec,left=offsetPolyline(r.points,-width/2),right=offsetPolyline(r.points,width/2);
  if(left.length!==r.points.length||right.length!==r.points.length)continue;
  let isTunnel=grade(r.tags).layer<0,station=0;
  for(let i=1;i<r.points.length;i++){
   const a=r.points[i-1],b=r.points[i],len=dist(a,b);if(len<.01)continue;
   let ha=elevation(...a),hb=elevation(...b);if(ha==null||hb==null)continue;
   ha+=offsets.get(r.nodes[i-1])||0;hb+=offsets.get(r.nodes[i])||0;
   const count=Math.ceil(len/step);
   for(let j=0;j<count;j++){
    const f=j/count,t=(j+1)/count;
    const xy=(v,w,u)=>[v[0]+(w[0]-v[0])*u,v[1]+(w[1]-v[1])*u];
    const point=(v,w,u)=>{const p=xy(v,w,u);return [p[0],ha+(hb-ha)*u+.06,p[1]]};
    const l0=point(left[i-1],left[i],f),r0=point(right[i-1],right[i],f),l1=point(left[i-1],left[i],t),r1=point(right[i-1],right[i],t);
    insert({way:r.osmWay,roadId:r.id,tunnel:isTunnel,highway:r.tags.highway,spec,station:station+len*f,length:len*(t-f),vertices:[...l0,...r0,...l1,...l1,...r0,...r1],centre:xy(a,b,(f+t)/2),width});
   }
   station+=len;
  }
 }
 function nearby(x,z,radius=128){
  const ids=new Set();for(let i=Math.floor((x-radius)/tileSize);i<=Math.floor((x+radius)/tileSize);i++)for(let j=Math.floor((z-radius)/tileSize);j<=Math.floor((z+radius)/tileSize);j++)for(const id of tiles.get(i+','+j)||[])ids.add(id);
  return [...ids].map(i=>pieces[i]).filter(p=>dist([x,z],p.centre)<=radius+p.width+step);
 }
 return {pieces,tiles,nearby,offsets,coords,tileSize};
}
export function mergeSurfaceTriangles(pieces){
 const vertices=new Float32Array(pieces.length*18),indices=new Uint32Array(pieces.length*6);
 for(let i=0;i<pieces.length;i++){vertices.set(pieces[i].vertices,i*18);for(let k=0;k<6;k++)indices[i*6+k]=i*6+k}
 return {vertices,indices};
}
