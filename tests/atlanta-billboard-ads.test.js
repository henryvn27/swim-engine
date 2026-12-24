import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {resolveAtlantaAd,prepareAtlantaBillboardAds,assignAtlantaAd,applyAtlantaBillboardAd} from '../src/atlanta-billboard-ads.js';
test('fictional billboard creative registry validates slot and switches both LOD surfaces without any remote endpoint',async()=>{
 assert.equal(resolveAtlantaAd('88727583').name,'Scoutly');assert.equal(resolveAtlantaAd('88727583','pomelo').name,'Pomelo');assert.throws(()=>resolveAtlantaAd('fake','scoutly'));assert.throws(()=>resolveAtlantaAd('88727583','arbitrary-external'));
 const loaded=new Map();
 await prepareAtlantaBillboardAds({loader:{async loadAsync(url){assert.match(url,/assets\/atlanta-ads\/(scoutly|pomelo)-portrait\.webp$/);const t=new THREE.Texture();loaded.set(url,t);return t;}}});
 const model=new THREE.Group();model.userData.osmId='88727583';
 for(let i=0;i<2;i++){const plane=new THREE.Mesh(new THREE.PlaneGeometry(7.62,24.384),new THREE.MeshBasicMaterial({color:0x24282c}));plane.name='corey-billboard-surface';model.add(plane);}
 assert.equal(applyAtlantaBillboardAd(model),2);const a=model.children[0].material.map;assert.ok(a&&a===model.children[1].material.map);
 assignAtlantaAd('88727583','pomelo');assert.equal(applyAtlantaBillboardAd(model),2);assert.notEqual(model.children[0].material.map,a);assert.equal(model.children[0].material.map,model.children[1].material.map);
 assignAtlantaAd('88727583',null);applyAtlantaBillboardAd(model);assert.ok(model.children.every(x=>x.material.map===null));assignAtlantaAd('88727583','scoutly');
});
