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
