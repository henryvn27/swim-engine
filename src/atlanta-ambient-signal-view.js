import * as T from 'three';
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
export class AtlantaAmbientSignalView{
 constructor(scene,index,district,hero,{radius=460,maxHeads=100}={}){
  this.scene=scene;this.root=new T.Group();this.heads=[];this.last=-Infinity;
  this.materials=[material(0x60665e),material(0x242a27),...Object.values(colors).map(c=>material(c,c)),...Object.values(off).map(c=>material(c))];
  this.geometries=[new T.CylinderGeometry(.065,.09,4.5,8),new T.BoxGeometry(.34,1.03,.27),new T.SphereGeometry(.108,12,8)];
  const [pole,box,lens]=this.geometries,[poleMat,boxMat]=this.materials;
  for(const id of index.signalIds){const c=index.byId.get(id);if(Math.hypot(c.point[0]-hero.x,c.point[1]-hero.z)>radius)continue;
   const directions=[];
   for(const e of index.inbound.get(id)??[]){const dx=(e.end[0]-e.start[0])/e.distance,dz=(e.end[1]-e.start[1])/e.distance,d=c.tags['traffic_signals:direction']??c.tags.direction;
    if(d==='forward'&&!e.forward||d==='backward'&&e.forward)continue;
    if(directions.some(q=>q.dx*dx+q.dz*dz>.88))continue;directions.push({e,dx,dz});
   }
   for(const {e,dx,dz} of directions){if(this.heads.length>=maxHeads)break;
    const spec=laneSpec(e.tags),site=signalPoleSite(district,c.point,dx,dz,spec);
    if(!site)continue;const g=new T.Group();g.position.set(site.x,site.y,site.z);
    // Local +Z is lamp face; face the approaching car (opposite motion).
    g.rotation.y=Math.atan2(-dx,-dz);const pm=new T.Mesh(pole,poleMat);pm.position.y=2.25;g.add(pm);
    const bm=new T.Mesh(box,boxMat);bm.position.y=4.35;g.add(bm);
    const lights={};for(const [i,name] of Object.keys(colors).entries()){const m=new T.Mesh(lens,this.materials[5+i]);m.position.set(0,4.65-i*.31,.158);m.scale.z=.40;g.add(m);lights[name]=m;}
    this.heads.push({node:id,group:index.groups.get(id)??id,axis:signalAxis(e),approach:[dx,dz],site,head:g,lights});this.root.add(g);
   }
  }
  scene.add(this.root);this.update(0,true);
 }
 update(time,force=false){if(!force&&time-this.last<.12)return;this.last=time;
  for(const h of this.heads){const phase=signalPhase(h.group,h.axis,time);if(!force&&h.phase===phase)continue;h.phase=phase;for(const [i,name] of Object.keys(colors).entries())h.lights[name].material=this.materials[(name===phase?2:5)+i];}
 }
 dispose(){this.scene.remove(this.root);this.materials.forEach(m=>m.dispose());this.geometries.forEach(g=>g.dispose());}
}
