import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
import {createFleetWreck,incidentWreckTier,fireParticleOrigin} from '../src/fleet-wreck.js';
import {fireVehicles,fireClosureAhead} from '../src/work-zone.js';
const actor=fireVehicles(fireClosureAhead(43,0))[1];
function fixture(){const bodyMat=new T.MeshStandardMaterial({name:'carpaint',color:0xaaaaaa,roughness:.3,metalness:.5}),glassMat=new T.MeshStandardMaterial({name:'glass',color:0x17293a}),lampMat=new T.MeshStandardMaterial({name:'TeslaHeadlightLens',emissive:0xffffff,emissiveIntensity:3});
 const body=new T.BoxGeometry(1.84,.8,4.45);body.translate(0,.4,0);const glass=new T.BoxGeometry(1.4,.63,2);glass.translate(0,1.115,.1);
 const lamp=new T.BoxGeometry(.2,.2,.1);lamp.translate(0,.5,-2.16);
 return [new T.Mesh(body,bodyMat),new T.Mesh(glass,glassMat),new T.Mesh(lamp,lampMat)].map(mesh=>({mesh,local:new T.Matrix4()}));}
test('real fleet model is material-isolated and existing collider untouched',()=>{
 const batches=fixture(),before=JSON.stringify(actor),m=createFleetWreck(batches,actor);assert(m);assert.equal(m.group.name,'RoadsideWreck');assert.equal(m.model.children.length,3);assert.equal(m.model.children[0].geometry,batches[0].mesh.geometry);assert.notEqual(m.model.children[0].material,batches[0].mesh.material);assert.equal(batches[2].mesh.material.emissiveIntensity,3);assert.equal(m.model.children[2].material.emissiveIntensity,0);
 assert.deepEqual(JSON.stringify(actor),before);const box=new T.Box3().setFromObject(m.group),s=box.getSize(new T.Vector3());assert(s.x<=actor.width+1e-6&&s.y<=actor.height+1e-6&&s.z<=actor.length+1e-6);assert(Math.abs(box.min.y)<1e-6);
 const shader={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <map_fragment>\n#include <roughnessmap_fragment>\n#include <metalnessmap_fragment>'};m.model.children[0].material.onBeforeCompile(shader);assert.match(shader.fragmentShader,/wreckChar/);assert.doesNotMatch(shader.vertexShader,/aBrake|aSignal/);
 const tier=incidentWreckTier(new Map([['sedan-mobile',batches],['sedan-low',batches]]));assert.equal(tier,'sedan-low');assert.equal(incidentWreckTier(new Map([['sedan-mobile',batches],['sedan',batches]]),true),'sedan-mobile');assert.equal(incidentWreckTier(new Map([['prius',batches]])),null);
});
test('flame origin actual hood and incident yaw transforms; bad geometry safely abstains',()=>{
 const m=createFleetWreck(fixture(),actor);assert(m.anchor.z<-.9&&m.anchor.z>-2.15);assert(m.anchor.y>.7&&m.anchor.y<1.1);m.group.position.set(10,0,-50);m.group.rotation.y=.19;const world=fireParticleOrigin(m.group,m.anchor);const local=world.clone().sub(m.group.position).applyAxisAngle(new T.Vector3(0,1,0),-.19);assert(local.distanceTo(m.anchor)<1e-9);
 assert.equal(createFleetWreck([],actor),null);assert.equal(createFleetWreck(fixture(),{...actor,type:'truck'}),null);
});
import {load} from './decode-fleet.mjs';
import {rigTeslaWheels,removeTeslaFrontPlate} from '../src/traffic-wheels.js';
import {attachBrakeMaterial} from '../src/brakelights.js';
for(const tier of ['sedan','low','mobile'])test('actual checked-in '+tier+' model geometry, separated rig and shared normals',()=>{
 const {root,name}=load(tier);let parts=[];root.traverse(o=>{if(!o.isMesh)return;const geo=o.geometry.clone().applyMatrix4(o.matrixWorld);geo.computeVertexNormals();if(/^(BlackWash|White)$/i.test(o.material.name))removeTeslaFrontPlate(geo,4.45);parts.push({geo,mat:o.material,id:parts.length});});
 const rig=rigTeslaWheels(parts,4.45,1.84);assert.equal(rig.wheels,4);parts=rig.parts;
 const batches=parts.map(p=>({mesh:new T.InstancedMesh(p.geo,attachBrakeMaterial(p.mat,p.geo,'sedan',1.84,4.45).material,80),local:new T.Matrix4()}));
 const m=createFleetWreck(batches,actor);assert(m,'real hood anchor');
 const b=new T.Box3().setFromObject(m.group),s=b.getSize(new T.Vector3());assert(s.x<=actor.width+1e-6&&s.y<=actor.height+1e-6&&s.z<=actor.length+1e-6);assert.equal(m.model.children.length,batches.length);
 for(let i=0;i<batches.length;i++){assert.equal(m.model.children[i].geometry,batches[i].mesh.geometry);assert.notEqual(m.model.children[i].material,batches[i].mesh.material);}
 const tris=m.model.children.reduce((n,o)=>n+(o.geometry.index?.count??o.geometry.attributes.position.count)/3,0);
 console.log(name,'parts',m.model.children.length,'triangles',tris,'bounds',s.toArray(),'hood',m.anchor.toArray());m.dispose();
});
