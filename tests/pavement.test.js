import test from 'node:test';
import assert from 'node:assert/strict';
import {pavementMaps, pavementShade} from '../src/pavement.js';

test('asphalt has distinct repeatable color, normals and wet roughness',()=>{
 const a=pavementMaps(32),b=pavementMaps(32);
 assert.deepEqual(a,b);
 for(const map of Object.values(a))assert.equal(map.length,32*32*4);
 assert(new Set(a.color).size>26);
 assert(new Set(a.normal).size>15);
 assert(new Set(a.roughness).size>18);
 assert(a.normal.filter((_,i)=>i%4===2).every(v=>v>170));
});

test('lane wear gives dark tire tracks without giant adjacent brightness jumps',()=>{
 const edge=pavementShade(1.8,120),track=pavementShade(.85,120),center=pavementShade(0,120);
 assert(track<center&&track<edge);
 assert(Math.abs(pavementShade(.85,120)-pavementShade(.85,120.05))<.013);
});
