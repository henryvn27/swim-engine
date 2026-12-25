import test from 'node:test';import assert from 'node:assert/strict';import {createPavementTerrainClipper} from '../src/atlanta-pavement.js';import {meshHeightNear} from '../src/atlanta-physical-region.js';
const surface=y=>({vertices:new Float32Array([0,y,0,0,y,10,10,y,0,10,y,10]),indices:new Uint32Array([0,1,2,2,1,3])});
test('terrace paving stays visible without erasing surrounding ground or lower surfaces',()=>{
 const pavement={brickWalkway:new Float32Array([4,0,2,4,0,8,6,0,2,6,0,2,4,0,8,6,0,8])},clip=createPavementTerrainClipper(pavement,{west:-1,east:11,north:-1,south:11});
 const high=clip(surface(.7));assert.ok(high.terrainCuts>0);assert.equal(meshHeightNear([high],5,5,.7),null);assert.ok(Math.abs(meshHeightNear([high],2,5,.7)-.7)<.00001);assert.equal(clip(surface(-.5)).terrainCuts,undefined);
 const bridgeOnly=createPavementTerrainClipper({bridgeWalkway:[...pavement.brickWalkway]},{west:-1,east:11,north:-1,south:11});assert.equal(bridgeOnly(surface(.7)).terrainCuts,undefined);
});

test('the Circa plaza gets local terrain clipping without removing unrelated Midtown ground',()=>{
 const concrete=[214,0,-2838,214,0,-2820,225,0,-2838,225,0,-2838,214,0,-2820,225,0,-2820];
 const pavement={concreteWalkway:new Float32Array(concrete),stats:{circaTerraceRisers:64}};
 const terrain={vertices:new Float32Array([210,.7,-2840,210,.7,-2817,230,.7,-2840,230,.7,-2817]),indices:new Uint32Array([0,1,2,2,1,3])};
 const output=createPavementTerrainClipper(pavement)(terrain);
 assert.ok(output.terrainCuts>0);assert.equal(meshHeightNear([output],220,-2830,.7),null);
 assert.ok(Math.abs(meshHeightNear([output],228,-2830,.7)-.7)<.001);
});
