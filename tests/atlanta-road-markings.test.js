import test from 'node:test';import assert from 'node:assert/strict';import {buildRoadSurfaces} from '../src/atlanta-road-network.js';import {roadMarkings,mappedStripCrossings,signalPaintExclusions} from '../src/atlanta-road-markings.js';
const road=(tags)=>({id:'a',osmWay:'a',nodes:['a','b'],points:[[0,0],[0,30]],tags});
test('oneway freeway markings use dashed white internal and solid edge paint',()=>{let g=buildRoadSurfaces([road({highway:'motorway',oneway:'yes',lanes:'3'})],()=>0);let a=roadMarkings(g.pieces[0]),b=roadMarkings(g.pieces[1]);assert.equal(a.filter(x=>x.colour==='white').length,3);assert.equal(b.filter(x=>x.colour==='white').length,1);assert.equal(a.filter(x=>x.colour==='yellow').length,1);assert.ok(a.every(m=>m.vertices.every(Number.isFinite)));});
test('bidirectional arterial has double yellow centre, no highway edge paint',()=>{let g=buildRoadSurfaces([road({highway:'primary',lanes:'2'})],()=>0);let a=roadMarkings(g.pieces[0]);assert.equal(a.length,2);assert.ok(a.every(x=>x.colour==='yellow'));});
test('source reversed oneway uses its opposite travel-left edge in yellow',()=>{const a=roadMarkings(buildRoadSurfaces([road({highway:'motorway',oneway:'-1',lanes:'2'})],()=>0).pieces[0]);assert.equal(a.filter(x=>x.colour==='yellow').length,1);const yellow=a.find(x=>x.colour==='yellow');assert.ok(yellow.vertices[0]<0);});

test('mapped crossing on an ordinary road strip gets continuous paired stripes on the actual grade',()=>{
 const r={id:'a',osmWay:'a',nodes:['a','cross','b'],points:[[0,0],[0,15],[0,30]],tags:{highway:'primary',lanes:'2'}};
 const c={id:'cross',connected:true,point:[0,15],tags:{highway:'crossing',crossing:'traffic_signals'}};
 const pieces=buildRoadSurfaces([r],(x,z)=>z*.025,{controls:[c]}).pieces;
 const marks=mappedStripCrossings([r],pieces,[c]);assert.equal(marks.length,1);assert.equal(marks[0].node,'cross');
 assert.ok(marks[0].vertices.length>36);
 for(let i=0;i<marks[0].vertices.length;i+=3){const [x,y,z]=marks[0].vertices.slice(i,i+3);assert.ok(Math.abs(x)<5&&Math.abs(z-15)<.9&&Number.isFinite(y));}
 assert.equal(mappedStripCrossings([r],pieces,[{...c,tags:{...c.tags,crossing:'unmarked'}}]).length,0);
 assert.equal(mappedStripCrossings([r],[...pieces,{junction:true,paint:[marks[0]]}],[c]).length,0);
});

test('longitudinal paint ends before connected signal crossings, not a grade-separated bridge',()=>{
 const r={id:'r',nodes:['a','cross','s','b'],points:[[0,-30],[0,-12],[0,0],[0,30]],tags:{highway:'primary',lanes:'2'}};
 const q={id:'q',nodes:['c','s','d'],points:[[-30,0],[0,0],[30,0]],tags:{highway:'primary',lanes:'2'}};
 const controls=[{id:'s',connected:true,point:[0,0],tags:{highway:'traffic_signals'}},{id:'cross',connected:true,point:[0,-12],tags:{highway:'crossing',crossing:'traffic_signals'}}];
 const cuts=signalPaintExclusions([r,q],controls);assert.ok(cuts.get('r')[0][0]<16.99);assert.ok(cuts.get('r')[0][1]>30);
 const strips=buildRoadSurfaces([r],()=>0).pieces,marks=strips.flatMap(p=>roadMarkings(p,cuts.get('r')));
 assert.ok(marks.length>0);assert.ok(marks.every(m=>m.vertices.every((v,i)=>i%3!==2||v<=-13.049||v>=4.149)));
 assert.equal(signalPaintExclusions([r,{...q,tags:{...q.tags,bridge:'yes',layer:'1'}}],controls).size,0);
});
