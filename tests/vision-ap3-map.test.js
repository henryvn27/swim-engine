import {test} from 'node:test';import assert from 'node:assert/strict';
import {createRouteGraph} from '../src/vision-ap3-route.js';
import {navMapSegments,navRoadGeometry} from '../src/vision-ap3-road.js';
import {NAV_MAP_ROADS,NAV_MAP_STARTS,NAV_MAP_DESTINATIONS,mapPoint,mapDraft,mapRouteDetails} from '../src/vision-ap3-map.js';
import {navigationStartPose} from '../src/vision-ap3-world-route.js';
import {mapMatchNavigationFix} from '../src/vision-ap3-gnss.js';
const graph=createRouteGraph(navMapSegments());
test('display map covers every real road segment and route junction',()=>{
 assert.deepEqual(Object.keys(NAV_MAP_ROADS).sort(),graph.ids);
 const on=(p,a,b)=>Math.abs(Math.hypot(p[0]-a[0],p[1]-a[1])+Math.hypot(p[0]-b[0],p[1]-b[1])-Math.hypot(a[0]-b[0],a[1]-b[1]))<.002;
 const meet=(a,b,c,d)=>{if([a,b].some(p=>on(p,c,d))||[c,d].some(p=>on(p,a,b)))return true;const turn=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);return turn(a,b,c)*turn(a,b,d)<0&&turn(c,d,a)*turn(c,d,b)<0;};
 for(const id of graph.ids)for(const e of graph.segment(id).next){
  const a=NAV_MAP_ROADS[id],b=NAV_MAP_ROADS[e.to];
  if(graph.segment(id).controlledAccess||['downtown','downtown-west'].includes(id))assert.deepEqual(a.at(-1),b[0]);
  else assert(a.slice(1).some((p,i)=>b.slice(1).some((q,j)=>meet(a[i],p,b[j],q))),id+' and '+e.to+' must meet on map');
 }
 assert.equal(mapPoint(graph,{segmentId:'missing',progressM:0}),null);
 assert.equal(mapPoint(graph,{segmentId:'east-ramp',progressM:900}),null);
});
test('each selectable starting point is a valid forward lane on the actual map',()=>{
 for(const s of NAV_MAP_STARTS){
  const pose=navigationStartPose(s.id),fix=mapMatchNavigationFix({eastM:pose.x,northM:-pose.z,time:0});
  assert.equal(fix.segmentId,s.segmentId);assert(Math.abs(fix.progressM-s.progressM)<.01);
  assert(navRoadGeometry(-pose.z).roads.some(r=>pose.x-r.left>1.2&&r.right-pose.x>1.2));
 }
 assert.throws(()=>navigationStartPose('unknown'));
});
test('route preview is a true graph route, rejects impossible reverse routes and never sets controls',()=>{
 const first=mapDraft(graph,null,'connector-start','downtown');
 assert(first.valid&&first.route.includes('east-ramp')&&first.route.includes('downtown-exit'));
 assert(mapDraft(graph,null,'east-start','downtown').valid);
 assert.equal(mapDraft(graph,null,'east-start','connector-through').valid,false);
 assert.equal(mapDraft(graph,null,'connector-mid','connector-through').valid,false,'the chosen start is already past that destination entrance');
 assert.equal(mapDraft(graph,null,'bogus','downtown').valid,false);
 assert.equal(mapDraft(graph,null,'connector-start','bogus').valid,false);
 assert.equal(mapDraft(graph,null,null,'downtown').valid,true);
 assert.deepEqual(mapDraft(graph,{segmentId:'east-freeway',progressM:200},null,'downtown').route,['east-freeway','downtown-exit','downtown']);
});

test('route planner shows the actual route distance, maneuver count and alternate downtown arrival',()=>{
 const east=mapDraft(graph,null,'connector-start','downtown');
 const a=mapRouteDetails(graph,east.route,east.start,'downtown');
 assert.equal(a.distanceM,1510);assert.equal(a.maneuvers,2);assert.equal(a.arrivalSegment,'downtown');
 const west=mapDraft(graph,null,'connector-mid','downtown');
 const b=mapRouteDetails(graph,west.route,west.start,'downtown');
 assert.equal(b.distanceM,840);assert.equal(b.maneuvers,1);assert.equal(b.arrivalSegment,'downtown-west');
 assert.deepEqual(b.destinationPoint,mapPoint(graph,{segmentId:'downtown-west',progressM:0}));
});

test('mall route is available from both real highway approaches and the local grid',()=>{
 for(const start of ['connector-start','east-start','connector-mid']){const draft=mapDraft(graph,null,start,'mall');assert(draft.valid);assert.equal(draft.route.at(-1),'mall');assert(Number.isFinite(mapRouteDetails(graph,draft.route,draft.start,'mall').distanceM));}
 assert(mapDraft(graph,{segmentId:'local-west-mid',progressM:20},null,'mall').valid);
});
