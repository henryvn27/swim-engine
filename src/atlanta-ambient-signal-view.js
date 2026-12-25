import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {signalAxis,signalPhase} from './atlanta-ambient-controls.js';
import {laneSpec} from './atlanta-world-geometry.js';
import {meshHeightNear} from './atlanta-physical-region.js';
// Approximate roadside hardware for actual mapped signal nodes. Heads face
// each mapped incoming travel direction; no poles placed at lane center.
// Timing display uses the same independent estimated world clock as NPCs.
const colors={red:0xeb2626,yellow:0xf4b421,green:0x27d661};
const off={red:0x421511,yellow:0x443413,green:0x133e22};
const material=(color,emissive=null)=>new T.MeshStandardMaterial({color,roughness:.68,emissive:emissive??0x000000,emissiveIntensity:emissive?1.0:0});
// Place a roadside head only where its complete base clears actual road
// triangles at the same elevation. The intersection is often much wider
// than the inbound way's lane tag implies, especially at divided roads.
// Search bounded upstream/outer positions; omit a head rather than put
// an obstacle in a live lane. Geometry estimates, not surveyed poles.
export function signalPoleSite(district,point,dx,dz,spec){
 const mesh=[district.roadGround],side=[-dz,dx];
 for(const back of [3.5,6,9,12,16,20]){
  const ax=point[0]-dx*back,az=point[1]-dz*back,ref=district.terrainAt(ax,az);
  const roadY=meshHeightNear(mesh,ax,az,ref,5);
  if(roadY==null)continue;
  for(const extra of [1.25,2,3,4.5,6,8]){
   const offset=spec.width/2+extra,x=ax+side[0]*offset,z=az+side[1]*offset;
   // All samples include the actual pole base plus a 0.35 m margin.
   const occupied=[[0,0],[-.45,0],[.45,0],[0,-.45],[0,.45],[-.32,-.32],[-.32,.32],[.32,-.32],[.32,.32]].some(([sx,sz])=>meshHeightNear(mesh,x+sx,z+sz,roadY,2.25)!=null);
   if(occupied)continue;
   const y=(district.land?meshHeightNear([district.land],x,z,roadY,4):null)??district.terrainAt(x,z);
   if(!Number.isFinite(y)||Math.abs(y-roadY)>1.6)continue;
   return {x,y,z,roadY,back,offset};
  }
 }
 return null;
}
// Original mast-arm hardware inspired by common US signal assemblies.
// All elevations are visual estimates in the game; pole placement is
// computed from actual road triangles, never a real installation survey.
export function collectAtlantaSignalSites(data,district,cx,cz,{radius=560,maxHeads=100}={}){
 const controls=new Map((data.controls??[]).filter(c=>c.connected!==false&&c.tags.highway==='traffic_signals'&&Math.hypot(c.point[0]-cx,c.point[1]-cz)<radius).map(c=>[String(c.id),c])),rows=[],directions=new Map();
 for(const road of data.roads){const spec=laneSpec(road.tags);for(let i=0;i<road.nodes.length;i++){
  const id=String(road.nodes[i]),control=controls.get(id);if(!control)continue;
  const t=control.tags['traffic_signals:direction']??control.tags.direction;
  for(const step of [-1,1]){
   const j=i+step,forward=step===-1;if(j<0||j>=road.nodes.length||spec.oneWay===1&&!forward||spec.oneWay===-1&&forward||t==='forward'&&!forward||t==='backward'&&forward)continue;
   const p=road.points[i],q=road.points[j],d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(d<.02)continue;
   const dx=(p[0]-q[0])/d,dz=(p[1]-q[1])/d,used=directions.get(id)??[];
   if(used.some(r=>r[0]*dx+r[1]*dz>.88))continue;
   const site=signalPoleSite(district,control.point,dx,dz,spec);if(!site)continue;
   used.push([dx,dz]);directions.set(id,used);rows.push({site,spec,yaw:Math.atan2(-dx,-dz),node:id});
  }
 }}
 return rows.sort((a,b)=>Math.hypot(a.site.x-cx,a.site.z-cz)-Math.hypot(b.site.x-cx,b.site.z-cz)).slice(0,maxHeads);
}
export function createSignalViewAssets(){
 const materials=[material(0x60665e),material(0x242a27),...Object.values(colors).map(c=>material(c,c)),...Object.values(off).map(c=>material(c))];
 const pieces=[new T.BoxGeometry(.40,1.22,.26)];
 for(const y of [.37,0,-.37]){const hood=new T.BoxGeometry(.35,.075,.30);hood.translate(0,y+.15,.182);pieces.push(hood);}
 const housing=mergeGeometries(pieces,false);pieces.forEach(g=>g.dispose());
 const geometries=[new T.CylinderGeometry(.083,.125,1,10),housing,new T.SphereGeometry(.135,16,10),new T.CylinderGeometry(.045,.075,1,8)];
 return {materials,geometries,dispose(){materials.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose());}};
}
export function createAtlantaSignalHardware(site,spec,yaw,assets){
 const [pole,box,lens,arm]=assets.geometries,[poleMat,boxMat]=assets.materials,g=new T.Group();
 g.position.set(site.x,site.y,site.z);g.rotation.y=yaw;
 const roadHeight=site.roadY-site.y,top=roadHeight+6.7,mastY=roadHeight+6.46,headY=roadHeight+5.82;
 const mastLength=Math.max(2.3,site.offset-(spec.oneWay===0?spec.width*.25:spec.width*.23));
 const pm=new T.Mesh(pole,poleMat);pm.position.y=top/2;pm.scale.y=top;g.add(pm);
 const am=new T.Mesh(arm,poleMat);am.position.set(-mastLength/2,mastY,0);am.rotation.z=Math.PI/2;am.scale.y=mastLength;g.add(am);
 const bm=new T.Mesh(box,boxMat);bm.position.set(-mastLength,headY,0);g.add(bm);
 const lights={};for(const [i,name] of Object.keys(colors).entries()){const m=new T.Mesh(lens,assets.materials[5+i]);m.position.set(-mastLength,headY+.37-i*.37,.153);m.scale.z=.4;g.add(m);lights[name]=m;}
 return {head:g,lights};
}
// Static scenery uses a handful of instanced draws for the same hardware;
// active lights retain their independent per-approach phase materials.
export function createAtlantaStaticSignalView(rows){
 const root=new T.Group(),assets=createSignalViewAssets(),batches=new Map();
 for(const row of rows){const {head}=createAtlantaSignalHardware(row.site,row.spec,row.yaw,assets);head.updateMatrixWorld(true);
  head.traverse(q=>{if(!q.isMesh)return;const key=q.geometry.uuid+'|'+q.material.uuid,v=batches.get(key)??{g:q.geometry,m:q.material,matrices:[]};v.matrices.push(q.matrixWorld.clone());batches.set(key,v);});
 }
 for(const {g,m,matrices} of batches.values()){const mesh=new T.InstancedMesh(g,m,matrices.length);for(let i=0;i<matrices.length;i++)mesh.setMatrixAt(i,matrices[i]);root.add(mesh);}
 for(const g of assets.geometries)if(![...batches.values()].some(b=>b.g===g))g.dispose();for(const m of assets.materials)if(![...batches.values()].some(b=>b.m===m))m.dispose();
 return root;
}
export class AtlantaAmbientSignalView{
 constructor(scene,index,district,hero,{radius=460,maxHeads=100}={}){
  this.scene=scene;this.root=new T.Group();this.heads=[];this.last=-Infinity;
  this.assets=createSignalViewAssets();this.materials=this.assets.materials;this.geometries=this.assets.geometries;
  for(const id of index.signalIds){const c=index.byId.get(id);if(Math.hypot(c.point[0]-hero.x,c.point[1]-hero.z)>radius)continue;
   const directions=[];
   for(const e of index.inbound.get(id)??[]){const dx=(e.end[0]-e.start[0])/e.distance,dz=(e.end[1]-e.start[1])/e.distance,d=c.tags['traffic_signals:direction']??c.tags.direction;
    if(d==='forward'&&!e.forward||d==='backward'&&e.forward)continue;
    if(directions.some(q=>q.dx*dx+q.dz*dz>.88))continue;directions.push({e,dx,dz});
   }
   for(const {e,dx,dz} of directions){if(this.heads.length>=maxHeads)break;
    const spec=laneSpec(e.tags),site=signalPoleSite(district,c.point,dx,dz,spec);
    if(!site)continue;const hardware=createAtlantaSignalHardware(site,spec,Math.atan2(-dx,-dz),this.assets);
    this.heads.push({node:id,group:index.groups.get(id)??id,axis:signalAxis(e),approach:[dx,dz],site,...hardware});this.root.add(hardware.head);
   }
  }
  scene.add(this.root);this.update(0,true);
 }
 update(time,force=false){if(!force&&time-this.last<.12)return;this.last=time;
  for(const h of this.heads){const phase=signalPhase(h.group,h.axis,time);if(!force&&h.phase===phase)continue;h.phase=phase;for(const [i,name] of Object.keys(colors).entries())h.lights[name].material=this.materials[(name===phase?2:5)+i];}
 }
 dispose(){this.scene.remove(this.root);this.assets.dispose();}
}
