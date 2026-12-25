// Visual-only adaptation of already planned ordinary signs to the physical
// sidewalk actually drawn at the pole. Does not choose locations, add signs,
// alter source controls, or change signal heads/traffic/physical geometry.
import {meshHeightNear,prepareGroundIndex} from './atlanta-physical-region.js';
import {supportedPaint} from './atlanta-crosswalk-reach.js';
const kinds=new Set(['stop','yield','speed','street']);
const walkTypes=['sidewalk','walkway','brickWalkway','concreteWalkway'];
const footprint=[[0,0],...Array.from({length:12},(_,i)=>[.14*Math.cos(i*Math.PI/6),.14*Math.sin(i*Math.PI/6)])];
const indexed=m=>m?.indices?.length?(m.sampleIndex?m:prepareGroundIndex({...m})):null;
// Read only local indexed triangles. The .14m circumscribed test footprint
// safely encloses the actual .043m pole radius; complete clipped area is
// required, not just a few point hits at the edges.
function localFaces(meshes,x,z){
 const out=[];
 for(const {vertices:v,indices:idx,sampleIndex:g}of meshes){
  const candidates=new Set();
  if(g){
   for(let ix=Math.floor((x-.14)/g.cellSize)-g.x0;ix<=Math.floor((x+.14)/g.cellSize)-g.x0;ix++)
    for(let iz=Math.floor((z-.14)/g.cellSize)-g.z0;iz<=Math.floor((z+.14)/g.cellSize)-g.z0;iz++){
     if(ix<0||iz<0||ix>=g.width||iz>=g.height)continue;const k=iz*g.width+ix;for(let j=g.offsets[k];j<g.offsets[k+1];j++)candidates.add(g.triangles[j]);
    }
  }else for(let i=0;i<idx.length;i+=3)candidates.add(i);
  for(const i of candidates){
   const f=[idx[i],idx[i+1],idx[i+2]].map(k=>Array.from(v.slice(k*3,k*3+3)));
   if(Math.min(...f.map(q=>q[0]))>x+.14||Math.max(...f.map(q=>q[0]))<x-.14||Math.min(...f.map(q=>q[2]))>z+.14||Math.max(...f.map(q=>q[2]))<z-.14)continue;
   out.push(f);
  }
 }
 return out;
}
export function mountAtlantaRoadsideSigns(plan,{pavement,land,roadGround}={}){
 if(!plan.signs.length||!pavement?.physical?.indices?.length||!land?.indices?.length||!roadGround?.indices?.length)return plan;
 const eligible=walkTypes.flatMap(k=>pavement[k]?.length?[indexed({vertices:pavement[k],indices:Uint32Array.from({length:pavement[k].length/3},(_,i)=>i)})]:[]);
 if(!eligible.length)return plan;
 const physical=indexed(pavement.physical),ground=indexed(land),roads=indexed(roadGround);
 let count=0;
 const signs=plan.signs.map(p=>{
  if(!kinds.has(p.kind)||![p.x,p.y,p.z,p.roadY].every(Number.isFinite))return p;
  const actual=meshHeightNear(eligible,p.x,p.z,p.roadY,.65);
  // Existing XY, source and placement filters are untouched. Correct only
  // a materially buried pole on a nearby, same-level, rendered walkway.
  if(actual==null||actual-p.y<=.15||actual-p.y>1.50)return p;
  let base=actual;
  const faces=localFaces(eligible,p.x,p.z),ring=footprint.slice(1).map(([dx,dz])=>[p.x+dx,0,p.z+dz]);
  for(let i=0;i<ring.length;i++){
   const clipped=supportedPaint([[p.x,0,p.z],ring[i],ring[(i+1)%ring.length]],faces,true);
   if(clipped===null||!clipped.length)return p;
   for(let j=1;j<clipped.length;j+=3){const h=clipped[j]-.026;if(Math.abs(h-actual)>.06)return p;base=Math.min(base,h);}
  }
  for(const [dx,dz]of footprint){
   const x=p.x+dx,z=p.z+dz,h=meshHeightNear(eligible,x,z,actual,.10);
   if(h==null||Math.abs(h-actual)>.06)return p;
   const plane=meshHeightNear([physical],x,z,actual+.35,.40),other=meshHeightNear([ground],x,z,actual+.35,.40);
   if(plane==null||Math.abs(plane-h)>.03||other!=null&&other>h+.02||meshHeightNear([roads],x,z,p.roadY,1.25)!=null)return p;
   base=Math.min(base,h);
  }
  // Use low edge of the complete base footprint; never introduce a gap
  // beneath a horizontal pole base on a gently sloping sidewalk.
  if(base-p.y<=.15)return p;
  count++;return {...p,y:base};
 });
 return count?{...plan,signs}:plan;
}
