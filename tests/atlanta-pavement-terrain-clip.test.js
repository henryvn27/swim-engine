import test from 'node:test';import assert from 'node:assert/strict';import {createPavementTerrainClipper,createPavementTerrainClipperWork} from '../src/atlanta-pavement.js';import {meshHeightNear} from '../src/atlanta-physical-region.js';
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

test('staged clipper index rejects unrelated paving without changing local clip geometry',()=>{
 const local=[4,0,2,4,0,8,6,0,2,6,0,2,4,0,8,6,0,8];
 const distant=Array.from({length:2048},(_,i)=>[100+i,0,100,101+i,0,100,100+i,0,101]).flat();
 const p={brickWalkway:new Float32Array([...distant,...local,...distant])},options={west:-1,east:11,north:-1,south:11};
 const gen=createPavementTerrainClipperWork(p,options);let step,yields=0;while(!(step=gen.next()).done)yields++;assert.ok(yields>=8);
 const expected=createPavementTerrainClipper({brickWalkway:new Float32Array(local)},options)(surface(.7));
 assert.deepEqual(step.value(surface(.7)),expected);assert.deepEqual(createPavementTerrainClipper(p,options)(surface(.7)),expected);
});

test('sliced application retains exact historical vertex/index/closure order and unchanged input identity',async()=>{
 const {createHash}=await import('node:crypto'),verts=[],idx=[];
 for(let z=0;z<=40;z++)for(let x=0;x<=40;x++)verts.push(x,.7,z);
 for(let z=0;z<40;z++)for(let x=0;x<40;x++){const a=z*41+x;idx.push(a,a+41,a+1,a+1,a+41,a+42);}
 const land={vertices:Float32Array.from(verts),indices:Uint32Array.from(idx)},p={brickWalkway:Float32Array.from([8,0,2,8,0,38,12,0,2,12,0,2,8,0,38,12,0,38])},opts={west:-1,east:41,north:-1,south:41};
 const clip=createPavementTerrainClipper(p,opts),sync=clip(land),work=clip.work(land);
 let step,yields=0;while(!(step=work.next()).done)yields++;
 assert(yields>=24,'3,200 input triangles should yield at no more than 128-triangle boundaries');
 const staged=step.value;
 assert.deepEqual(staged,sync);assert.equal(staged.terrainCuts,352);assert.equal(staged.terrainClosures,80);
 const hash=createHash('sha256');for(const a of [staged.vertices,staged.indices,staged.uv])hash.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));
 // Frozen exact pre-slicing result on this deterministic fixture.
 assert.equal(hash.digest('hex'),'e03166e282ba64d2cbeabc2aa8815b6170b4b13364300da1dfe318ed9a00cc56');
 const low=surface(-.5),noOp=clip.work(low);while(!(step=noOp.next()).done){}assert.equal(step.value,low);assert.equal(clip(low),low);
});

test('visual clip early-out requires valid mesh strictly outside every active clip site',()=>{
 const grid=(x0,z0)=>{
  const v=[],indices=[];for(let z=0;z<=16;z++)for(let x=0;x<=16;x++)v.push(x0+x,.7,z0+z);
  for(let z=0;z<16;z++)for(let x=0;x<16;x++){const i=z*17+x;indices.push(i,i+17,i+1,i+1,i+17,i+18);}
  return {vertices:Float32Array.from(v),indices:Uint32Array.from(indices)};
 };
 const clip=createPavementTerrainClipper({stats:{circaTerraceRisers:1,cafeFrontageTriangles:1}},{west:-1,east:41,north:-1,south:41});
 const far=grid(100,100),first=clip.work(far).next();assert(first.done,'strictly disjoint valid input should complete without entering clipping batches');assert.equal(first.value,far);assert.equal(clip(far),far);
 // Touching either boundary, overlapping any optional site, malformed
 // coordinates or index information must still execute the original loop.
 const nonfinite=grid(100,100);nonfinite.vertices[1]=NaN;
 const badIndex=grid(100,100);badIndex.indices[badIndex.indices.length-1]=999999;
 const malformed={...far,indices:far.indices.slice(0,-1)};
 for(const mesh of [grid(41,10),grid(10,10),grid(216,-2835),grid(1540,-620),nonfinite,badIndex,malformed]){
  const it=clip.work(mesh);assert.equal(it.next().done,false,'must not early-out if touching/overlapping any site or malformed');it.return();
 }
});
