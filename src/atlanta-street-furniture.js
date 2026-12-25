// Public OSM bench and waste-basket locations. Shape, facing and material
// are ordinary illustrative street furniture, not a surveyed asset model.
import * as THREE from 'three';
import {addAtlantaBusStopSignParts} from './atlanta-bus-stop-sign.js';
import {finishViewWork} from './atlanta-view-work.js';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const validPoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const dist=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],len2=dx*dx+dz*dz;if(len2<.001)return null;const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/len2,0,1),px=a[0]+t*dx,pz=a[1]+t*dz;return{distance:Math.hypot(x-px,z-pz),px,pz,angle:Math.atan2(dz,dx)};};
function nearestLine(x,z,lines,radius){
 let best=null;
 for(const f of lines??[]){
  if(f.tags?.tunnel&&f.tags.tunnel!=='no'||f.tags?.bridge&&f.tags.bridge!=='no'||Number(f.tags?.layer||0)!==0)continue;
  const p=f.points??[];for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i];if(!validPoint(a)||!validPoint(b)||x<Math.min(a[0],b[0])-radius||x>Math.max(a[0],b[0])+radius||z<Math.min(a[1],b[1])-radius||z>Math.max(a[1],b[1])+radius)continue;
   const q=dist(x,z,a,b);if(q&&q.distance<=radius&&(!best||q.distance<best.distance))best=q;
  }
 }
 return best;
}
// Ordinary public park fixture family from recent exterior project photos.
// Position stays the mapped source; height/arm dimensions and path-directed
// orientation are illustrative, never a survey or lighting specification.
const FOURTH_WARD_LAMP_IDS=new Set(['n4879462937','n4879462938']);
function pointInRing(x,z,ring){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){
 const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }return inside;}
function fourthWardPathBearing(f,walkways,parks){
 if(!FOURTH_WARD_LAMP_IDS.has(f.id)||f.tags?.height!=null)return null;
 const [x,z]=f.point,park=parks.find(p=>p.id==='w182470312'&&p.tags?.leisure==='park'&&p.tags?.access!=='private'&&p.tags?.access!=='no');
 if(!park?.polygons?.some(p=>pointInRing(x,z,p.outer)&&!(p.holes??[]).some(h=>pointInRing(x,z,h))))return null;
 const candidates=[];
 for(const path of walkways){const t=path.tags??{};if(t.access==='private'||t.access==='no'||t.foot==='no'||(!['footway','path','pedestrian'].includes(t.highway)&&!(t.highway==='cycleway'&&['yes','designated'].includes(t.foot))))continue;
  const q=nearestLine(x,z,[path],10);if(q)candidates.push(q);
 }
 candidates.sort((a,b)=>a.distance-b.distance);
 const first=candidates[0];if(!first||first.distance<.8||first.distance>5||candidates.some((q,i)=>i>0&&q.distance-first.distance<1.25&&Math.hypot(q.px-first.px,q.pz-first.pz)>1))return null;
 return Math.atan2(first.pz-z,first.px-x);
}
// The support surface is the actual streamed sidewalk/walkway mesh, where
// present. It can be higher than the terrain under it, so use triangle height
// instead of sinking props through curbs or floating over a hillside.
export function* streetFurnitureGroundWork(pavement,groundAt,points=null){
 const grid=new Map(),cell=8;
 const key=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell);
 const needed=points?new Set(points.flatMap(([x,z])=>[[-1,-1],[-1,1],[1,-1],[1,1],[0,0]].map(([a,b])=>key(x+a,z+b)))):null;let count=0;
 for(const data of [pavement?.sidewalk,pavement?.walkway,pavement?.brickWalkway,pavement?.concreteWalkway].filter(Boolean)){
  for(let i=0;i+8<data.length;i+=9){if(++count%256===0)yield;const a=[data[i],data[i+1],data[i+2]],b=[data[i+3],data[i+4],data[i+5]],c=[data[i+6],data[i+7],data[i+8]];const minX=Math.floor(Math.min(a[0],b[0],c[0])/cell),maxX=Math.floor(Math.max(a[0],b[0],c[0])/cell),minZ=Math.floor(Math.min(a[2],b[2],c[2])/cell),maxZ=Math.floor(Math.max(a[2],b[2],c[2])/cell);
   for(let x=minX;x<=maxX;x++)for(let z=minZ;z<=maxZ;z++){const k=x+','+z;if(needed&&!needed.has(k))continue;if(!grid.has(k))grid.set(k,[]);grid.get(k).push([a,b,c]);}
  }
 }
 const pavedHeight=(x,z)=>{
  let surface=-Infinity;
  for(const [a,b,c] of grid.get(key(x,z))??[]){const abx=b[0]-a[0],abz=b[2]-a[2],acx=c[0]-a[0],acz=c[2]-a[2],px=x-a[0],pz=z-a[2],det=abx*acz-abz*acx;if(Math.abs(det)<1e-8)continue;const u=(px*acz-pz*acx)/det,v=(abx*pz-abz*px)/det;if(u<-.0001||v<-.0001||u+v>1.0001)continue;surface=Math.max(surface,a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]));}
  return surface;
 };
 const sample=(x,z)=>{const surface=pavedHeight(x,z);return Number.isFinite(surface)?surface:groundAt(x,z);};
 sample.isPaved=(x,z)=>Number.isFinite(pavedHeight(x,z));
 return sample;
}
export const streetFurnitureGround=(...args)=>finishViewWork(streetFurnitureGroundWork(...args));
export function* planAtlantaStreetFurnitureWork(features,{walkways=[],roads=[],publicParks=[],groundAt,blocked=()=>false,cx=0,cz=0,radius=760}={}){
 const items=[],seen=new Set();let omitted=0,bench=0,basket=0,lamp=0,busStop=0;
 const busRoads=roads.filter(r=>!["motorway","motorway_link","trunk_link","footway","path","cycleway","steps","pedestrian"].includes(r.tags?.highway));
 // Existing street furniture retains precedence: adding bus stops must
 // never displace a previously valid bench, bin or lamp.
 const source=features??[],stops=[];
 for(const f of source){if(f.tags?.highway==='bus_stop')stops.push(f);}
 for(const f of [...source.filter(f=>f.tags?.highway!=='bus_stop'),...stops]){
  yield;if(f.geometryType!=='point'||!validPoint(f.point)||f.tags?.access==='private'||f.tags?.access==='no')continue;
  const kind=f.tags?.amenity==='bench'?'bench':f.tags?.amenity==='waste_basket'?'basket':f.tags?.highway==='street_lamp'?'lamp':f.tags?.highway==='bus_stop'?'busStop':null;
  if(!kind)continue;const [x,z]=f.point,id=f.id??kind+':'+x+','+z;if(Math.hypot(x-cx,z-cz)>radius||seen.has(id))continue;seen.add(id);
  const walkway=kind==='bench'?nearestLine(x,z,walkways,8):null,road=nearestLine(x,z,kind==='busStop'?busRoads:roads,18);
  if(kind==='busStop'&&(!road||road.distance<2.5||road.distance>14||!groundAt?.isPaved||f.tags?.bridge&&f.tags.bridge!=='no'||f.tags?.tunnel&&f.tags.tunnel!=='no'||Number(f.tags?.layer||0)!==0)){omitted++;continue;}
  const parkBearing=kind==='lamp'&&!road?fourthWardPathBearing(f,walkways,publicParks):null,parkProfile=Number.isFinite(parkBearing);
  const baseAngle=kind==='bench'?(walkway?.angle??road?.angle??0):kind==='lamp'&&road?Math.atan2(road.pz-z,road.px-x):kind==='busStop'?road.angle:0;
  const halfX=kind==='bench'?.85:kind==='basket'?.27:kind==='busStop'?.20:.15,halfZ=kind==='bench'?.34:kind==='basket'?.27:kind==='busStop'?.10:.15;
  const cos=Math.cos(baseAngle),sin=Math.sin(baseAngle),support=[[0,0],[halfX,halfZ],[halfX,-halfZ],[-halfX,halfZ],[-halfX,-halfZ]].map(([u,v])=>[x+u*cos-v*sin,z+u*sin+v*cos]);
  if(support.some(p=>blocked(...p)||kind==='busStop'&&groundAt.isPaved(...p))||items.some(p=>Math.hypot(p.x-x,p.z-z)<((kind==='bench'||p.kind==='bench') ? .85 : .35))){omitted++;continue;}
  const ys=support.map(p=>groundAt(...p));if(ys.some(y=>!Number.isFinite(y))||Math.max(...ys)-Math.min(...ys)>(kind==='bench'?.22:kind==='busStop'?.12:.28)){omitted++;continue;}
  // Use the highest contact sample; a short base extends into the lower
  // samples. No object is moved from its source location to force a fit.
  const y=Math.max(...ys),slope=Math.max(...ys)-Math.min(...ys);
  const heightTag=Number.parseFloat(f.tags?.height),height=kind==='lamp'&&Number.isFinite(heightTag)&&heightTag>=3&&heightTag<=12?heightTag:kind==='lamp'&&road?7:kind==='busStop'?2.87:4.2;
  items.push({kind,x,z,y,angle:parkProfile?parkBearing:baseAngle,slope,height,arm:parkProfile||kind==='lamp'&&!!road&&height>=5.5,material:f.tags?.material==='metal'?'metal':'wood',...(parkProfile?{profile:'fourthWardPedestrian'}:{})});
  if(kind==='bench')bench++;else if(kind==='basket')basket++;else if(kind==='lamp')lamp++;else busStop++;
 }
 return{items,omitted,bench,basket,lamp,busStop};
}
export const planAtlantaStreetFurniture=(...args)=>finishViewWork(planAtlantaStreetFurnitureWork(...args));
export function addAtlantaStreetFurniture(plan,group,mat){
 const buckets=new Map();
 const add=(shape,color,pos,size,yaw=0,parkAim=null)=>{
  const key=shape+'|'+color;let batch=buckets.get(key);if(!batch){batch={shape,color,items:[]};buckets.set(key,batch);}
  batch.items.push({pos,size,yaw,parkAim});
 };
 for(const f of plan.items){const cos=Math.cos(f.angle),sin=Math.sin(f.angle);
  const part=(shape,color,u,y,v,sx,sy,sz,parkAim=null)=>add(shape,color,[f.x+u*cos-v*sin,f.y+y,f.z+u*sin+v*cos],[sx,sy,sz],-f.angle,parkAim);
  if(f.kind==='bench'){
   const slat=f.material==='metal'?'#405458':'#84694c',frame='#333c3b';
   for(const u of [-.62,.62]){
    // Feet end at/below lower supports; do not leave visible air beneath.
    part('box',frame,u,.18-f.slope*.5,-.19,.075,.36+f.slope,.075);part('box',frame,u,.18-f.slope*.5,.19,.075,.36+f.slope,.075);
    part('box',frame,u,.43,0,.075,.09,.56);part('box',frame,u,.66,.235,.07,.53,.07);
   }
   for(const v of [-.20,-.067,.066,.20])part('box',slat,0,.49,v,1.62,.064,.112);
   for(const y of [.64,.77,.90])part('box',slat,0,y,.248,1.62,.105,.065);
  }else if(f.kind==='basket'){
   part('cylinder','#333e41',0,.35-f.slope*.5,0,.49,.70+f.slope,.49);
   part('cylinder','#65706d',0,.71,0,.52,.06,.52);part('cylinder','#212826',0,.747,0,.36,.01,.36);
   // Sparse vertical ribs read as a real molded/slatted outdoor basket.
   for(let i=0;i<8;i++){const a=i*Math.PI/4;part('box','#465251',.247*Math.cos(a),.38,.247*Math.sin(a),.035,.58,.035);}
  }else if(f.kind==='busStop'){
   addAtlantaBusStopSignParts(part,f.slope);
  }else if(f.profile==='fourthWardPedestrian'){
   const h=f.height,color='#333e41';
   part('cylinder',color,0,.055-f.slope*.5,0,.22,.11+f.slope,.22);
   part('cylinder',color,0,h*.5,0,.125,h,.125);
   part('box','#333c3b',.265,h-.045,0,.53,.09,.077);
   part('cylinder',color,.62,h-.045,0,.43,.13,.30);
   // Same head batch and intensity class as the original post-top lens.
   part('cylinder','lamp-lens',.62,h-.125,0,.35,.025,.23,[cos,sin]);
  }else{
   const h=f.height,color='#727a77';
   part('cylinder','#585e5b',0,.19-f.slope*.5,0,.27,.38+f.slope,.27);
   part('cylinder',color,0,h*.5,0,.16,h,.16);
   if(f.arm){
    part('box',color,.56,h-.055,0,1.12,.10,.10);
    part('box','#515a5b',1.15,h-.1,0,.55,.18,.29);
    part('box','lamp-lens',1.16,h-.205,0,.39,.044,.21);
   }else{
    part('cylinder','#515a5b',0,h+.11,0,.39,.24,.39);
    part('cylinder','lamp-lens',0,h-.026,0,.28,.095,.28);
   }
  }
 }
 const root=new THREE.Group();root.name='Atlanta mapped street furniture';root.userData.atlantaStreetFurniture=true;
 const o=new THREE.Object3D();
 for(const batch of buckets.values()){
  const geometry=batch.shape==='cylinder'?new THREE.CylinderGeometry(.5,.5,1,12):new THREE.BoxGeometry(1,1,1);
  const material=batch.color==='lamp-lens'?mat('#deddd1').clone():mat(batch.color);
  const mesh=new THREE.InstancedMesh(geometry,material,batch.items.length);mesh.name='atlanta-street-furniture-'+batch.shape+'-'+batch.color;
  if(batch.color==='lamp-lens'){mesh.userData.atlantaLampHead=true;if(batch.items.some(q=>q.parkAim))mesh.userData.atlantaParkLampAim=batch.items.map(q=>q.parkAim);}
  for(const [i,item] of batch.items.entries()){o.position.set(...item.pos);o.scale.set(...item.size);o.rotation.set(0,item.yaw,0);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);}
  mesh.instanceMatrix.needsUpdate=true;mesh.receiveShadow=true;mesh.castShadow=batch.color!=='lamp-lens';root.add(mesh);
 }
 group.add(root);return{benches:plan.bench,baskets:plan.basket,lamps:plan.lamp,busStops:plan.busStop,omitted:plan.omitted,batches:root.children.length};
}
