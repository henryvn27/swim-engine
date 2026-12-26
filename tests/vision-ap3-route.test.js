import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRouteGraph,routeFrom,observeNavigation} from '../src/vision-ap3-route.js';
const segments=[
 {id:'connector-north',lengthM:700,controlledAccess:true,next:[{to:'connector-through',kind:'continue'},{to:'interchange-east',kind:'interchange',side:'right'}]},
 {id:'connector-through',lengthM:800,controlledAccess:true,next:[{to:'east-return',kind:'interchange',side:'right'}]},
 {id:'interchange-east',lengthM:120,controlledAccess:true,next:[{to:'east-freeway',kind:'continue'}]},
 {id:'east-return',lengthM:500,controlledAccess:true,next:[{to:'east-freeway',kind:'continue'}]},
 {id:'east-freeway',lengthM:520,controlledAccess:true,next:[{to:'downtown-exit',kind:'exit',side:'right'}]},
 {id:'downtown-exit',lengthM:150,controlledAccess:false,next:[]},
 {id:'isolated',lengthM:100,controlledAccess:true,next:[]}
];
const graph=()=>createRouteGraph(segments);
test('choose shortest mapped connections, not physical actor positions',()=>{
 const r=routeFrom(graph(),'connector-north','downtown-exit');
 assert.deepEqual(r,['connector-north','interchange-east','east-freeway','downtown-exit']);
 assert.equal(routeFrom(graph(),'isolated','downtown-exit'),null);
 assert.equal(routeFrom(graph(),'no-such-road','downtown-exit'),null);
});
test('map-matched observation produces only conservative quantized guidance and reroutes a missed junction',()=>{
 const g=graph(),dest='downtown-exit';
 const r=routeFrom(g,'connector-north',dest);
 const here=observeNavigation(g,{segmentId:'connector-north',progressM:413,confidence:.9,time:1},r,dest,1.05);
 assert.equal(here.status,'available');assert.deepEqual(here.maneuver,{kind:'interchange',side:'right',distanceM:300,to:'interchange-east'});
 assert.equal(here.remainingM,950);
 assert(!('x' in here));assert(!('lane' in here));
 const missed=observeNavigation(g,{segmentId:'connector-through',progressM:311,confidence:.9,time:2},r,dest,2.05);
 assert.equal(missed.status,'rerouted');assert.deepEqual(missed.route,['connector-through','east-return','east-freeway','downtown-exit']);
 assert.equal(missed.maneuver.to,'east-return');
});
test('stale, uncertain, impossible or wrong-road observations never create navigation instructions',()=>{
 const g=graph(),r=routeFrom(g,'connector-north','downtown-exit'),s={segmentId:'connector-north',progressM:400,confidence:.9,time:1};
 for(const p of [{time:0},{confidence:.29},{progressM:-1},{progressM:900},{segmentId:'unknown'},{time:2}]){
  const out=observeNavigation(g,{...s,...p},r,'downtown-exit',1.05);assert.equal(out.status,'unavailable');assert(!out.maneuver);
 }
 const end=observeNavigation(g,{...s,segmentId:'downtown-exit',progressM:20},r,'downtown-exit',1.05);
 assert.equal(end.status,'off-highway');assert(!end.maneuver);
});
test('reject malformed map edges and validate immutable graph input',()=>{
 assert.throws(()=>createRouteGraph([{id:'x',lengthM:5,controlledAccess:true,next:[{to:'missing',kind:'continue'}]}]));
 assert.throws(()=>createRouteGraph([{id:'x',lengthM:5,controlledAccess:true,next:[]},{id:'x',lengthM:6,controlledAccess:true,next:[]}]));
 assert.throws(()=>createRouteGraph([{id:'x',lengthM:0,controlledAccess:true,next:[]}]));
});

test('real road graph reroutes to a second physical approach only after missing the primary interchange',async()=>{
 const {navMapSegments}=await import('../src/vision-ap3-road.js'),g=createRouteGraph(navMapSegments());
 const primary=routeFrom(g,'connector-approach','downtown');
 assert(primary.includes('east-ramp'),'primary route should use the original east interchange');
 const reroute=observeNavigation(g,{segmentId:'connector-through',progressM:80,confidence:.85,time:1},primary,'downtown',1);
 assert.equal(reroute.status,'rerouted');assert.equal(reroute.maneuver.to,'west-ramp');
 assert.deepEqual(reroute.route,['connector-through','west-ramp','west-approach','downtown-west']);
 const arrived=observeNavigation(g,{segmentId:'downtown-west',progressM:20,confidence:.85,time:2},reroute.route,'downtown',2);
 assert.equal(arrived.status,'off-highway');assert.equal(arrived.arrived,true);
 assert.equal(observeNavigation(g,{segmentId:'downtown-west',progressM:20,confidence:.85,time:2},null,'connector-north',2).arrived,false);
});

test('arrival on a selected controlled-access destination is not an unavailable route',()=>{
 const g=graph(),dest='east-freeway',r=routeFrom(g,'connector-north',dest);
 const arrived=observeNavigation(g,{segmentId:dest,progressM:10,confidence:.85,time:1},r,dest,1);
 assert.deepEqual(arrived,{status:'arrived',arrived:true});
 const other=observeNavigation(g,{segmentId:'interchange-east',progressM:10,confidence:.85,time:1},r,dest,1);
 assert.notEqual(other.status,'arrived');
});
