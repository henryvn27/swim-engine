// Street-level visual dressing derived from public OSM low barrier lines.
// No gates, security/utility fences, closed perimeters, inferred barriers,
// collisions, or authoritative claims about wall material/condition.
import * as THREE from 'three';
import {publicMotorRoad,laneSpec} from './atlanta-world-geometry.js';
import {finishViewWork} from './atlanta-view-work.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const allowed=t=>!['no','private','customers','permit'].includes(t.access)&&!['no','private'].includes(t.foot)&&!t.power&&!t.military&&!t.barrier_security&&!['industrial','military','retail'].includes(t.landuse)&&!t.prison&&!t.security;
const publicPath=r=>{const t=r.tags??{};return allowed(t)&&['footway','path','cycleway','pedestrian','steps'].includes(t.highway)&&!t.indoor&&!t.bridge&&!t.tunnel&&Number(t.layer??0)===0;};
const street=r=>{const t=r.tags??{};return publicMotorRoad(r)&&allowed(t)&&['primary','secondary','tertiary','unclassified','living_street'].includes(t.highway)&&!t.bridge&&!t.tunnel&&Number(t.layer??0)===0;};
const hash=s=>{let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}h^=h>>>16;h=Math.imul(h,0x45d9f3b);h^=h>>>16;return (h>>>0)/4294967296;};
const key=(a,b)=>a+','+b;
function* corridorIndex(roads,paths,cx,cz,radius){const cell=24,grid=new Map();let count=0;for(const [lines,path] of [[roads,false],[paths,true]])for(const r of lines??[]){if(++count%64===0)yield;if(!(path?publicPath(r):street(r)))continue;const pts=r.points??[],reach=path?3.2:clamp(laneSpec(r.tags).width/2+4.2,4.5,11.5);for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i];if(!valid(a)||!valid(b)||Math.max(a[0],b[0])<cx-radius-12||Math.min(a[0],b[0])>cx+radius+12||Math.max(a[1],b[1])<cz-radius-12||Math.min(a[1],b[1])>cz+radius+12)continue;const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<.15)continue;const row={a,dx,dz,l,reach,path};for(let x=Math.floor((Math.min(a[0],b[0])-reach)/cell);x<=Math.floor((Math.max(a[0],b[0])+reach)/cell);x++)for(let z=Math.floor((Math.min(a[1],b[1])-reach)/cell);z<=Math.floor((Math.max(a[1],b[1])+reach)/cell);z++){const k=key(x,z);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(row);}}}
 return (x,z,ux,uz,pathOnly)=>{for(const r of grid.get(key(Math.floor(x/cell),Math.floor(z/cell)))??[]){if(pathOnly&&!r.path||Math.abs((r.dx*ux+r.dz*uz)/r.l)<.82)continue;const t=clamp(((x-r.a[0])*r.dx+(z-r.a[1])*r.dz)/(r.l*r.l),0,1),d=Math.hypot(x-r.a[0]-t*r.dx,z-r.a[1]-t*r.dz);if(d<=r.reach&&(!r.path||d>.45))return true;}return false;};
}
function classification(t){if(!allowed(t))return null;const h=Number.parseFloat(t.height),kind=t.barrier;
 if(kind==='fence'){
  // Low decorative rails only: no tall mesh or private perimeter estimates.
  if(!Number.isFinite(h)||h<.3||h>1.5||!['metal','bars','metal_bars','railing','chain_link'].includes(t.fence_type))return null;
  return {kind:'rail',height:h,finish:t.fence_type==='chain_link'?'mesh':'rail'};
 }
 if(!['wall','retaining_wall'].includes(kind)||Number.isFinite(h)&&(h<.2||h>1.5))return null;
 const finish=/brick/.test(t.wall??t.material??'')?'brick':/stone/.test(t.wall??t.material??'')?'stone':'concrete';
 return {kind:'wall',height:Number.isFinite(h)?h:kind==='retaining_wall'?.72:.85,finish,retaining:kind==='retaining_wall'};
}
export function* planPublicBarriersWork(features,{roads=[],paths=[],groundAt,blocked=()=>false,cx=0,cz=0,radius=280,maxSegments=480}={}){
 const near=yield* corridorIndex(roads,paths,cx,cz,radius),items=[],seen=new Set();let omitted=0,work=0;
 // Distance ordering keeps the geometry cap closest to the staged camera.
 const sorted=(features??[]).filter(f=>f.geometryType==='line'&&f.points?.length>=2).map(f=>({f,d:Math.min(...f.points.filter(valid).map(p=>Math.hypot(p[0]-cx,p[1]-cz)))})).filter(e=>e.d<radius+10).sort((a,b)=>a.d-b.d||String(a.f.id).localeCompare(String(b.f.id)));
 for(const {f} of sorted){if(++work%32===0)yield;const c=classification(f.tags??{}),pts=f.points;if(!c||!pts.every(valid)||Math.hypot(pts[0][0]-pts.at(-1)[0],pts[0][1]-pts.at(-1)[1])<.2){omitted++;continue;}
  for(let i=1;i<pts.length;i++){const A=pts[i-1],B=pts[i],dx=B[0]-A[0],dz=B[1]-A[1],l=Math.hypot(dx,dz);if(l<.5)continue;const ux=dx/l,uz=dz/l,nx=-uz,nz=ux,n=Math.ceil(l/3);
   for(let j=0;j<n;j++){if(++work%32===0)yield;if(items.length>=maxSegments)return {items,omitted,capped:true};const a=[A[0]+dx*j/n,A[1]+dz*j/n],b=[A[0]+dx*(j+1)/n,A[1]+dz*(j+1)/n],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(Math.hypot(mid[0]-cx,mid[1]-cz)>radius)continue;
    const length=l/n,steps=Math.max(2,Math.ceil(length/.28)),samples=Array.from({length:steps+1},(_,k)=>[a[0]+(b[0]-a[0])*k/steps,a[1]+(b[1]-a[1])*k/steps]);if(samples.some(([x,z])=>!near(x,z,ux,uz,c.kind==='rail')||[-.16,0,.16].some(d=>blocked(x+nx*d,z+nz*d)))){omitted++;continue;}
    const ay=groundAt(...a),by=groundAt(...b),my=groundAt(...mid);if(![ay,by,my].every(Number.isFinite)||Math.abs(ay-by)>1.2||Math.abs(my-(ay+by)/2)>.28){omitted++;continue;}
    const k=[a,b].map(p=>p.map(x=>Math.round(x*30)).join(',')).sort().join('|');if(seen.has(k))continue;seen.add(k);
    const art=c.retaining&&l/n>2.1&&c.height>=.6&&hash(f.id+':'+i+':'+j)<.035;
    items.push({...c,a,b,ay,by,length:l/n,ux,uz,nx,nz,art,shade:hash(f.id+':'+i)});
   }
  }
 }
 return {items,omitted,capped:false};
}
export const planPublicBarriers=(...args)=>finishViewWork(planPublicBarriersWork(...args));
const finishColors={brick:[155,108,86],stone:[146,148,136],concrete:[174,174,159]};
export function wallFinishPixels(finish,size=128){const data=new Uint8Array(size*size*4),base=finishColors[finish]??finishColors.concrete;for(let y=0;y<size;y++)for(let x=0;x<size;x++){const u=x/size,v=y/size,course=finish==='brick'?Math.floor(v*6):Math.floor(v*3),m=finish==='brick'?((v*6)%1<.055||(u*4+(course%2)*.5)%1<.045):finish==='stone'?((v*3)%1<.035||(u*3+course*.31)%1<.035):false,n=hash(x+','+y+finish),stain=(.5+.5*Math.sin(u*6.283+Math.sin(v*6.283)))*(.035+.015*v),t=m?-.12:(n-.5)*.105+stain*-.8;const i=(y*size+x)*4;for(let k=0;k<3;k++)data[i+k]=Math.round(clamp(base[k]*(1+t),0,255));data[i+3]=255;}return data;}
let materialCache=null;
function materials(mat){if(materialCache)return materialCache;const wall={};for(const f of Object.keys(finishColors)){const map=new THREE.DataTexture(wallFinishPixels(f),128,128);map.wrapS=map.wrapT=THREE.RepeatWrapping;map.generateMipmaps=true;map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;map.colorSpace=THREE.SRGBColorSpace;map.needsUpdate=true;const m=new THREE.MeshLambertMaterial({map,side:THREE.DoubleSide});m.userData.atlantaSharedFacade=true;wall[f]=m;}
 const data=new Uint8Array(32*32*4);for(let y=0;y<32;y++)for(let x=0;x<32;x++){const i=(y*32+x)*4;data[i]=data[i+1]=data[i+2]=195;data[i+3]=((x+y)%16<2||(x-y+32)%16<2)?255:0;}const map=new THREE.DataTexture(data,32,32);map.wrapS=map.wrapT=THREE.RepeatWrapping;map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearFilter;map.needsUpdate=true;const mesh=new THREE.MeshLambertMaterial({map,alphaTest:.45,side:THREE.DoubleSide});mesh.userData.atlantaSharedFacade=true;return materialCache={wall,mesh};}
function soup(){return {p:[],uv:[]};}
function quad(s,a,b,c,d,uv=[[0,0],[1,0],[1,1],[0,1]]){for(const i of [0,1,2,0,2,3]){s.p.push(...[a,b,c,d][i]);s.uv.push(...uv[i]);}}
function point(f,t,offset,h=0){return [f.a[0]+(f.b[0]-f.a[0])*t+f.nx*offset,f.ay+(f.by-f.ay)*t+h,f.a[1]+(f.b[1]-f.a[1])*t+f.nz*offset];}
export function addPublicBarriers(plan,group,mat){if(!plan.items.length)return {wallSegments:0,railSegments:0,artCount:0,omitted:plan.omitted,capped:plan.capped,posts:0};const materialsHere=materials(mat),walls=new Map(),fence=soup(),rails=soup(),art=soup(),boxes=[];let wallSegments=0,railSegments=0,artCount=0;
 for(const f of plan.items){const h=f.height;
  if(f.kind==='wall'){wallSegments++;if(!walls.has(f.finish))walls.set(f.finish,soup());const s=walls.get(f.finish),w=.13,bottom=-.12,top=h,tex=[[0,0],[f.length,0],[f.length,h],[0,h]];for(const o of [-w,w])quad(s,point(f,0,o,bottom),point(f,1,o,bottom),point(f,1,o,top),point(f,0,o,top),tex);quad(s,point(f,0,-w,top),point(f,1,-w,top),point(f,1,w,top),point(f,0,w,top));for(const t of [0,1])quad(s,point(f,t,-w,bottom),point(f,t,w,bottom),point(f,t,w,top),point(f,t,-w,top));
   // Tiny non-letter original abstract brush marks on a few retaining-wall
   // segments only; no copied graffiti. Never paint traffic markings/fences.
   if(f.art){artCount++;for(const o of [-w-.006,w+.006])for(let k=0;k<3;k++){const ts=Array.from({length:10},(_,i)=>.22+i*.055);for(let i=1;i<ts.length;i++){const [a,b]=[ts[i-1],ts[i]],ha=h*(.37+.18*Math.sin(a*11+k*2)),hb=h*(.37+.18*Math.sin(b*11+k*2));quad(art,point(f,a,o,ha-.018),point(f,b,o,hb-.018),point(f,b,o,hb+.018),point(f,a,o,ha+.018));}}}
  }else{railSegments++;const w=.032;
   // Sloped top/bottom rails share exact segment endpoints; vertical posts
   // use geometric instances. Low link weave uses one cutout plane.
   for(const y of [.14,h-.06])quad(rails,point(f,0,0,y-w),point(f,1,0,y-w),point(f,1,0,y+w),point(f,0,0,y+w));
   if(f.finish==='mesh'){const u=f.length*3,v=h*3;quad(fence,point(f,0,0,.12),point(f,1,0,.12),point(f,1,0,h-.06),point(f,0,0,h-.06),[[0,0],[u,0],[u,v],[0,v]]);}
   for(let k=0,n=f.finish==='mesh'?1:Math.max(1,Math.ceil(f.length/.16));k<=n;k++){const t=k/n,p=point(f,t,0,h/2-.04);boxes.push({p,h:h+.08,width:k===0||k===n?.055:.025});}
  }
 }
 const add=(s,m)=>{if(!s.p.length)return;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(s.p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(s.uv,2));g.computeVertexNormals();const mesh=new THREE.Mesh(g,m);mesh.userData.atlantaPublicBarrier=true;group.add(mesh);};
 for(const [finish,s] of walls)add(s,materialsHere.wall[finish]);add(fence,materialsHere.mesh);add(rails,mat('#666d69'));add(art,mat('#b7b9a5'));
 if(boxes.length){const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),mat('#666d69'),boxes.length),o=new THREE.Object3D();for(let i=0;i<boxes.length;i++){const b=boxes[i];o.position.set(...b.p);o.scale.set(b.width,b.h,b.width);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);}mesh.userData.atlantaPublicBarrier=true;group.add(mesh);}
 return {wallSegments,railSegments,artCount,omitted:plan.omitted,capped:plan.capped,posts:boxes.length};
}
