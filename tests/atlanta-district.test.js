import test from 'node:test';import assert from 'node:assert/strict';
import {buildAtlantaDistrict} from '../src/atlanta-district.js';
const terrain={grids:[{x0:-500,z0:-500,width:11,height:11,spacing:100,elevations:Array.from({length:11},()=>Array(11).fill(300))}]};
const r={id:'test',osmWay:'test',nodes:['a','b'],points:[[0,-300],[0,300]],tags:{highway:'primary',lanes:'2'}};
test('shared district constructs bounded actual static meshes from source geometry',()=>{
 const d=buildAtlantaDistrict({roads:[r],terrain,cx:0,cz:0,radius:60});
 assert.ok(d.pieces.length>0);assert.ok(d.roadGround.indices.length>0);assert.equal(d.ground.length,3);assert.ok(d.sidewalks.physical.indices.length>0);assert.equal(d.obstacles.length,0);assert.equal(d.land.vertices.length,13*13*3);
});

import fs from 'node:fs';
import {meshHeightNear} from '../src/atlanta-physical-region.js';
import {MIDTOWN_SITE_GROUND} from '../src/atlanta-midtown-ground.js';
test('Midtown measured ground patch keeps actual service-road surface exposed',()=>{
 const load=name=>JSON.parse(fs.readFileSync(new URL('../public/atlanta-data/'+name+'.json',import.meta.url)));
 const cx=240,cz=-2672,roads=load('roads').filter(r=>r.points.some(p=>Math.hypot(p[0]-cx,p[1]-cz)<180));
 const d=buildAtlantaDistrict({roads,controls:load('controls'),terrain:load('terrain'),cx,cz,radius:100});
 assert.ok(d.siteGround);assert.equal(MIDTOWN_SITE_GROUND.spacing,2);
 let samples=0,maxPenetration=-Infinity;
 for(const p of d.pieces.filter(p=>p.highway==='service'&&['1218234743','1341948166','1342535128','1341948168'].includes(String(p.way)))){
  for(let i=0;i<p.vertices.length;i+=9){
   const x=(p.vertices[i]+p.vertices[i+3]+p.vertices[i+6])/3,z=(p.vertices[i+2]+p.vertices[i+5]+p.vertices[i+8])/3,y=(p.vertices[i+1]+p.vertices[i+4]+p.vertices[i+7])/3;
   const land=meshHeightNear([d.land],x,z,y,2);assert.ok(land===null||land<=y+.02,JSON.stringify({x,z,y,land,way:p.way}));if(land!==null)maxPenetration=Math.max(maxPenetration,land-y);samples++;
  }
 }
 assert.ok(samples>20);console.log('Midtown road sample count',samples,'maximum terrain-minus-road',maxPenetration.toFixed(3));
});
