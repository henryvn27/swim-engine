import test from 'node:test';
import assert from 'node:assert/strict';
import {auditCrossingOmissions} from '../scripts/atlanta/audit-crossing-omissions.mjs';
import {buildRoadSurfaces} from '../src/atlanta-road-network.js';
const road=(id,nodes,points,tags={})=>({id,osmWay:id,nodes,points,tags:{highway:'primary',lanes:'2',...tags}});
const mark=(id,point,tags={})=>({id,point,connected:true,tags:{highway:'crossing',crossing:'traffic_signals',...tags}});
const run=(roads,controls,opts={})=>{
 const pieces=buildRoadSurfaces(roads,()=>0,{controls}).pieces;
 return auditCrossingOmissions({roads,controls,pieces,...opts});
};
test('actual strip paint is counted, duplicate/unmarked/disconnected controls excluded',()=>{
 const r=road('r',['s','c','e'],[[0,0],[0,15],[0,30]]),c=mark('c',[0,15]);
 const result=run([r],[c,c,mark('u',[0,10],{'crossing:markings':'no'}),{...mark('d',[0,5]),connected:false}]);
 assert.deepEqual(result.groups.signal,{total:1,painted:1,missing:{}});assert.deepEqual(result.omissions,[]);
});
test('actual adjacent endpoint-only strips are reported, not painted or guessed',()=>{
 const a=road('a',['start','c'],[[0,0],[0,15]]),b=road('b',['c','end'],[[0,15],[0,30]]),c=mark('c',[0,15]);
 const result=run([a,b],[c]);
 assert.deepEqual(result.groups.signal,{total:1,painted:0,missing:{'way-endpoint-only':1}});
 assert.equal(result.omissions[0].detail.length,2);assert(result.omissions[0].detail.every(r=>r.stripRows&&!r.eligible));
});
test('interior node too close to source end lacks full band support',()=>{
 const r=road('r',['s','c','e'],[[0,0],[0,.4],[0,30]]),c=mark('c',[0,.4],{crossing:'uncontrolled'});
 const q=run([r],[c]);assert.equal(q.groups.other.missing['interior-missing-full-band-support'],1);assert.equal(q.omissions[0].detail[0].eligible,false);
});
test('no motor membership and grade excluded remain distinct, mapped path source shown',()=>{
 const r=road('r',['s','elev','e'],[[0,0],[0,15],[0,30]],{bridge:'yes',layer:'1'}),a=mark('none',[5,15],{crossing:'uncontrolled'}),b=mark('elev',[0,15]);
 const path={id:'path',nodes:['none'],tags:{highway:'footway'}};
 const q=run([r],[a,b],{paths:[path]});assert.equal(q.groups.signal.missing['grade-excluded'],1);assert.equal(q.groups.other.missing['no-motor-membership'],1);assert.equal(q.omissions[0].pathWays[0].way,'path');
});
test('reviewed path-painted nodes and junction-painted nodes count once independent of strip',()=>{
 const c=mark('c',[0,0]),d=mark('d',[0,10]),e=mark('e',[0,20]);
 const q=auditCrossingOmissions({roads:[],pieces:[{junction:true,paint:[{kind:'mapped-crosswalk',node:'d'}]}],controls:[c,d,e],pathPaint:{nodes:new Set(['c']),paint:[{}]},include:p=>p.id!=='e'});
 assert.deepEqual(q.groups.signal,{total:2,painted:2,missing:{}});
});
