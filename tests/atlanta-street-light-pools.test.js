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
