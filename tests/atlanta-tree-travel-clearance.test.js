import test from 'node:test';
import assert from 'node:assert/strict';
import {treeTravelIndex,fitTreeTravelClearance,TREE_TRAVEL_CLEARANCE} from '../src/atlanta-tree-travel-clearance.js';
import {treeCrownBands,treeCrownGeometry,TREE_PROFILES,addTreeMeshes} from '../src/atlanta-tree-models.js';
import * as THREE from 'three';
const rect=(x0,z0,x1,z1,y)=>[x0,y,z0,x1,y,z0,x0,y,z1,x0,y,z1,x1,y,z0,x1,y,z1];
const road=(vertices,flags={})=>({vertices,layer:0,...flags});
function fit(tree,index){return fitTreeTravelClearance(tree,0,index,treeCrownBands('oak'),TREE_PROFILES.oak.base);}
const tree={x:-1.4,z:0,cx:-1.4,cz:0,crownRadius:3,radius:3,height:9,crownBase:2.5,species:'oak',visualProfile:'oak'};
test('whole crown and branch radial bands include every actual leaf card edge at both LODs',()=>{
 for(const kind of Object.keys(TREE_PROFILES))for(const near of [false,true]){
  const bands=treeCrownBands(kind),g=treeCrownGeometry(kind,near),p=g.attributes.position;
  for(let i=0;i<p.count;i+=3)for(let k=0;k<3;k++)for(let t=0;t<=1;t+=.1){
   const a=(i+k),b=i+(k+1)%3,y=(p.getY(a)*(1-t)+p.getY(b)*t+1)/2,r=Math.hypot(p.getX(a)*(1-t)+p.getX(b)*t,p.getZ(a)*(1-t)+p.getZ(b)*t),band=bands[Math.max(0,Math.min(7,Math.floor(y*8)))];
   assert(r<=band.radius+1e-6,kind+' '+near+' r='+r+' v='+band.radius);
  }
  g.dispose();
 }
});
test('source tree identity and height retained while low road crown is fit against actual 3D road',()=>{
 const index=treeTravelIndex([road(rect(0,-8,8,8,0))]),f=fit(tree,index);
 assert(f.travelTrimmed&&!f.travelClearanceUnresolved);assert.equal(f.x,tree.x);assert.equal(f.z,tree.z);assert.equal(f.height,tree.height);assert.equal(f.crownBase,tree.crownBase);assert.equal(f.radius,tree.radius);assert(f.crownRadius>1);assert(f.travelRetained>.4);
 const hFraction=(f.height-f.renderCrownBase)/(tree.height-tree.crownBase);
 const aspectRatio=(f.crownRadius/tree.crownRadius)/hFraction;
 assert(hFraction>=.55-1e-7);assert(aspectRatio>=.55-1e-7&&aspectRatio<=1.30+1e-7);
 const g=new THREE.Group(),mat=c=>new THREE.MeshLambertMaterial({color:c});
 addTreeMeshes([f],g,()=>0,mat,0,0);
 const m=new THREE.Matrix4(),v=new THREE.Vector3();
 for(const o of g.children.filter(o=>o.name.startsWith('tree-crowns-')||o.name.startsWith('tree-branches-'))){
  o.getMatrixAt(0,m);const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m);if(v.x>=0&&v.x<=8&&Math.abs(v.z)<=8)assert(v.y>TREE_TRAVEL_CLEARANCE.road-.001,'intrusive vertex '+v.toArray());}
 }
 assert.equal(g.children.filter(o=>o.name.startsWith('tree-trunks-')).reduce((n,o)=>n+o.count,0),1);
 g.traverse(o=>o.geometry?.dispose());
});
test('legitimate high crown and tree below actual bridge or above tunnel are not arbitrarily trimmed',()=>{
 const groundRoad=treeTravelIndex([road(rect(0,-8,8,8,0))]);
 const high={...tree,crownBase:5};assert.equal(fit(high,groundRoad),high);
 const bridge=treeTravelIndex([road(rect(-8,-8,8,8,12),{layer:1,structure:{thickness:1}})]);
 assert.equal(fit(tree,bridge),tree);
 const tunnel=treeTravelIndex([road(rect(-8,-8,8,8,-2),{layer:-1,tunnel:true})]);assert.equal(fit(tree,tunnel),tree);
 const lowBridge=treeTravelIndex([road(rect(0,-8,8,8,4),{layer:1,structure:{thickness:1}})]);
 assert(fit(tree,lowBridge).travelTrimmed);
});
test('path and street require different clearance; physical foliage over empty plaza is untouched',()=>{
 const sidewalk=treeTravelIndex([],{walkway:rect(0,-8,8,8,0)}),source={...tree,crownBase:2.55};
 assert.equal(fit(source,sidewalk),source);
 const low={...tree,crownBase:1.5};assert(fit(low,sidewalk).travelTrimmed);
 assert.equal(fit(tree,treeTravelIndex([],{curb:rect(0,-8,8,8,0)})),tree);
});
test('incompatible source tree on a deck is flagged instead of erased or claimed clear',()=>{
 const source={...tree,cx:1,cz:1,height:3},bad=treeTravelIndex([road(rect(-8,-8,8,8,0))]);const result=fit(source,bad);
 assert(result.travelClearanceUnresolved);assert.equal(result.x,source.x);assert.equal(result.height,source.height);assert.equal(result.crownRadius,source.crownRadius);
});
