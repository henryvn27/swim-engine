import test from 'node:test';import assert from 'node:assert/strict';import {gzipSync} from 'node:zlib';import {AtlantaTileStore,decodeGeoTile,visualBuildings} from '../src/atlanta-tile-store.js';
const m={schema:2,tileSizeMetres:512,tileIndex:[{tile:[0,0],path:'a'},{tile:[1,0],path:'b'}]};
test('gzip decoder and bounded tile loading deduplicates cross-boundary features',async()=>{let calls=[];const store=new AtlantaTileStore(m,{maxCached:1,fetchBytes:async p=>{calls.push(p);return gzipSync(JSON.stringify({schema:2,tile:p==='a'?[0,0]:[1,0],roads:[{id:'same',points:[[500,0],[520,0]]}],paths:[],buildings:[{id:p,polygons:[{outer:[[1,1],[2,1],[2,2],[1,1]],holes:[]}]}]}));}});let a=await store.around(512,20,30);assert.equal(a.roads.length,1);assert.equal(a.buildings.length,2);assert.equal(calls.length,2);assert.equal(store.cache.size,1);assert.ok((await decodeGeoTile(new TextEncoder().encode(JSON.stringify(m)))).schema===2);});
test('visual footprint adapter preserves holes and landmark OSM identifiers',()=>{const v=visualBuildings([{id:'w38977297',source:'way',polygons:[{outer:[[0,0],[1,0],[1,1],[0,0]],holes:[[[.2,.2],[.3,.2],[.2,.2]]]}],tags:{building:'retail'}}]);assert.equal(v[0].id,'38977297');assert.equal(v[0].holes.length,1);});
test('bounded tile pool refills a free slot without waiting for slow peer and keeps deterministic merge order',async()=>{
 const manifest={schema:2,tileSizeMetres:512,tileIndex:Array.from({length:6},(_,i)=>({tile:[i,0],path:String(i)}))};
 const started=[],pending=new Map();let active=0,peak=0;
 const store=new AtlantaTileStore(manifest,{batchSize:2,fetchBytes:async p=>{started.push(p);peak=Math.max(peak,++active);await new Promise(resolve=>pending.set(p,resolve));active--;return new TextEncoder().encode(JSON.stringify({schema:2,tile:[Number(p),0],roads:[{id:'duplicate',source:p},{id:p}],paths:[],buildings:[],controls:[]}));}});
 const result=store.around(1280,256,1600);const tick=()=>new Promise(resolve=>setImmediate(resolve));
 await tick();assert.deepEqual(started,['2','1']);pending.get('1')();await tick();assert.deepEqual(started,['2','1','3']); // tile 2 still blocked
 pending.get('3')();await tick();assert.deepEqual(started,['2','1','3','0']);
 pending.get('0')();await tick();assert.deepEqual(started,['2','1','3','0','4']);
 pending.get('4')();await tick();assert.deepEqual(started,['2','1','3','0','4','5']);pending.get('5')();pending.get('2')();
 const data=await result;assert.equal(peak,2);assert.deepEqual(data.roads.map(r=>r.id),['duplicate','2','1','3','0','4','5']);assert.equal(data.roads[0].source,'5');
});
