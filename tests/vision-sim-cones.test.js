import test from 'node:test';import assert from 'node:assert/strict';import {detectSimulatedCones,observeSimulatedCones} from '../src/vision-sim-cones.js';
const frame=()=>({width:320,height:180,time:1,id:'front-main',rgba:new Uint8Array(320*180*4)});
const put=(f,x,y,color)=>f.rgba.set([...color,255],(y*f.width+x)*4);
function drawCone(f,cx,y0,h,w){for(let row=0;row<h;row++){const width=Math.max(1,Math.round(1+(w-1)*row/(h-1))),stripe=row>=Math.ceil(h*.32)&&row<Math.ceil(h*.48);for(let i=0;i<width;i++)put(f,cx-Math.floor(width/2)+i,y0+row,stripe?[224,211,182]:[220,130,48]);}}
test('recognizes two separable striped tapered bodies and annotates their visible image boxes',()=>{const f=frame();drawCone(f,110,100,16,10);drawCone(f,192,120,12,8);const r=detectSimulatedCones(f);assert.equal(r.length,2);assert(r[0].box[0]>=104&&r[0].box[2]<=115);assert.equal(r[0].box[1],100);assert.equal(r[0].box[3],115);});
test('negative orange sign, vehicle-shaped orange block, orange-only and fully occluded body abstain',()=>{const f=frame();for(let y=75;y<91;y++)for(let x=60;x<83;x++)put(f,x,y,[240,147,41]);for(let y=94;y<117;y++)for(let x=180;x<208;x++)put(f,x,y,y===101?[220,210,190]:[230,146,48]);for(let y=110;y<124;y++)for(let x=250-Math.floor((y-109)/3);x<=250+Math.floor((y-109)/3);x++)put(f,x,y,[230,133,47]);assert.deepEqual(detectSimulatedCones(f),[]);drawCone(f,120,120,16,10);for(let y=119;y<140;y++)for(let x=109;x<132;x++)put(f,x,y,[36,36,36]);assert.deepEqual(detectSimulatedCones(f),[]);});
test('stale and future camera observations are rejected',()=>{const f=frame();drawCone(f,100,100,12,8);assert.equal(observeSimulatedCones(f,1.1).length,1);assert.equal(observeSimulatedCones(f,1.36).length,0);assert.equal(observeSimulatedCones(f,.9).length,0);});

// Actual top-origin sensor captures from scripts/qa-sim-cones.html; the
// camera sees rendered shared WorkZoneView cone meshes, not synthetic masks.
import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
function actual(scenario,id){return {width:320,height:180,time:1,id,rgba:gunzipSync(readFileSync(new URL('./fixtures/tesla-camera/sim-cones/cone-'+scenario+'-'+id+'.rgba.gz',import.meta.url)))}};
const ids=['front-main','front-narrow','front-wide'];
test('actual positive images: three separated main-camera cones, narrow/full-frame two, wide resolved two',()=>{
 const expected=[[67,101,84,125],[170,87,179,101],[200,78,204,86]],r=detectSimulatedCones(actual('visible','front-main'));
 assert.equal(r.length,expected.length);r.forEach((o,i)=>{assert.equal(o.kind,'cone');for(let j=0;j<4;j++)assert(Math.abs(o.box[j]-expected[i][j])<=2);});
 assert.equal(detectSimulatedCones(actual('visible','front-narrow')).length,2);assert.equal(detectSimulatedCones(actual('visible','front-wide')).length,2);
});
test('actual overlapping taper: narrow resolves four and main marks one unresolved cluster, not four confident boxes',()=>{
 const narrow=detectSimulatedCones(actual('taper','front-narrow')),main=detectSimulatedCones(actual('taper','front-main'));
 assert.equal(narrow.length,4);assert(narrow.every(v=>v.kind==='cone'));assert.equal(main.length,3);assert.equal(main.filter(v=>v.kind==='cone-cluster').length,1);assert.equal(detectSimulatedCones(actual('taper','front-wide')).length,2);
});
test('actual orange Porsche, orange work signs and road markings are not cone detections',()=>{for(const id of ids)assert.deepEqual(detectSimulatedCones(actual('negative',id)),[]);});
test('actual car occludes central cone completely; annotation remains only on visible left-side cone',()=>{
 for(const id of ['front-main','front-wide']){const r=detectSimulatedCones(actual('occluded',id));assert.equal(r.length,1);assert(r[0].box[2]<133);assert.equal(r[0].kind,'cone');}
 assert.deepEqual(detectSimulatedCones(actual('occluded','front-narrow')),[]); // visible neighbor is clipped at image edge
});
test('actual partially obstructed cone: report only observed body above barrier, not hidden lower extent',()=>{
 const main=detectSimulatedCones(actual('partial','front-main'));assert.equal(main.length,1);assert(main[0].box[3]<=113);assert.equal(main[0].kind,'cone');
 for(const id of ['front-narrow','front-wide'])assert.equal(detectSimulatedCones(actual('partial',id)).length,1);
});
test('actual dim simulated scene requires resolved reflective stripe evidence',()=>{for(const id of ids){const r=detectSimulatedCones(actual('dusk',id));assert.equal(r.length,2);assert(r.every(v=>v.kind==='cone'));}});
test('display markup labels ambiguous clusters distinctly and rejects invalid bounds',async()=>{
 const {simulatedConeSvg}=await import('../src/vision-sim-cones.js');const markup=simulatedConeSvg([{kind:'cone',box:[1,2,4,9]},{kind:'cone-cluster',box:[6,10,13,25]},{kind:'cone',box:[0,0,1000,900]}]);assert(markup.includes('>Cone</text>')&&markup.includes('>Cones</text>'));assert(!markup.includes('1000'));
});
test('actual hidden reflective band and dim orange car/sign-only negatives abstain on all cameras',()=>{
 for(const scenario of ['stripe-hidden','dusk-negative'])for(const id of ids)assert.deepEqual(detectSimulatedCones(actual(scenario,id)),[]);
});
