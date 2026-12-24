import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Box3} from 'three';
import {makeWorkshop,showWorkshopWalls} from '../src/garage-stage.js';
test('workshop walls, lift posts and equipment stay out of the display bay',()=>{
 const workshop=makeWorkshop();
 let meshes=0;workshop.traverse(mesh=>{
  if(!mesh.isMesh)return;meshes++;
  if(mesh.position.y<.10||mesh.position.y>=3.4)return;
  const a=new Box3().setFromObject(mesh);
  assert(a.max.x<-1.36||a.min.x>1.36||a.max.z<-3.2||a.min.z>3.2,mesh.name||String(mesh.position.toArray()));
 });
 assert(meshes<100,'Workshop stays lightweight');
 assert(workshop.getObjectByName('Workshop roller door'));
 assert(workshop.getObjectByName('Tool chest'));
});

test('default view sees the working bay and orbit cameras do not shoot through walls',()=>{
 const workshop=makeWorkshop();
 const sides=['Negative Z','Positive Z','Positive X'].map(side=>workshop.getObjectByName(side+' workshop wall'));
 showWorkshopWalls(workshop,{x:-10,z:-10});assert.deepEqual(sides.map(s=>s.visible),[false,true,true]);
 showWorkshopWalls(workshop,{x:10,z:10});assert.deepEqual(sides.map(s=>s.visible),[true,false,false]);
 assert(workshop.getObjectByName('Service lift post'));
 assert(workshop.getObjectByName('Parts bin'));
});
