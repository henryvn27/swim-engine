import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {NORTH_PATH_SITE_GROUND,northObservedGround,northPathWidth} from '../src/atlanta-north-path-ground.js';
import {AtlantaTileStore} from '../src/atlanta-tile-store.js';import {buildAtlantaDistrict} from '../src/atlanta-district.js';import {meshHeightNear,prepareGroundIndex} from '../src/atlanta-physical-region.js';import {northPathBikePaint} from '../src/atlanta-path-reference-crossings.js';
test('bounded public path ground never extrapolates beyond supported crop',()=>{
 assert.equal(northObservedGround(0,0),null);assert.equal(NORTH_PATH_SITE_GROUND.fineGroundAt(()=>-3,0,0),-3);
 assert.equal(northPathWidth('1222367318',0,0,2.3),2.3);assert.equal(northPathWidth('1222367318',-850,-2490,2.3),3.1);assert.equal(northPathWidth('1317656142',-825,-2420,2.3),3.4);assert.equal(northPathWidth('unknown',-825,-2420,2.3),2.3);
 const q=northObservedGround(-825,-2420);assert.ok(q&&Number.isFinite(q.h));const base=q.h-.85,y=NORTH_PATH_SITE_GROUND.fineGroundAt(()=>base,-825,-2420);assert.ok(y>base&&y<=q.h-.149);
});
test('actual North Avenue shared surface keeps road contact and supports public PATH grade',async t=>{
 const base=new URL('../public/atlanta-world-v2/',import.meta.url);try{await readFile(new URL('manifest.json',base))}catch(e){if(e.code==='ENOENT')return t.skip('optional atlas');throw e;}
 const store=await AtlantaTileStore.open('',{fetchBytes:p=>readFile(new URL(p,base))}),x=-680,z=-2454.91,d=await store.around(x,z,1050),terrain=JSON.parse(await readFile(new URL('../public/atlanta-data/terrain.json',import.meta.url),'utf8'));terrain.hillGrid=JSON.parse(await readFile(new URL('../public/atlanta-data/hill-lidar-ground-v1.json',import.meta.url),'utf8'));
 const district=buildAtlantaDistrict({...d,terrain,cx:x,cz:z,radius:720,buildings:[]});
 const bike=northPathBikePaint(d.paths,district.sidewalks,district.terrainAt);assert.ok(bike.length>100);
 const raw=district.sidewalks.walkway,mesh=prepareGroundIndex({vertices:Float32Array.from(raw),indices:Uint32Array.from({length:raw.length/3},(_,i)=>i)});
 for(let i=0;i<bike.length;i+=3){const [x,y,z]=bike.slice(i,i+3);assert.ok(Math.abs(meshHeightNear([mesh],x,z,y,1.1)-y+.025)<1e-4);}
 for(const [x,z] of [[-816.82,-2459.77],[-804.7,-2458.93],[-832.08,-2460.33]]){const y=meshHeightNear([district.roadGround],x,z,district.terrainAt(x,z),1.5),ground=meshHeightNear([district.land],x,z,y,2);assert.ok(Number.isFinite(y)&&Number.isFinite(ground)&&ground<=y+.001);}
 for(const [x,z] of [[-848.4,-2493.8],[-837.76,-2474.41],[-826.2,-2420]]){const q=northObservedGround(x,z),ground=meshHeightNear([district.land],x,z,q?.h??district.terrainAt(x,z),2);assert.ok(q&&Number.isFinite(ground)&&Math.abs(ground-q.h)<.55,JSON.stringify({x,z,ground,q}));}
});
