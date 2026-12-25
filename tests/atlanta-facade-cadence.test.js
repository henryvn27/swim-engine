import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {regularizeFacadeCadence,facadeCadencePartBounds} from '../src/atlanta-facade-cadence.js';
import {facadeWindows,buildingStyle} from '../src/atlanta-building-style.js';
import {roofProfile} from '../src/atlanta-building-roof.js';
import {buildingWallMesh} from '../src/atlanta-building-colliders.js';

const source={id:'synthetic',ring:[[0,0],[8,.009],[24,0],[24,12],[0,12],[0,0]],tags:{building:'retail','building:levels':'3'}};
function rows(b){const style=buildingStyle(b),windows=facadeWindows(b,{style,lightingMetadata:true});return {style,windows};}
const stable=w=>{const {x,z,yaw,...rest}=w;return rest};
test('exact near-collinear 9mm source node resets cadence; only old bay positions change',()=>{
 const b=source,before=structuredClone(b),{style,windows}=rows(b),roofBefore=roofProfile(b,style),wallBefore=buildingWallMesh([b],()=>0,12,6,100),out=regularizeFacadeCadence(b,windows,style);
 assert.notEqual(out,windows);assert.equal(out.length,windows.length);assert.deepEqual(out.map(stable),windows.map(stable));
 assert.deepEqual(out.filter(w=>w.edge>2),windows.filter(w=>w.edge>2));
 for(const level of [0,1,2]){
  const old=windows.filter(w=>w.edge<=2&&w.level===level),next=out.filter(w=>w.edge<=2&&w.level===level),spacing=24/(next.length+1);
  assert.ok(old.some((w,i)=>i>0&&w.x-old[i-1].x>spacing*1.45));
  for(let i=0;i<next.length;i++){
   assert.ok(Math.abs(next[i].x-spacing*(i+1))<1e-10);assert.equal(next[i].z,-.045);
   assert.ok(next[i].width/2+.05<spacing);assert.ok(next[i].x-next[i].width/2>0&&next[i].x+next[i].width/2<24);
  }
 }
 assert.deepEqual(b,before);assert.deepEqual(roofProfile(b,style),roofBefore);
 assert.deepEqual(buildingWallMesh([b],()=>0,12,6,100),wallBefore);
});
test('real corner, 11mm deviation, source wrap/parts/holes/custom style/unsupported access untouched',()=>{
 for(const b of [
  {...source,ring:[[0,0],[8,.011],[24,0],[24,12],[0,12],[0,0]]},
  {...source,ring:[[0,0],[8,2],[24,0],[24,12],[0,12],[0,0]]},
  {...source,tags:{...source.tags,building:'apartments'}},
  {...source,tags:{...source.tags,'building:part':'yes'}},
  {...source,tags:{...source.tags,access:'private'}},
  {...source,tags:{...source.tags,layer:1}},
  {...source,holes:[[[1,1],[2,1],[2,2],[1,1]]]},
  {...source,visualBaseRing:source.ring},
  {...source,resolvedBaseHeight:6}
 ]){const {style,windows}=rows(b);assert.equal(regularizeFacadeCadence(b,windows,style),windows);}
 const {style,windows}=rows(source);
 assert.equal(regularizeFacadeCadence(source,windows,{...style,typeSource:'observed public exterior'}),windows);
 const boxes=facadeCadencePartBounds([{tags:{'building:part':'yes'},polygons:[{outer:[[24,1],[27,1],[27,5],[24,1]]}]},{tags:{building:'retail'},polygons:[{outer:source.ring}]}]);
 assert.deepEqual(boxes,[[24,1,27,5]]);assert.equal(regularizeFacadeCadence(source,windows,style,boxes),windows);
});
test('missing or budget-sampled row and overlapping windows conservatively stay original',()=>{
 const {style,windows}=rows(source),partial=windows.filter(w=>!(w.edge===2&&w.level===1));
 assert.equal(regularizeFacadeCadence(source,partial,style),partial);
 const wide=windows.map(w=>w.edge<=2?{...w,width:20}:w);
 assert.equal(regularizeFacadeCadence(source,wide,style),wide);
});
test('view-only opt-in desktop rendered/materials paths, default/coarse-pointer untouched',()=>{
 for(const file of ['atlanta-drive.js','atlanta-neighborhood.js']){
  const s=readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
  assert.match(s,/windowCadence:rendered&&!mobileGraphics/);
 }
});
test('actual public retail footprint 234933266 straight wall uses original bays, 6.0966m reset becomes 3.2764m',()=>{
 // Public dated atlas footprint, not an observed window schedule.
 const b={id:'234933266',tags:{building:'retail','building:levels':'1','roof:shape':'flat'},ring:[[295.4,-3728.85],[302.14,-3728.86],[323.84,-3728.9],[335.38,-3728.92],[341.27,-3728.94],[341.24,-3744.65],[315.69,-3744.6],[295.37,-3744.57],[295.4,-3728.85]]};
 const {style,windows}=rows(b),next=regularizeFacadeCadence(b,windows,style);
 assert.equal(windows.length,32);assert.equal(next.length,32);assert.equal(next.filter((w,i)=>w!==windows[i]).length,24);
 assert.deepEqual(next.map(stable),windows.map(stable));
 const south=a=>a.filter(w=>w.edge===6||w.edge===7).map(w=>w.x).sort((a,b)=>a-b);
 const old=south(windows),n=south(next),gap=a=>Math.max(...a.slice(1).map((v,i)=>v-a[i]));
 assert.ok(Math.abs(gap(old)-6.0965855)<.002);
 assert.ok(Math.abs(gap(n)-3.27642857)<.002);
});
