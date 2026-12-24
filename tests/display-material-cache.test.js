import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {DisplayMaterialCache} from '../src/display-material-cache.js';
test('display has separate stable material identity but shares all current visual inputs',()=>{
 const scene=new T.Scene(),cache=new DisplayMaterialCache(),material=new T.MeshStandardMaterial({color:0xffcc77});
 const custom=()=>{};material.onBeforeCompile=custom;material.customProgramCacheKey=()=> 'test-program';
 const mesh=new T.Mesh(new T.BoxGeometry(),material);scene.add(mesh);
 let variant;
 cache.swap(scene,()=>{variant=mesh.material;assert.notEqual(variant,material);assert.equal(variant.color,material.color);assert.equal(variant.onBeforeCompile,custom);});
 assert.equal(mesh.material,material);
 material.color.setHex(0x00aa11);material.opacity=.42;material.needsUpdate=true;
 cache.swap(scene,()=>{assert.equal(mesh.material,variant);assert.equal(variant.color.getHex(),material.color.getHex());assert.equal(variant.opacity,.42);});
 assert.equal(mesh.material,material);
 let disposed=false;variant.addEventListener('dispose',()=>{disposed=true;});material.dispose();assert(disposed);
});
test('original material and arrays are restored after render throws',()=>{
 const scene=new T.Scene(),cache=new DisplayMaterialCache(),m=new T.MeshBasicMaterial(),materials=[m,m],mesh=new T.Mesh(new T.BoxGeometry(),materials);scene.add(mesh);
 assert.throws(()=>cache.swap(scene,()=>{assert.notEqual(mesh.material,materials);assert.equal(mesh.material[0],mesh.material[1]);throw Error('render failure');}),/render failure/);
 assert.equal(mesh.material,materials);
});
test('shader materials share source uniforms rather than stale copies',()=>{
 const scene=new T.Scene(),cache=new DisplayMaterialCache(),source=new T.ShaderMaterial({uniforms:{value:{value:1}}}),mesh=new T.Mesh(new T.BoxGeometry(),source);scene.add(mesh);
 cache.swap(scene,()=>{assert.equal(mesh.material.uniforms,source.uniforms);});
 source.uniforms.value.value=3;cache.swap(scene,()=>assert.equal(mesh.material.uniforms.value.value,3));
});
