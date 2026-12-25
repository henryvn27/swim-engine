import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {createFreightExterior,FREIGHT_UNITS}from'../src/atlanta-freight-exterior.js';
import {classifyRailVisual,visibleMappedRail,createMappedRailScenery,illustrativeFreightPaths,placeIllustrativeFreight}from'../src/atlanta-rail-scenery.js';
const line=(id,railway='rail',tags={},points=[[0,-300],[0,300]])=>({id,geometryType:'line',points,tags:{railway,...tags}});
const clear={groundAt:()=>0,isVisualGroundClear:()=>true};
function cost(model,{scenicRail=false}={}){let calls=0,triangles=0;model.traverse(o=>{if(o.isMesh){calls++;triangles+=o.geometry.attributes.position.count/3;assert(scenicRail?o.material.map?.isDataTexture:o.material.map===null);assert(o.geometry.attributes.position.array.every(Number.isFinite));}});return{calls,triangles};}
test('ordinary visible conventional rail is illustrative freight eligible, not a real freight assignment',()=>{
 assert.deepEqual(classifyRailVisual(line('rail')),{category:'conventional',visibility:'surface',freightIllustration:true});assert.equal(classifyRailVisual(line('metro','subway')).freightIllustration,false);assert.equal(classifyRailVisual(line('tram','tram')).freightIllustration,false);
 for(const tags of [{bridge:'yes'},{layer:'1'},{tunnel:'yes'},{layer:'-1'},{location:'underground'},{service:'yard'},{service:'siding'},{usage:'industrial'},{access:'private'},{access:'no'}])assert.equal(classifyRailVisual(line('x','rail',tags)).freightIllustration,false,JSON.stringify(tags));
 assert.equal(classifyRailVisual(line('abandoned','abandoned')),null);assert.equal(visibleMappedRail([line('a'),line('a'),line('t','rail',{tunnel:'yes'})]).length,1);
 assert.equal(visibleMappedRail([line('near','rail',{},[[-1000,0],[1000,0]])],{radius:10}).length,1,'long segment crosses view even without an endpoint inside');
});
test('scenic rail geometry is bounded, batched and requires explicit game-ground clearance',()=>{
 const features=[line('rail'),line('metro','subway'),line('bridge','rail',{bridge:'yes'}),line('tunnel','subway',{tunnel:'yes'})];
 assert.equal(createMappedRailScenery(features,{groundAt:()=>0}).stats.segments,0);
 const result=createMappedRailScenery(features,{...clear,maxSegments:19});assert.equal(result.stats.segments,19);assert.equal(result.group.children.length,2);assert.deepEqual(cost(result.group,{scenicRail:true}),{calls:2,triangles:19*6});
 const denied=createMappedRailScenery([line('rail')],{groundAt:()=>0,isVisualGroundClear:(x,z)=>Math.abs(x)<1});assert.equal(denied.stats.segments,0,'lateral rail bed cannot cross an occupied scene');
 const invalid=createMappedRailScenery([line('rail')],{groundAt:()=>null,isVisualGroundClear:()=>true});assert.equal(invalid.stats.segments,0);
});
test('decorative freight path selection abstains on blocked or unresolved game surface and never uses metro tracks',()=>{
 const conventional=line('conventional'),metro=line('metro','subway',{},[[6,-300],[6,300]]),bridge=line('bridge','rail',{bridge:'yes'});
 const paths=illustrativeFreightPaths([conventional,metro,bridge],{...clear,minLength:180});assert.equal(paths.length,1);assert.equal(paths[0].length,600);assert(paths[0].fictional);assert.equal(illustrativeFreightPaths([metro],clear).length,0);
 assert.equal(illustrativeFreightPaths([conventional],{groundAt:()=>0}).length,0);
 const split=illustrativeFreightPaths([conventional],{groundAt:()=>0,isVisualGroundClear:(x,z)=>Math.abs(z)>40,minLength:200});assert.equal(split.length,2);assert(split.every(p=>p.length<300&&p.samples.every(x=>Math.abs(x[2])>40)));
 assert.equal(illustrativeFreightPaths([line('short','rail',{},[[0,0],[0,100]])],clear).length,0);
});
test('generic freight art has coherent exterior length, cargo variety, shared geometry and low-cost far LOD',()=>{
 const n=createFreightExterior(),f=createFreightExterior({detail:'far'});assert.equal(n.units.length,7);assert.equal(n.units[0].kind,'locomotive');assert.equal(new Set(n.units.map(u=>u.kind)).size,5);assert(Math.abs(n.length-133.4)<.001);const size=new THREE.Box3().setFromObject(n.root,true).getSize(new THREE.Vector3());assert(Math.abs(size.z-n.length)<.5);assert(size.y>4.5&&size.y<6);assert(size.x<3.3);assert(FREIGHT_UNITS.locomotive===22.6);
 assert(cost(n.root).triangles<8000&&cost(f.root).triangles<2500&&cost(f.root).calls<40);const two=n.units.filter(x=>x.kind==='box');assert.equal(two[0].model.children[0].geometry,two[1].model.children[0].geometry);
 assert.throws(()=>createFreightExterior({cargo:['locomotive']}));assert.throws(()=>createFreightExterior({cargo:Array(18).fill('box')}));
});
test('rigid exterior cars follow only an explicit fictional game path with ordered spacing and no wrap or out-of-range teleport',()=>{
 const train=createFreightExterior(),path=illustrativeFreightPaths([line('straight','rail',{},[[0,0],[0,480],[40,720]])],clear)[0];assert(path.length>600);
 assert.equal(placeIllustrativeFreight(train,path,80),false);assert(placeIllustrativeFreight(train,path,180));const first=train.units[0].model.position.clone(),last=train.units.at(-1).model.position.clone();assert(first.z>last.z);assert(Math.abs(first.z-last.z-(train.units.at(-1).offset-train.units[0].offset))<1e-6);
 assert(placeIllustrativeFreight(train,path,210));assert(train.units[0].model.position.z>first.z);const position=train.units[0].model.position.clone();assert.equal(placeIllustrativeFreight(train,path,path.length+1),false);assert.deepEqual(train.units[0].model.position,position);assert.equal(placeIllustrativeFreight(train,{...path,fictional:false},210),false);
});
