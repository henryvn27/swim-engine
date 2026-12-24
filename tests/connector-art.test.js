import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {addRetainingWall,addConnectorOverpass,addTunnelInterior,addTunnelPortal,addSkylineLandmark,skylineLotReserved} from '../src/connector-art.js';
import {center} from '../src/sim.js';
import {MERGE,TUNNEL} from '../src/connector.js';

const bounds=m=>new T.Box3().setFromObject(m);
const four=(m,a,b)=>{assert(m.geometry.attributes.position.count>0);for(const p of m.geometry.attributes.position.array)assert(Number.isFinite(p));const t=bounds(m);assert(t.min.z>=-b-.001&&t.max.z<=-a+.001);return t;};
test('retaining shell is fully finite with at most four batched materials per chunk',()=>{
 const group=new T.Group();addRetainingWall(group,480,528,-35,18.2,4.2,center);
 assert(group.children.length>13);group.children.forEach(m=>four(m,479.8,530));
 assert(new Set(group.children.map(m=>m.material)).size<=4);
 const [shell]=group.children,uv=shell.geometry.attributes.uv;
 assert.equal(shell.material.map.image.width,256);assert.notEqual(uv.getX(0),uv.getX(uv.count-2));
 assert.equal(uv.getY(0),0);assert.equal(uv.getY(1),1);
});
test('connector overpass art preserves entire through lane clearance and uses no new lights',()=>{
 const group=new T.Group(),z=MERGE.overpass,x=center(z);
 addConnectorOverpass(group,z,-39,18,-11.2,center,new T.MeshBasicMaterial());
 assert(group.children.length>=55);
 for(const mesh of group.children){assert(mesh.isMesh);const a=bounds(mesh);if(a.min.x<x+9.25&&a.max.x>x-9.25)assert(a.min.y>4.8);}
});
test('portal and tunnel trim do not block running lanes and preserve light cadence',()=>{
 const group=new T.Group(),tl=-10.5,tr=12,h=TUNNEL.ceiling;
 addTunnelInterior(group,804,858,tl,tr,h,center);
 const housings=group.children.filter(c=>c.geometry.type==='BoxGeometry'&&c.geometry.parameters.depth===2.05);
 assert(housings.length>=8);
 for(const m of housings){assert(Math.abs((-m.position.z-10)/10.5-Math.round((-m.position.z-10)/10.5))<.000001);assert(bounds(m).min.y>5.4);}
 for(const z of [TUNNEL.start,TUNNEL.end]){
  const portal=new T.Group();addTunnelPortal(portal,z,z===TUNNEL.start,tl,tr,h,center);
  const x=center(z);for(const m of portal.children){const a=bounds(m);if(a.min.x<x+9.25&&a.max.x>x-9.25)assert(a.min.y>=h-.001);}
 }
});
test('the authored landmark lots exclude procedural overlaps and have two distinct profiles',()=>{
 const mats=Array.from({length:6},()=>new T.MeshStandardMaterial());
 assert(skylineLotReserved(1104,1152,1));assert(!skylineLotReserved(1104,1152,-1));
 const box=(w,h,d)=>new T.BoxGeometry(w,h,d),roof=(w,d)=>new T.BoxGeometry(w,.1,d);
 const group=new T.Group();addSkylineLandmark(group,1104,1152,center,box,roof,mats);
 assert(bounds(group).max.y>150);
 const round=new T.Group();addSkylineLandmark(round,1200,1248,center,box,roof,mats);
 assert(round.children.some(c=>c.geometry.type==='CylinderGeometry'&&c.geometry.parameters.radialSegments===24));
 assert(bounds(round).max.y<bounds(group).max.y-30);
});
