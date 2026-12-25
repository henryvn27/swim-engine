import test from'node:test';import assert from'node:assert/strict';import {createDistrictRailPilot,districtRailPilotClearance,verifyIllustrativeSweep}from'../src/atlanta-transit-district-pilot.js';import{createFreightExterior}from'../src/atlanta-freight-exterior.js';import{illustrativeFreightPaths,placeIllustrativeFreight}from'../src/atlanta-rail-scenery.js';
const rail={id:'fixture',geometryType:'line',points:[[0,-300],[0,300]],tags:{railway:'rail'}};
const quad=(x0,z0,x1,z1)=>[x0,0,z0,x0,0,z1,x1,0,z1,x0,0,z0,x1,0,z1,x1,0,z0];
const road={vertices:quad(30,-300,34,300),tunnel:false,structure:false,layer:0};const clearFixture={world:{buildings:[]},scenery:{rail:[rail],parking:[]},roadPieces:[road],pavement:{},trees:[],cx:0,cz:0,groundAt:()=>0};
test('district pilot requires actual scene inputs; all rendered road layers, buildings and existing tree crowns block the decorative sweep',()=>{
 assert.equal(districtRailPilotClearance({...clearFixture,roadPieces:[]}),null);const blocker=districtRailPilotClearance({...clearFixture,roadPieces:[{vertices:quad(-4,0,4,10),structure:true,layer:1}],world:{buildings:[{polygons:[{outer:[[9,-1],[11,-1],[11,2],[9,2],[9,-1]]}]}]},trees:[{x:15,z:0,crownRadius:2.5}]});
 assert(!blocker.clear(0,3));assert(!blocker.clear(10,0));assert(!blocker.clear(15,0));assert(blocker.clear(-10,0));
});
test('swept graphic train rejects near-corner road conflicts and a discontinuity in scene terrain, not just centerline positions',()=>{
 const train=createFreightExterior({cargo:['box','intermodal','hopper']}),path=illustrativeFreightPaths([rail],{groundAt:()=>0,isVisualGroundClear:()=>true,minLength:100})[0];
 const proof=verifyIllustrativeSweep(train,path,150,186,{groundAt:()=>0,isClear:(x,z)=>!(x>1.5&&z>-210&&z<-205)});assert(!proof.ok);assert.equal(proof.reason,'modeled road/building/tree overlap');
 const terrain=verifyIllustrativeSweep(train,path,150,186,{groundAt:(x,z)=>z>-210&&z<-205?1.0:0,isClear:()=>true});assert(!terrain.ok);assert.equal(terrain.reason,'graphic car cannot follow scene ground');
 assert(verifyIllustrativeSweep(train,path,150,186,{groundAt:()=>0,isClear:()=>true}).ok);
});
test('fictional district train moves only over one checked surface interval; no reset, path wrapping or normal-traffic changes',()=>{
 const result=createDistrictRailPilot(clearFixture);assert(result);assert(result.stats.ok&&result.stats.samples>1000&&result.stats.railSegments>50);const before=result.update(0),after=result.update(6);assert.equal(after.travelled,36);assert.equal(before.units,after.units);for(let i=0;i<before.units;i++)assert(Math.abs(after.delta[i][2]-before.delta[i][2]-36)<1e-6);
 assert.deepEqual(result.update(200),after);assert.equal(createDistrictRailPilot({...clearFixture,scenery:{rail:[{...rail,tags:{railway:'rail',bridge:'yes'}}],parking:[]}}),null);
});
test('exterior car pitch follows the approximate local rendered ground grade, not a floating horizontal box',()=>{
 const slope=(x,z)=>z*.01,train=createFreightExterior({cargo:['box','intermodal','hopper']}),path=illustrativeFreightPaths([rail],{groundAt:slope,isVisualGroundClear:()=>true,minLength:100})[0];assert(placeIllustrativeFreight(train,path,150));assert(Math.abs(train.units[0].model.rotation.x+Math.atan(.01))<1e-6);assert(verifyIllustrativeSweep(train,path,150,186,{groundAt:slope,isClear:()=>true}).ok);
});
