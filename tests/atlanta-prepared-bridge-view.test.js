import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createAtlantaSceneBuilder} from '../src/atlanta-world-renderer.js';
const data={roads:[],paths:[],controls:[]},sidewalk={sidewalk:[],curb:[],verge:[],walkway:[],brickWalkway:[],concreteWalkway:[],bridgeWalkway:[]};
const prepared=[{color:'#123456',vertices:[0,0,0,1,0,0,0,0,1]}];
function render(prebuilt,visual){
 const group=new THREE.Group(),builder=createAtlantaSceneBuilder(()=>0,c=>new THREE.MeshLambertMaterial({color:c}));
 builder.surfaceAndPaint(data,group,0,0,prebuilt,sidewalk,visual);
 const meshes=[];group.traverse(o=>{if(o.isMesh)meshes.push([o.material.color.getHexString(),Array.from(o.geometry.attributes.position.array)]);});
 group.traverse(o=>o.geometry?.dispose());return meshes;
}
test('trusted prepared bridge batches are consumed in prebuilt driving view, not generic neighborhood view',()=>{
 assert.deepEqual(render([],prepared).filter(([color])=>color==='123456'),[['123456',prepared[0].vertices]]);
 assert(!render(null,prepared).some(([color])=>color==='123456'));
});
test('missing or invalid prepared visual rows fall back atomically to ordinary bridge build',()=>{
 const fallback=render([],null);
 for(const candidate of [undefined,null,{},[...prepared,{color:'#654321',vertices:[0,0,0]}],[{color:'#123456',vertices:[0,0,0,1,NaN,0,0,0,1]}],[{color:'invalid',vertices:prepared[0].vertices}],[{color:'#123456',vertices:new Array(9)}],new Array(1)]){
  assert.deepEqual(render([],candidate),fallback);
 }
 assert.deepEqual(render([],[]),fallback);
});
