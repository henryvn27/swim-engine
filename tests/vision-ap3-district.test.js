import test from 'node:test';
import assert from 'node:assert/strict';
import {createRouteGraph,routeFrom} from '../src/vision-ap3-route.js';
import {mapMatchNavigationFix} from '../src/vision-ap3-gnss.js';
import {navMapSegments,navRoadGeometry} from '../src/vision-ap3-road.js';
import {DISTRICT_START,MALL_LOT,districtStreetRects,districtPavedBands,districtMapSegments,districtMapMatch,districtParkingActors,districtParkingMarkings} from '../src/vision-ap3-district.js';

const paved=(x,z)=>districtPavedBands(z).some(b=>x>=b.left&&x<=b.right);
function assertPath(points){
 for(let i=1;i<points.length;i++){
  const [ax,az]=points[i-1],[bx,bz]=points[i],length=Math.hypot(bx-ax,bz-az);
  for(let d=0;d<=length;d+=.25){const t=length?d/length:0;assert(paved(ax+(bx-ax)*t,az+(bz-az)*t),'unpaved connection at '+[ax+(bx-ax)*t,az+(bz-az)*t]);}
 }
}
test('both physical highway exits meet a connected local street grid and the mall without discontinuity',()=>{
 assert.equal(DISTRICT_START,1800);
 for(const id of ['west-exit','exit']){
  const r=navRoadGeometry(DISTRICT_START-.1).roads.find(x=>x.id===id);
  const center=(r.left+r.right)/2;assert(paved(center,DISTRICT_START+.1));
 }
 assertPath([[12.2,1800],[12.2,1830],[41.1,1830],[41.1,1875],[83,1875],[83,1900]]);
 assertPath([[41.1,1800],[41.1,1970],[83,1970],[83,1900]]);
 assertPath([[12.2,1830],[12.2,1970],[41.1,1970],[41.1,1830],[12.2,1830]]);
 assert(!paved(30,1900),'city blocks are not one giant road');
 assert(!paved(105,1900),'retail footprint is not drivable pavement');
});
test('district topology contains a connected loop and mall approach from both exits without supplying control geometry',()=>{
 const segments=districtMapSegments(),g=createRouteGraph(navMapSegments());
 assert(routeFrom(g,'connector-approach','mall'));
 for(const origin of ['downtown','downtown-west','local-west-north','local-east-north']){const route=routeFrom(g,origin,'mall');assert(route&&route.at(-1)==='mall');}
 assert(routeFrom(g,'local-west-north','local-east-south'));
 for(const s of segments){assert.equal(s.controlledAccess,false);assert(!('x' in s)&&!('z' in s)&&!('points' in s)&&!('lane' in s));}
 assert(districtStreetRects.some(x=>x.id==='mall'));
});
test('local GNSS matches a road or mall aisle without inventing a fix in buildings or ambiguous intersections',()=>{
 assert.equal(districtMapMatch({eastM:41,northM:1850,time:2})?.segmentId,'local-east-mid');
 assert.equal(districtMapMatch({eastM:83,northM:1910,time:2})?.segmentId,'mall');
 assert.equal(mapMatchNavigationFix({eastM:85,northM:1910,time:2})?.segmentId,'mall');
 assert.equal(districtMapMatch({eastM:30,northM:1900,time:2}),null);
 assert.equal(districtMapMatch({eastM:41.1,northM:1830,time:2}),null);
 const fix=districtMapMatch({eastM:83,northM:1910,time:2});assert.deepEqual(Object.keys(fix).sort(),['confidence','progressM','segmentId','time']);
});
test('mall owns actual parked neighbors and full-scale open bays on a continuous lot',()=>{
 assert.equal(MALL_LOT.centerX,83);assert.equal(MALL_LOT.centerZ,1930);
 const actors=districtParkingActors(43);assert(actors.length>=12);assert.equal(new Set(actors.map(c=>c.id)).size,actors.length);
 assert(actors.every(c=>c.speed===0&&c.parkedDistrict&&paved(c.x,c.z)));
 assert(!actors.some(c=>Math.abs(c.x-(MALL_LOT.centerX+8))<.1&&Math.abs(c.z-MALL_LOT.centerZ)<2.25),'perpendicular bay stays open');
 assert(!actors.some(c=>Math.abs(c.x-(MALL_LOT.centerX-8))<.1&&Math.abs(c.z-MALL_LOT.centerZ)<3.5),'parallel bay stays open');
 const marks=districtParkingMarkings();
 const perp=marks.filter(m=>m.kind==='perpendicular-divider').sort((a,b)=>a.z1-b.z1);assert(perp.length>10);assert.equal(perp[1].z1-perp[0].z1,3);assert(Math.abs(Math.abs(perp[0].x2-perp[0].x1)-5.7)<1e-9);
 const parallel=marks.filter(m=>m.kind==='parallel-divider').sort((a,b)=>a.z1-b.z1);assert.equal(parallel[1].z1-parallel[0].z1,7);
});

test('world road renderer and barrier geometry use the same district paving without blocking intersections',async()=>{
 const {navRailSegments}=await import('../src/vision-ap3-road.js');
 const {districtBoundarySegments}=await import('../src/vision-ap3-district.js');
 for(const z of [1801,1830,1850,1875,1910,1970,2015]){
  const g=navRoadGeometry(z),bands=districtPavedBands(z);
  assert.deepEqual(g.roads.map(r=>({left:r.left,right:r.right})),bands);
 }
 const boundaries=districtBoundarySegments(1800,2024);assert(boundaries.length>15);
 for(const [x,z] of [[12.2,1800],[41.1,1800],[41.1,1830],[83,1880],[83,1970],[41.1,1970]]){
  assert(!boundaries.some(r=>Math.abs(Math.hypot(x-r.x0,z-r.from)+Math.hypot(x-r.x1,z-r.to)-Math.hypot(r.x1-r.x0,r.to-r.from))<1e-6),'blocked connection '+[x,z]);
 }
 const rails=navRailSegments(1800,2024);
 assert(rails.some(r=>r.name.startsWith('district-curb')&&r.heightM===.14));
 assert(rails.some(r=>r.from===r.to&&Math.abs(r.x1-r.x0)>1),'horizontal curb physical segment');
});
test('physical navigation traffic ends at district approaches and preserves real parked mall actors',async()=>{
 const {NAV_WORLD_ROUTE}=await import('../src/vision-ap3-world-route.js');
 const {seeded}=await import('../src/traffic.js');
 const rng=seeded(43),cars=NAV_WORLD_ROUTE.initialTraffic(rng,{startStation:1540});
 let seq=Math.max(...cars.map(c=>c.id),0);seq=NAV_WORLD_ROUTE.extendTraffic(cars,1600,rng,seq);
 assert(cars.some(c=>c.parkedDistrict));assert(cars.filter(c=>!c.parkedDistrict).every(c=>c.z<1800));
 const parked=cars.filter(c=>c.parkedDistrict).map(c=>({id:c.id,x:c.x,z:c.z,speed:c.speed}));
 NAV_WORLD_ROUTE.stepTraffic(cars,.05,{x:83,z:1930,speed:0});
 assert.deepEqual(cars.filter(c=>c.parkedDistrict).map(c=>({id:c.id,x:c.x,z:c.z,speed:c.speed})),parked);
 NAV_WORLD_ROUTE.extendTraffic(cars,1900,rng,seq);assert.equal(cars.filter(c=>c.parkedDistrict).length,parked.length);
});

test('local navigation gives a manual route to the mall without requesting a lane maneuver',async()=>{
 const {observeNavigation,manualDistrictState}=await import('../src/vision-ap3-route.js');
 const {createNavigationSession}=await import('../src/vision-ap3-session.js');
 const graph=createRouteGraph(navMapSegments());
 const fix={segmentId:'local-east-mid',progressM:20,confidence:.85,time:1};
 assert.deepEqual(manualDistrictState(graph,fix,1),{local:true,parkingAvailable:false});
 assert.deepEqual(manualDistrictState(graph,{...fix,segmentId:'mall'},1),{local:true,parkingAvailable:true});
 assert.deepEqual(manualDistrictState(graph,{...fix,segmentId:'mall'},3),{local:false,parkingAvailable:false});
 const state=observeNavigation(graph,fix,null,'mall',1);
 assert.equal(state.status,'off-highway');assert.equal(state.manual,true);assert.equal(state.route.at(-1),'mall');assert.equal(state.maneuver,undefined);
 const session=createNavigationSession(graph,{destination:'mall'});session.setEnabled(true);
 const result=session.update({time:1,fix,assistActive:true,adjacent:{left:'observed',right:'observed'}});
 assert.equal(result.enabled,false);assert.equal(result.suggestion,null);
 assert.equal(observeNavigation(graph,{...fix,segmentId:'mall'},null,'mall',1).arrived,true);
});

test('commercial district adds two additional continuous cross-street links and non-drivable building blocks',async()=>{
 const {DISTRICT_BUILDINGS,districtBoundarySegments}=await import('../src/vision-ap3-district.js');
 assertPath([[12.2,1830],[12.2,1875],[41.1,1875],[41.1,1830]]);
 assertPath([[12.2,1970],[12.2,2020],[41.1,2020],[41.1,1970]]);
 const g=createRouteGraph(navMapSegments());
 for(const id of ['cross-mid','cross-top','local-west-upper'])assert.equal(routeFrom(g,id,'mall').at(-1),'mall');
 for(const b of DISTRICT_BUILDINGS)assert(!paved((b.left+b.right)/2,(b.south+b.north)/2));
 assert.equal(districtBoundarySegments(1800,2024).filter(b=>b.name.startsWith('district-block-')).length,24);
});

test('manual mall handoff is announced before the freeway ends, not during unrelated highway driving',async()=>{
 const {navigationManualHandoff}=await import('../src/vision-ap3-route.js');
 const graph=createRouteGraph(navMapSegments());
 assert(navigationManualHandoff(graph,{maneuver:{to:'downtown',distanceM:100}},'mall'));
 assert(!navigationManualHandoff(graph,{maneuver:{to:'downtown',distanceM:200}},'mall'));
 assert(!navigationManualHandoff(graph,{maneuver:{to:'downtown',distanceM:100}},'downtown'));
 assert(!navigationManualHandoff(graph,{maneuver:{to:'east-freeway',distanceM:50}},'mall'));
});
