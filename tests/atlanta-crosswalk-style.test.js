import test from 'node:test';import assert from 'node:assert/strict';
import {crosswalkStyle,crosswalkBands} from '../src/atlanta-crosswalk-style.js';
import {mappedStripCrossings} from '../src/atlanta-road-markings.js';
import {buildRoadSurfaces,mergeSurfaceTriangles} from '../src/atlanta-road-network.js';
import {meshHeightNear,prepareGroundIndex} from '../src/atlanta-physical-region.js';
const c=(id,point,tags={})=>({id,point,connected:true,tags:{highway:'crossing',crossing:'marked',...tags}});
test('exact archived source ladder pair and photo-reference IDs recover only when coordinate matches',()=>{
 const archived=c('3958109775',[-72.2,-793.29]);
 assert.deepEqual(crosswalkStyle(archived),{kind:'ladder:paired',source:'osm-2026-12-23'});
 const photo=c('7693935590',[1453.32,-635.81],{'crossing:markings':'yes'});
 assert.deepEqual(crosswalkStyle(photo),{kind:'ladder',source:'fulton-2024-orthophoto'});
 assert.equal(crosswalkStyle({...archived,point:[-80,-793]}).source,'modeled-unspecified');
 assert.equal(crosswalkStyle(c('3958109777',[-59.37,-794.52],{'crossing:markings':'yes'})).kind,'lines');
 assert.equal(crosswalkStyle(c('6014100333',[1815.29,-2754.41])).kind,'lines');
 assert.equal(crosswalkStyle({...photo,tags:{...photo.tags,'crossing:markings':'no'}}),null);
 assert.deepEqual(crosswalkStyle({...archived,tags:{...archived.tags,'crossing:markings':'lines'}}),{kind:'lines',source:'osm-tag'});
 assert.equal(crosswalkStyle(c('x',[0,0],{crossing:'unmarked'})),null);
});
test('ladder paired rungs connect transversal borders; zebra has no ladder borders',()=>{
 const paired=crosswalkBands({kind:'ladder:paired'},9);
 assert.equal(paired.length,3);assert.equal(paired.filter(b=>b.role==='border').length,2);
 const bars=paired.find(b=>b.role==='rung').across;
 assert(bars.length>=6&&bars.length%2===0);
 for(let i=0;i<bars.length-1;i+=2){const gap=(bars[i+1][0]-bars[i][1])*9;assert(Math.abs(gap-.15)<.001);}
 assert(bars.every(([u,v])=>u>=.018&&v<=.982));
 const ordinary=crosswalkBands({kind:'ladder'},9);
 assert.equal(ordinary.length,3);assert(ordinary[2].across.length!==bars.length);
 assert.equal(crosswalkBands({kind:'zebra'},9).filter(b=>b.role==='border').length,0);
});
test('same road vertices: ladder paint has continuous transverse borders and parallel rungs with all points supported',()=>{
 const r={id:'a',osmWay:'a',nodes:['a','cross','b'],points:[[0,0],[0,15],[0,30]],tags:{highway:'primary',lanes:'2'}};
 const mark=c('cross',[0,15],{'crossing:markings':'ladder:paired'}),pieces=buildRoadSurfaces([r],(x,z)=>z*.015,{controls:[mark]}).pieces;
 const ground=prepareGroundIndex(mergeSurfaceTriangles(pieces)),paint=mappedStripCrossings([r],pieces,[mark]);
 assert.equal(paint.length,1);assert.equal(paint[0].style,'ladder:paired');
 const v=paint[0].vertices;let long=0,transverse=0;
 for(let i=0;i<v.length;i+=9){const points=[v.slice(i,i+3),v.slice(i+3,i+6),v.slice(i+6,i+9)];const centroid=[0,1,2].map(k=>points.reduce((s,p)=>s+p[k],0)/3);
  for(const p of [...points,centroid]){const y=meshHeightNear([ground],p[0],p[2],p[1],.1);assert(y!==null&&Math.abs(p[1]-y-.031)<.003);}
  const spanX=Math.max(...points.map(p=>p[0]))-Math.min(...points.map(p=>p[0])),spanZ=Math.max(...points.map(p=>p[2]))-Math.min(...points.map(p=>p[2]));
  if(spanZ>.8&&spanX<.25)long++;else if(spanX>.25&&spanZ<.2)transverse++;
 }
 assert(long>0&&transverse>0);assert(mappable(v));
 assert.equal(mappedStripCrossings([r],pieces,[{...mark,tags:{...mark.tags,'crossing:markings':'no'}}]).length,0);
});
function mappable(v){for(let i=0;i<v.length;i+=3)if(Math.abs(v[i])>3.5||Math.abs(v[i+2]-15)>1.261)return false;return true;}
test('reviewed paired ladder styles at East Third and Cypress only, source marking overrides respected',()=>{
 for(const [id,point]of [['9561221599',[99.68,-2749.73]],['9561221601',[78.67,-2760.16]]]){
  const c={id,point,tags:{highway:'crossing',crossing:'uncontrolled','crossing:markings':'yes'}};
  assert.deepEqual(crosswalkStyle(c),{kind:'ladder:paired',source:'fulton-2020-2024-orthophoto'});
  assert.equal(crosswalkStyle({...c,point:[point[0]+2,point[1]]}).kind,'lines');
  assert.equal(crosswalkStyle({...c,tags:{...c.tags,'crossing:markings':'no'}}),null);
  assert.equal(crosswalkStyle({...c,tags:{...c.tags,'crossing:markings':'zebra'}}).kind,'zebra');
 }
 assert.equal(crosswalkStyle({id:'9561221608',point:[72.73,-2750.92],tags:{highway:'crossing',crossing:'uncontrolled','crossing:markings':'yes'}}).kind,'lines');
});
