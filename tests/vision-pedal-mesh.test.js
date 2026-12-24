import {test} from 'node:test';import assert from 'node:assert/strict';
import {createPedalProjector} from '../src/vision-pedal-mesh.js';
for(const kind of ['gas','brake'])test(kind+' is a hinged 3D projection, not a fill bar',()=>{
 const project=createPedalProjector(kind),rest=project(0),partial=project(.5),pressed=project(1);
 assert.notEqual(rest.pad,partial.pad);assert.notEqual(partial.pad,pressed.pad);
 assert.equal(Math.abs(rest.angle),8);assert.equal(Math.abs(pressed.angle),48);
 const extent=path=>{const numbers=path.match(/-?\d+(?:\.\d+)?/g).map(Number),ys=numbers.filter((_,i)=>i%2===1);return Math.max(...ys)-Math.min(...ys);};
 assert(extent(pressed.pad)<extent(rest.pad),'depressed pedal should foreshorten');
});
