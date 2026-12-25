import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {makeAtlantaStreetLightPools} from '../src/atlanta-street-light-pools.js';

function fixtures(){
 const scene=new THREE.Scene(),group=new THREE.Group(),o=new THREE.Object3D();
 const heads=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial(),7);
 heads.userData.atlantaLampHead=true;
 [0,10,20,30,40,50,100].forEach((x,i)=>{o.position.set(x,7,0);o.updateMatrix();heads.setMatrixAt(i,o.matrix);});
 group.position.set(10,0,10);group.add(heads);scene.add(group);
 return {scene,group};
}
test('nearest mapped lamp heads receive bounded actual downward light, no extra positions',()=>{
 const {scene,group}=fixtures(),pool=makeAtlantaStreetLightPools(scene);
 pool.set(group,1);pool.position({position:new THREE.Vector3(15,3,10)});
 const active=scene.children.filter(o=>o.isSpotLight);
 assert.equal(active.length,4);
 assert.deepEqual(active.map(o=>o.position.x),[10,20,30,40]);
 for(const l of active){assert.equal(l.position.y,6.95);assert.equal(l.position.z,10);assert.ok(l.intensity>0);assert.ok(l.distance>7);assert.ok(l.target.position.y<l.position.y);assert.equal(l.castShadow,false);}
 pool.position({position:new THREE.Vector3(110,3,10)});
 assert.deepEqual(active.filter(o=>o.intensity>0).map(o=>o.position.x),[110,60,50]);
});
test('day removes lights entirely; empty streamed group clears all previous light sources',()=>{
 const {scene,group}=fixtures(),pool=makeAtlantaStreetLightPools(scene);
 pool.set(group,.23);pool.position({position:new THREE.Vector3(10,3,10)});
 assert.ok(scene.children.some(o=>o.isSpotLight&&o.intensity>0));
 pool.set(new THREE.Group(),1);pool.position({position:new THREE.Vector3(10,3,10)});
 assert.ok(scene.children.every(o=>!o.isSpotLight||o.intensity===0));
 pool.set(group,0);assert.ok(scene.children.every(o=>!o.isSpotLight));
});
test('lower post-top lighting and softer penumbra preserve a restrained local glow',()=>{
 const {scene,group}=fixtures(),pool=makeAtlantaStreetLightPools(scene);
 const post=new THREE.InstancedMesh(new THREE.CylinderGeometry(.5,.5,1),new THREE.MeshBasicMaterial(),1);
 post.userData.atlantaLampHead=true;
 post.setMatrixAt(0,new THREE.Matrix4().makeTranslation(5,4.2,0));group.add(post);
 pool.set(group,1);pool.position({position:new THREE.Vector3(15,3,10)});
 const active=scene.children.filter(o=>o.isSpotLight&&o.intensity>0);
 assert.equal(active[0].intensity,120);
 assert.ok(active.slice(1).every(l=>l.intensity===300));
 assert.ok(active.every(l=>l.penumbra>=.9));
});

test('approved short-arm lens aiming excludes near shaft, lights path, and leaves all other heads unchanged',()=>{
 const scene=new THREE.Scene(),group=new THREE.Group(),head=new THREE.InstancedMesh(new THREE.CylinderGeometry(.5,.5,1),new THREE.MeshBasicMaterial(),3);
 head.userData.atlantaLampHead=true;head.userData.atlantaParkLampAim=[[1,0],[-1,0],null];
 [0.62,19.38,40].forEach((x,i)=>head.setMatrixAt(i,new THREE.Matrix4().makeTranslation(x,4.075,0)));group.add(head);
 const pool=makeAtlantaStreetLightPools(scene);pool.set(group,1);pool.position({position:new THREE.Vector3(20,1,0)});
 const lights=scene.children.filter(o=>o.isSpotLight),near=lights.find(l=>Math.abs(l.position.x-.62)<.001),opposite=lights.find(l=>Math.abs(l.position.x-19.38)<.001),plain=lights.find(l=>Math.abs(l.position.x-40)<.001);
 assert.equal(lights.length,4);assert.equal(near.intensity,120);assert.equal(opposite.intensity,120);assert.equal(plain.intensity,120);assert.equal(plain.target.position.x,40);assert.equal(plain.target.position.y,plain.position.y+.05-9);
 const axis=l=>l.target.position.clone().sub(l.position).normalize(),cone=l=>Math.cos(l.angle),direction=(l,x,y,z)=>new THREE.Vector3(x,y,z).sub(l.position).normalize();
 for(const [light,stem,sign] of [[near,0,1],[opposite,20,-1]]){
  assert.equal(light.castShadow,false);assert.equal(light.angle,.96);assert.equal(light.penumbra,.92);
  assert(Math.abs(light.position.y-4.025)<.001);assert(axis(light).x*sign>.4&&axis(light).x*sign<.5);
  assert(axis(light).dot(direction(light,stem,3.45,0))<cone(light),'near shaft outside the outer cone');
  assert(axis(light).dot(direction(light,stem+sign*3.8,0,0))>Math.cos(.25),'ground path comfortably in beam');
 }
 assert.equal(lights.filter(l=>l.intensity>0).length,3);
});
