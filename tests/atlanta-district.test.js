import test from 'node:test';import assert from 'node:assert/strict';
import {buildAtlantaDistrict} from '../src/atlanta-district.js';
const terrain={grids:[{x0:-500,z0:-500,width:11,height:11,spacing:100,elevations:Array.from({length:11},()=>Array(11).fill(300))}]};
const r={id:'test',osmWay:'test',nodes:['a','b'],points:[[0,-300],[0,300]],tags:{highway:'primary',lanes:'2'}};
test('shared district constructs bounded actual static meshes from source geometry',()=>{
 const d=buildAtlantaDistrict({roads:[r],terrain,cx:0,cz:0,radius:60});
 assert.ok(d.pieces.length>0);assert.ok(d.roadGround.indices.length>0);assert.equal(d.ground.length,3);assert.ok(d.sidewalks.physical.indices.length>0);assert.equal(d.obstacles.length,0);assert.equal(d.land.vertices.length,13*13*3);
});
