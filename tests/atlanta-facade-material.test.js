import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {facadeFinish,facadeUV,facadePixels,createFacadeMaterialCache} from '../src/atlanta-facade-material.js';
test('material class distinguishes brick, glass, roof and stone',()=>{
 assert.equal(facadeFinish({material:'brick'},'wall'),'brick');
 assert.equal(facadeFinish({material:'glass'},'wall'),'glass');
 assert.equal(facadeFinish({material:'brick'},'roof'),'roof');
 assert.equal(facadeFinish({material:'mixed'},'foundation'),'stone');
});
test('wall UV coordinates use world meters without changing positions',()=>{
 const g=new THREE.PlaneGeometry(.48,.48).toNonIndexed(),before=[...g.attributes.position.array];
 facadeUV(g,'brick');assert.deepEqual([...g.attributes.position.array],before);
 const uv=g.attributes.uv.array;assert.ok(Math.abs(Math.max(...uv)-Math.min(...uv)-1)<1e-5);
});
test('brick finish is deterministic and has physical relief contrast; shared materials reused',()=>{
 const a=facadePixels('brick'),b=facadePixels('brick');assert.deepEqual(a,b);
 const h=a.height.filter((_,i)=>i%4===0);assert.ok(Math.max(...h)-Math.min(...h)>65);
 const make=createFacadeMaterialCache(),m=make('#a85f50','brick');
 assert.equal(make('#a85f50','brick'),m);assert.equal(make('#b77f62','brick').map,m.map);assert.notEqual(make('#a85f50','roof').map,m.map);
 assert.equal(m.userData.atlantaSharedFacade,true);
});

test('reference-reviewed Fox masonry gets meter-based texture but lettering stays clean',async()=>{
 const {upgradeAtlantaLandmarkMaterials}=await import('../src/atlanta-render-quality.js');
 const root=new THREE.Group(),landmark=new THREE.Group();landmark.userData={landmark:true,model:'fox'};root.add(landmark);
 const wall=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),new THREE.MeshLambertMaterial({color:0xbc9c72})),sign=new THREE.Mesh(new THREE.BoxGeometry(1,1,.1),new THREE.MeshLambertMaterial({color:0xf6e8af}));
 landmark.add(wall,sign);const before=Array.from(wall.geometry.attributes.position.array),cache=createFacadeMaterialCache();
 upgradeAtlantaLandmarkMaterials(root,cache);
 assert.equal(wall.material,cache(0xbc9c72,'brick'));
 assert.equal(wall.geometry.attributes.uv.count,wall.geometry.attributes.position.count);
 assert.deepEqual(Array.from(wall.geometry.attributes.position.array),before);
 assert.equal(sign.material.map,null,'do not texture the lettering with generic brick');
});

test('procedural window texture has visible frame/reveal and distinct mullion layouts',async()=>{
 const {facadeWindowPixels,sceneFacadeWindowMaterial}=await import('../src/atlanta-facade-material.js');const p=facadeWindowPixels('punched'),q=facadeWindowPixels('storefront');assert.deepEqual(p,facadeWindowPixels('punched'));assert.notDeepEqual(p.color,q.color);
 const pixel=(d,x,y)=>Array.from(d.color.slice((y*d.size+x)*4,(y*d.size+x)*4+3)),sum=a=>a.reduce((n,x)=>n+x,0);assert(sum(pixel(p,2,32))<sum(pixel(p,6,32)));assert(sum(pixel(p,32,32))>sum(pixel(p,24,24)));
 const a=sceneFacadeWindowMaterial('punched'),b=sceneFacadeWindowMaterial('storefront');assert.equal(a,sceneFacadeWindowMaterial('punched'));assert.notEqual(a.map,b.map);assert(a.userData.atlantaSharedFacade);assert.equal(a.map.generateMipmaps,true);
});

test('generic window depth stays in original atlas budget; masonry edges remain thin and storefront unchanged',async()=>{
 const {facadeWindowPixels,sceneFacadeWindowMaterial}=await import('../src/atlanta-facade-material.js'),{createHash}=await import('node:crypto');
 const profiles=['punched','institutional','curtain','storefront','parking','clerestory'];
 const pixel=(d,x,y)=>Array.from(d.color.slice((y*d.size+x)*4,(y*d.size+x)*4+3)),l=a=>a.reduce((n,v)=>n+v,0);
 for(const profile of profiles){const p=facadeWindowPixels(profile),m=sceneFacadeWindowMaterial(profile);
  assert.equal(p.size,64);assert.equal(p.color.byteLength,64*64*4);assert.equal(m.map.image.width,64);assert.equal(m.map.image.height,64);assert.ok(m.isMeshLambertMaterial);
  assert.equal(m.normalMap,null);assert.equal(m.transparent,false);assert.equal(m.map.generateMipmaps,true);assert.equal(m,sceneFacadeWindowMaterial(profile));
  assert(p.color.every((v,i)=>i%4!==3||v===255));
 }
 const p=facadeWindowPixels('institutional');
 assert(l(pixel(p,28,4))>l(pixel(p,28,12)),'light horizontal stone sill with dark inset pane');
 assert(l(pixel(p,26,60))>l(pixel(p,26,52)),'light upper lintel without thick perimeter');
 assert(l(pixel(p,2,30))<l(pixel(p,5,30)),'narrow dark reveal, not wide black frame');
 assert(l(pixel(p,18,48))>l(pixel(p,18,18)),'subtle reflected-sky variation');
 const storefront=facadeWindowPixels('storefront');
 assert.equal(createHash('sha256').update(storefront.color).digest('hex'),'03ca3565f092ebf2bf0850e16696a80513df06a8e5dd00751458e2b08b626a85');
});
