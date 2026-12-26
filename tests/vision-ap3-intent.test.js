import {test} from 'node:test';import assert from 'node:assert/strict';
import {createNavigationIntent} from '../src/vision-ap3-intent.js';
const nav={status:'available',route:['connector','east'],remainingM:800,maneuver:{kind:'interchange',side:'right',distanceM:350,to:'east'}};
const state=(time=1,patch={})=>({time,enabled:true,assistActive:true,navigation:nav,navigationTime:time,adjacent:{left:'observed',right:'observed'},laneChangeActive:false,manualOverride:false,...patch});
test('route suggestion requires exact fresh driver confirmation, and confirms only once',()=>{
 const p=createNavigationIntent();
 const a=p.update(state());assert.equal(a.suggestion.direction,'right');assert.equal(a.suggestion.reason,'route');assert.equal(a.request,null);
 assert.equal(p.update(state(1.2)).request,null);
 assert.equal(p.confirm('wrong-token',state(1.3)).request,null);
 const c=p.confirm(a.suggestion.id,state(1.4));assert.deepEqual(c.request,{id:a.suggestion.id,direction:'right',reason:'route'});
 assert.equal(p.confirm(a.suggestion.id,state(1.5)).request,null);
 assert.equal(p.update(state(1.6)).request,null);
});
test('a confirmed request can queue on an observed occupied side but cannot be fabricated or auto-confirmed',()=>{
 const p=createNavigationIntent(),blocked=state(1,{adjacent:{left:'observed',right:'occupied'}}),a=p.update(blocked);
 assert.equal(a.suggestion.direction,'right');assert.equal(a.request,null);
 const c=p.confirm(a.suggestion.id,state(1.2,{adjacent:blocked.adjacent}));assert.equal(c.request.direction,'right');
 // Physical queue independently decides the gap; the intent policy never supplies steering or clearance.
 assert(!('steer' in c.request));assert(!('clear' in c.request));
 const q=createNavigationIntent();assert.equal(q.update(state(1,{adjacent:{right:'unknown'}})).suggestion,null);
});
test('decline, stale observations, changed junction, and manual override invalidate old confirmation',()=>{
 for(const patch of [{navigation:{...nav,route:['connector','other'],maneuver:{...nav.maneuver,to:'other'}}},{navigationTime:0},{manualOverride:true},{enabled:false},{assistActive:false},{laneChangeActive:true},{adjacent:{right:'unknown'}}]){
  const p=createNavigationIntent(),a=p.update(state());assert.equal(p.confirm(a.suggestion.id,state(2,patch)).request,null);
 }
 const p=createNavigationIntent(),a=p.update(state());p.decline(a.suggestion.id);assert.equal(p.confirm(a.suggestion.id,state(1.2)).request,null);assert.equal(p.update(state(1.3)).suggestion,null);
 const q=createNavigationIntent(),b=q.update(state());assert.equal(q.confirm(b.suggestion.id,state(8)).request,null);
});
test('passing suggestion needs fresh confirmed slower measured lead and no imminent route conflict',()=>{
 const noManeuver={status:'available',route:['connector','east'],remainingM:1500,maneuver:{kind:'continue',distanceM:1000,to:'east'}};
 const lead={status:'tracked',time:1,lead:{rangeM:35,rangeRateMps:-3}};
 const inputs=state(1,{navigation:noManeuver,egoSpeedMps:25,setSpeedMps:30,association:lead});
 const p=createNavigationIntent(),r=p.update(inputs);assert.equal(r.suggestion.reason,'passing');assert.equal(r.suggestion.direction,'left');
 for(const a of [{...lead,status:'unresolved'},{...lead,time:0},{...lead,lead:{rangeM:35,rangeRateMps:-25}},{...lead,lead:{rangeM:2,rangeRateMps:-3}}]){
  const q=createNavigationIntent();assert.equal(q.update({...inputs,association:a}).suggestion,null);
 }
 assert.equal(createNavigationIntent().update({...inputs,navigation:nav}).suggestion.reason,'route');
});
test('no repeated proposal during cooling down or absent supported highway navigation',()=>{
 const p=createNavigationIntent(),a=p.update(state());assert(p.confirm(a.suggestion.id,state(1.1)).request);
 assert.equal(p.update(state(2)).suggestion,null);
 assert.equal(p.update(state(3,{navigation:{status:'off-highway'}})).suggestion,null);
});

test('a current route recommendation survives continued updates and a brief loss of adjacent paint without authorizing stale confirmation',()=>{
 const p=createNavigationIntent(),a=p.update(state(1)).suggestion;
 assert(a.ready);
 for(const t of [2,4,6,8])assert.equal(p.update(state(t)).suggestion.id,a.id);
 const hidden=state(9,{adjacent:{right:'unknown'}});
 const unavailable=p.update(hidden).suggestion;assert.equal(unavailable.id,a.id);assert.equal(unavailable.ready,false);
 assert.equal(p.confirm(a.id,hidden).request,null);
 const restored=p.update(state(10)).suggestion;assert.equal(restored.id,a.id);assert(restored.ready);
 assert.equal(p.confirm(a.id,state(10.1)).request.direction,'right');
});
