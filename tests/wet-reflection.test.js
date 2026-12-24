import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshStandardMaterial,PerspectiveCamera,Scene,Object3D} from 'three';
import {makeWetReflection,useSceneReflection} from '../src/wet-reflection.js';

test('planar reflections require explicit High and rain',()=>{
 assert.equal(useSceneReflection('high','rain'),true);
 for(const [quality,weather] of [['auto','rain'],['compatibility','rain'],['high','dry'],['high','snow']]){
  assert.equal(useSceneReflection(quality,weather),false);
 }
});

test('one low-resolution pass captures the mirror scene and restores projected effects',()=>{
 const scene=new Scene(),camera=new PerspectiveCamera(60,2,.1,300),rain=new Object3D();
 camera.position.set(0,3,6);camera.lookAt(0,0,-10);
 scene.add(rain);
 const material=new MeshStandardMaterial();
 const dataset={};
 let captureCount=0,target=null;
 const renderer={domElement:{dataset},
  extensions:{has:key=>key==='EXT_color_buffer_float'},
  xr:{enabled:false},shadowMap:{autoUpdate:true},
  state:{buffers:{depth:{setMask(){}}}},
  getRenderTarget:()=>target,
  setRenderTarget:t=>{target=t;},
  render:(mirrorScene,mirrorCamera)=>{
   captureCount++;
   assert.equal(mirrorScene,scene);
   assert.ok(mirrorCamera.position.y<0);
   assert.equal(rain.visible,false);
   assert.deepEqual([target.width,target.height,target.samples],[512,256,0]);
  }
 };
 const reflection=makeWetReflection(material,renderer);
 const shader={uniforms:{},vertexShader:'#include <worldpos_vertex>',fragmentShader:'#include <tonemapping_fragment>'};
 material.onBeforeCompile(shader,renderer);
 assert.match(shader.vertexShader,/wetWorldToTexture/);
 assert.match(shader.fragmentShader,/texture2D\( wetScene/);
 reflection.render(scene,camera,1/60,'auto','rain','night',[rain]);
 assert.equal(captureCount,0);
 assert.equal(dataset.roadReflection,'off');
 reflection.render(scene,camera,0,'high','rain','night',[rain]);
 assert.equal(dataset.roadReflection,'planar');
 assert.equal(dataset.roadReflectionPasses,'1');
 assert.equal(captureCount,1);
 assert.equal(rain.visible,true);
 assert.equal(target,null);
 assert.ok(shader.uniforms.wetSceneAmount.value>0);
 reflection.render(scene,camera,1/60,'high','rain','night',[rain]);
 assert.equal(captureCount,1);
 reflection.render(scene,camera,1/60,'high','rain','night',[rain]);
 assert.equal(captureCount,2);
 reflection.render(scene,camera,1/60,'compatibility','rain','night',[rain]);
 assert.equal(shader.uniforms.wetSceneAmount.value,0);
 assert.equal(captureCount,2);
});
