import {test} from 'node:test';import assert from 'node:assert/strict';
import {createRouteGraph} from '../src/vision-ap3-route.js';
import {createNavigationSession} from '../src/vision-ap3-session.js';
import {navMapSegments} from '../src/vision-ap3-road.js';
const graph=createRouteGraph(navMapSegments());
const sample=(time=1,overrides={})=>({time,fix:{segmentId:'connector-approach',time,confidence:.85,progressM:200},adjacent:{right:'observed',left:'observed'},assistActive:true,manualOverride:false,pilotActive:false,queueDirection:null,...overrides});
test('session requires route activation and matching confirmation before queuing',()=>{
 const s=createNavigationSession(graph);assert.equal(s.update(sample()).suggestion,null);s.setEnabled(true);
 const a=s.update(sample(2));assert.equal(a.suggestion.direction,'right');assert.equal(s.confirm('wrong',sample(2.1)).request,null);
 const b=s.confirm(a.suggestion.id,sample(2.2));assert.equal(b.request.direction,'right');assert.equal(s.confirm(a.suggestion.id,sample(2.3)).request,null);
});
test('stale navigation cancels only the navigation-owned waiting queue, never the active maneuver or manual signal',()=>{
 const s=createNavigationSession(graph);s.setEnabled(true);const a=s.update(sample(2));s.confirm(a.suggestion.id,sample(2.1));
 assert.equal(s.update(sample(3,{fix:null,queueDirection:'right',pilotActive:true})).cancelQueue,false);
 assert.equal(s.update(sample(3.1,{fix:null,queueDirection:'right'})).cancelQueue,true);
 assert.equal(s.update(sample(3.2,{fix:null,queueDirection:'left'})).cancelQueue,false);
});
test('off-highway and destination selection disarm navigation; decline never issues a lane request',()=>{
 const s=createNavigationSession(graph);s.setEnabled(true);const a=s.update(sample(2));s.decline(a.suggestion.id);
 assert.equal(s.confirm(a.suggestion.id,sample(2.1)).request,null);
 assert.equal(s.update(sample(3,{fix:{segmentId:'downtown',time:3,confidence:.85,progressM:0}})).enabled,false);
 assert(s.setDestination('east-through'));assert.equal(s.enabled,false);
});

test('arriving on the selected freeway disarms navigation and preserves explicit arrival state after driving past it',()=>{
 const s=createNavigationSession(graph,{destination:'connector-through'});s.setEnabled(true);s.update(sample(1));
 const arrival=s.update(sample(2,{fix:{segmentId:'connector-through',time:2,confidence:.85,progressM:20}}));
 assert.equal(arrival.enabled,false);assert.equal(arrival.navigation.status,'arrived');assert.equal(arrival.suggestion,null);
 s.setEnabled(true);
 const beyond=s.update(sample(3,{fix:{segmentId:'connector-north',time:3,confidence:.85,progressM:20}}));
 assert.equal(beyond.enabled,false);assert.equal(beyond.navigation.status,'arrived');
 assert(s.setDestination('downtown'));assert.notEqual(s.update(sample(4)).navigation.status,'arrived');
});
