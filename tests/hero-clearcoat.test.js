import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,Mesh,BoxGeometry,MeshStandardMaterial,MeshPhysicalMaterial,Texture} from 'three';
import {enhanceHeroClearcoat} from '../src/hero-clearcoat.js';
const paintName='nightline-body_Carpaint Simple Ruby_0';
function fixture(){
 const root=new Group(),geo=new BoxGeometry(),map=new Texture();
 const paint=new MeshStandardMaterial({name:paintName,color:0x660021,roughness:.36,metalness:.38,map,envMapIntensity:.90});
 const glass=new MeshStandardMaterial({name:'glass_window',color:0x202830});
 const a=new Mesh(geo,paint),b=new Mesh(geo,[paint,glass]),other=new Mesh(geo,glass);
 root.add(a,b,other);return {root,paint,glass,a,b,other,paintMaterials:[paint],map,geo};
}
test('shared Porsche material gets one physical clearcoat replacement; base PBR and lamp/glass identity unchanged',()=>{
 const {root,paint,glass,a,b,other,paintMaterials,map,geo}=fixture();
 assert.equal(enhanceHeroClearcoat(root,paintMaterials,'porsche',true),2);
 const m=paintMaterials[0];
 assert(m.isMeshPhysicalMaterial);assert.deepEqual(m.defines,{STANDARD:'',PHYSICAL:''});
 assert.equal(m.clearcoat,.82);assert.equal(m.clearcoatRoughness,.17);
 assert.equal(m.map,map);assert.equal(m.roughness,paint.roughness);assert.equal(m.metalness,paint.metalness);
 assert.equal(m.color.getHex(),paint.color.getHex());assert.equal(m.envMapIntensity,paint.envMapIntensity);
 assert.equal(a.material,m);assert.equal(b.material[0],m);assert.equal(b.material[1],glass);assert.equal(other.material,glass);assert.equal(a.geometry,geo);
 assert.equal(paint.isMeshPhysicalMaterial,undefined);
 const color=paint.color.getHex();m.color.setHex(0x112233);assert.equal(paint.color.getHex(),color);
 assert.equal(enhanceHeroClearcoat(root,paintMaterials,'porsche',true),0);
});
test('default is inert, unknown cars and existing physical coat preserved',()=>{
 const {root,paint,a,paintMaterials}=fixture();
 assert.equal(enhanceHeroClearcoat(root,paintMaterials,'porsche'),0);
 assert.equal(enhanceHeroClearcoat(root,paintMaterials,'concept',true),0);
 assert.equal(a.material,paint);
 const physical=new MeshPhysicalMaterial({name:'SWIMCarPaint',clearcoat:1,clearcoatRoughness:0});
 a.material=physical;assert.equal(enhanceHeroClearcoat(root,[physical],'mustang',true),0);
 assert.equal(a.material,physical);assert.equal(physical.clearcoat,1);
});
test('Mustang exact named paint only, custom shader/transparent/unknown names fail closed',()=>{
 const {root,paint,a,paintMaterials}=fixture();paint.name='SWIMCarPaint';paint.onBeforeCompile=()=>{};
 assert.equal(enhanceHeroClearcoat(root,paintMaterials,'mustang',true),0);
 paint.onBeforeCompile=MeshStandardMaterial.prototype.onBeforeCompile;paint.transparent=true;
 assert.equal(enhanceHeroClearcoat(root,paintMaterials,'mustang',true),0);
 paint.transparent=false;paint.name='SWIMContrastPaint';assert.equal(enhanceHeroClearcoat(root,paintMaterials,'mustang',true),0);
 paint.name='SWIMCarPaint';assert.equal(enhanceHeroClearcoat(root,paintMaterials,'mustang',true),2);assert(a.material.isMeshPhysicalMaterial);
});
