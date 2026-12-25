import test from 'node:test';
import assert from 'node:assert/strict';
import {createMappedRailScenery} from '../src/atlanta-rail-scenery.js';
const feature=(points,railway='rail')=>({id:'rail',geometryType:'line',points,tags:{railway}});
const clear={cx:0,cz:0,radius:100,groundAt:(x,z)=>x*.003+z*.01,isVisualGroundClear:()=>true};
const pos=(r,name)=>Array.from(r.group.getObjectByName(name).geometry.attributes.position.array);
const point=(v,i)=>v.slice(i*3,i*3+3);
const joins=(v,n=6,a=0,b=n)=>[[point(v,a+1),point(v,b)],[point(v,a+2),point(v,b+5)]];
const checkJoin=(v,a,b)=>{for(const q of joins(v,6,a,b))assert.deepEqual(...q);};
for(const railway of ['rail','subway'])test(railway+' supported mapped bend shares exact rail/bed cross-section without moving exterior endpoints',()=>{
 const r=createMappedRailScenery([feature([[0,0],[0,5],[1,9.9]],railway)],clear);assert.equal(r.stats.segments,2);assert.equal(r.group.children.length,2);
 const bed=pos(r,'rail-bed'),rail=pos(r,'rail-lines');
 checkJoin(bed,0,6);checkJoin(rail,0,12);checkJoin(rail,6,18);
 const first=createMappedRailScenery([feature([[0,0],[0,5]],railway)],clear),second=createMappedRailScenery([feature([[0,5],[1,9.9]],railway)],clear);
 for(const name of ['rail-bed','rail-lines']){const a=pos(first,name),b=pos(second,name),v=pos(r,name),n=a.length/3;for(let k=0;k<n;k+=6){for(const j of [0,3,5])assert.deepEqual(point(v,k+j),point(a,k+j));for(const j of [1,2,4])assert.deepEqual(point(v,n+k+j),point(b,k+j));}}
});
test('unsupported corner preserves original two segments and endpoints instead of widening or filling occupied area',()=>{
 const points=[[0,0],[0,5],[1,9.9]],base={...clear,isVisualGroundClear:(x,z)=>!(Math.hypot(x+1.8,z-5.18)<.08)};
 const r=createMappedRailScenery([feature(points)],base);assert.equal(r.stats.segments,2);
 const first=pos(createMappedRailScenery([feature(points.slice(0,2))],base),'rail-bed'),second=pos(createMappedRailScenery([feature(points.slice(1))],base),'rail-bed');assert.deepEqual(pos(r,'rail-bed'),[...first,...second]);
});
test('sharp, short and disconnected eligible segments retain original geometry and budget',()=>{
 for(const points of [[[0,0],[0,5],[4,8]],[[0,0],[0,.12],[1,4.9]]]){
  const r=createMappedRailScenery([feature(points)],clear);assert.equal(r.stats.segments,2);
  for(const name of ['rail-bed','rail-lines'])assert.deepEqual(pos(r,name),[...pos(createMappedRailScenery([feature(points.slice(0,2))],clear),name),...pos(createMappedRailScenery([feature(points.slice(1))],clear),name)]);
 }
 const r=createMappedRailScenery([feature([[0,0],[0,5],[1,9.9]])],{...clear,maxSegments:1});assert.equal(r.stats.segments,1);assert.deepEqual(pos(r,'rail-bed'),pos(createMappedRailScenery([feature([[0,0],[0,5]])],clear),'rail-bed'));
 const denied={...clear,isVisualGroundClear:(x,z)=>z<5.1||z>9.9};const a=createMappedRailScenery([feature([[0,0],[0,5],[1,9.9],[2,14.8]])],denied);assert.equal(a.stats.segments,1);
});
test('new corner with unresolved or inconsistent terrain does not change baseline ribbon',()=>{
 const points=[[0,0],[0,5],[1,9.9]],groundAt=(x,z)=>Math.hypot(x+1.8,z-5.18)<.06?NaN:0,opts={...clear,groundAt};
 const r=createMappedRailScenery([feature(points)],opts);assert.equal(r.stats.segments,2);assert.deepEqual(pos(r,'rail-bed'),[...pos(createMappedRailScenery([feature(points.slice(0,2))],opts),'rail-bed'),...pos(createMappedRailScenery([feature(points.slice(1))],opts),'rail-bed')]);
});
test('radius-edge bend is not extended beyond the accepted scene boundary',()=>{
 const points=[[0,0],[0,5],[1,9.9]],opts={...clear,radius:5.1};
 const r=createMappedRailScenery([feature(points)],opts);assert.equal(r.stats.segments,2);for(const name of ['rail-bed','rail-lines'])assert.deepEqual(pos(r,name),[...pos(createMappedRailScenery([feature(points.slice(0,2))],opts),name),...pos(createMappedRailScenery([feature(points.slice(1))],opts),name)]);
});
