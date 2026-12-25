import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildAtlantaDistrict} from '../src/atlanta-district.js';
import {junctionSurfaceHeight} from '../src/atlanta-road-junctions.js';
import {meshHeightNear} from '../src/atlanta-physical-region.js';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
test('actual PCM oval lot coarse/fine grade seam has one shared midpoint and no ten-centimeter lip',()=>{
 const d=buildAtlantaDistrict({...read('./fixtures/atlanta-pcm-site.json'),terrain:read('../public/atlanta-data/terrain.json'),cx:1995.3,cz:-2518.38,radius:220}),v=d.lots.vertices,idx=d.lots.indices;
 // Actual source-derived shared vertex and two nearby samples on opposite
 // sides of the former source-triangle T-junction. These are regression
 // witnesses only; the production tessellator contains no site exception.
 const x=2052.050537109375,z=-2550.92626953125,expected=-25.56155014038086,h=[];
 for(let i=0;i<idx.length;i+=3){
  const vertices=Array.from(idx.slice(i,i+3)).flatMap(q=>Array.from(v.slice(q*3,q*3+3))),y=junctionSurfaceHeight({vertices},x,z);if(y!=null)h.push(y);
 }
 assert.ok(h.length>=4);assert.ok(h.every(y=>Math.abs(y-expected)<.001),JSON.stringify(h));
 const before=meshHeightNear([d.lots],2052.0488524816305,-2550.9138837077016,expected,1),after=meshHeightNear([d.lots],2052.049072265625,-2550.890380859375,expected,1);
 assert.ok(Number.isFinite(before)&&Number.isFinite(after)&&Math.abs(after-before)<.004,JSON.stringify({before,after}));
});
