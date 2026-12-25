import test from 'node:test';import assert from 'node:assert/strict';
import {NORTH_DASH_REFERENCE as ref,reviewedDashPhases,reviewedPieceDashPhase} from '../src/atlanta-reviewed-dash-phase.js';
import {roadMarkings} from '../src/atlanta-road-markings.js';
import {laneSpec} from '../src/atlanta-world-geometry.js';
const complete=r=>({...structuredClone(r),osmWay:r.id,clipped:false,category:'motor'});
const source=()=>[complete(ref.upstream),complete(ref.downstream)];
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
const p=(station=0,length=54.671776267217496)=>({roadId:ref.downstream.id,way:ref.downstream.id,highway:'secondary',layer:0,station,length,spec:laneSpec(ref.downstream.tags),vertices:[station,0,-7.875,station,0,7.875,station+length,0,-7.875,station+length,0,-7.875,station,0,7.875,station+length,0,7.875]});
test('actual finite source chain phase is stable across load order and unrelated tile roads',()=>{
 const [a,b]=source(),phase=reviewedDashPhases([a,b]).get(b.id);
 close(phase,9.42080041283262);close(reviewedDashPhases([b,{id:'unrelated',nodes:['u','v']},a]).get(b.id),phase);
 assert.equal(reviewedDashPhases([b]).size,0);assert.equal(reviewedDashPhases([a]).size,0);
});
test('source signature or changed junction/layout drops back to original phase',()=>{
 for(const edit of [
  r=>({...r,clipped:true}),r=>({...r,nodes:r.nodes.slice(1)}),r=>({...r,points:r.points.map((p,i)=>i===1?[p[0]+.01,p[1]]:p)}),
  r=>({...r,tags:{...r.tags,'turn:lanes:forward':'left|none'}}),r=>({...r,category:'path'}),r=>({...r,nodes:null})
 ]){let [a,b]=source();assert.equal(reviewedDashPhases([edit(a),b]).size,0);assert.equal(reviewedDashPhases([a,edit(b)]).size,0)}
 const roads=source();assert.equal(reviewedDashPhases([...roads,{id:'branch',nodes:['4307874006','new']}]).size,0);
 assert.equal(reviewedDashPhases(roads,[{id:'stop',connected:true,point:[1739.15,-2501.85],tags:{highway:'stop'}}]).size,0);
 const phases=reviewedDashPhases(roads);
 for(const over of [{layer:1},{structure:{}},{tunnel:true},{roadId:'other'},{laneLayout:{}},{spec:{...p().spec,width:14}},{spec:{...p().spec,forward:3}},{length:99}])assert.equal(reviewedPieceDashPhase({...p(),...over},phases),0);
});
const intervals=marks=>marks.filter(m=>m.colour==='white').map(m=>{let xs=m.vertices.filter((_,i)=>i%3===0);return [Math.min(...xs),Math.max(...xs)]});
test('north seam maintains exact 9m illustrative gap and cuts still clip phase-shifted paint',()=>{
 const phases=reviewedDashPhases(source()),piece=p(),phase=reviewedPieceDashPhase(piece,phases),original=roadMarkings(piece),shifted=roadMarkings(piece,[],null,phase);
 close(Math.min(...intervals(original).map(v=>v[0])),0);
 close(Math.min(...intervals(shifted).map(v=>v[0])),2.57919958716738);
 // Last upstream stripe ends 6.4208m before split, next starts 2.5792 after.
 close(6.42080041283262+Math.min(...intervals(shifted).map(v=>v[0])),9);
 assert.deepEqual(original.filter(m=>m.colour==='yellow'),shifted.filter(m=>m.colour==='yellow'));
 const cut=roadMarkings(piece,[[3.1,4.5]],null,phase);assert(intervals(cut).every(([l,r])=>r<=3.1+1e-8||l>=4.5-1e-8));
 // Visible piece slicing never changes global station phase.
 const subset=p(15,6),part=intervals(roadMarkings(subset,[],null,reviewedPieceDashPhase(subset,phases)));
 const whole=intervals(shifted).flatMap(([a,b])=>Math.min(21,b)>Math.max(15,a)?[[Math.max(a,15),Math.min(b,21)]]:[]);
 assert.equal(part.length,whole.length);part.forEach((q,i)=>q.forEach((v,j)=>close(v,whole[i][j])));
});
