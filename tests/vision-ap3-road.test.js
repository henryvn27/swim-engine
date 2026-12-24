import {test} from 'node:test';import assert from 'node:assert/strict';
import {NAV_JUNCTIONS,NAV_EAST_WIDEN,navRoadGeometry,NAV_LANE,navMapSegments} from '../src/vision-ap3-road.js';
const width=r=>r.right-r.left;
test('navigation course has a real continuous lane and two physically separating branch ribbons',()=>{
 const before=navRoadGeometry(NAV_JUNCTIONS.interchange.start-1);
 assert.equal(before.roads.length,1);assert.equal(width(before.roads[0]),5*NAV_LANE);
 const split=navRoadGeometry(NAV_JUNCTIONS.interchange.start);
 assert.equal(split.roads.length,2);assert.equal(split.roads[0].right,split.roads[1].left);
 const after=navRoadGeometry(NAV_JUNCTIONS.interchange.end+1);
 assert(after.roads[1].left-after.roads[0].right>8);assert(Math.abs(width(after.roads[1])-NAV_LANE)<1e-8);assert(Math.abs(width(navRoadGeometry(NAV_EAST_WIDEN.end+1).roads[1])-NAV_LANE*2)<1e-8);
 assert(after.barriers.some(b=>b.name==='main-right'));assert(after.barriers.some(b=>b.name==='east-left'));
});
test('the eastbound exit is an additional physical lane branch, not a teleport or a route-only label',()=>{
 const j=NAV_JUNCTIONS.exit, before=navRoadGeometry(j.start-1);
 assert.equal(before.roads.length,3);
 const split=navRoadGeometry(j.start);assert.equal(split.roads.length,4);assert.equal(split.roads.find(r=>r.id==='east').right,split.roads.find(r=>r.id==='exit').left);
 const after=navRoadGeometry(j.end+1),exit=after.roads.find(r=>r.id==='exit');assert(exit.left-after.roads.find(r=>r.id==='east').right>8);assert(Math.abs(width(exit)-NAV_LANE)<1e-8);
 assert(after.barriers.some(b=>b.name==='exit-left'));
});
test('road edges and marking x coordinates remain continuous along each actual branch',()=>{
 for(const j of Object.values(NAV_JUNCTIONS)){
  for(let z=j.start;z<j.end;z++){
   const a=navRoadGeometry(z),b=navRoadGeometry(z+1);
   for(const x of a.roads){const y=b.roads.find(o=>o.id===x.id);if(y){assert(Math.abs(x.left-y.left)<.4);assert(Math.abs(x.right-y.right)<.4);}}
   for(const m of a.markings){assert(a.roads.some(r=>m.x>=r.left-1e-7&&m.x<=r.right+1e-7));}
  }
 }
});
test('navigation map topology names actual branches and does not include steering poses',()=>{
 const s=navMapSegments();
 assert(s.some(x=>x.id==='connector-approach'&&x.next.some(e=>e.kind==='interchange'&&e.to==='east-ramp')));
 assert(s.some(x=>x.id==='east-freeway'&&x.next.some(e=>e.kind==='exit'&&e.to==='downtown-exit')));
 assert(s.every(x=>!('x' in x)&&!('lane' in x)&&!('polyline' in x)));
});
test('world barrier segments follow separate lane edges and leave the gore opening clear',async()=>{
 const {navRailSegments}=await import('../src/vision-ap3-road.js');
 const rails=navRailSegments(480,1700);assert(rails.length>100);
 for(const r of rails){assert(r.to-r.from<=3);assert(Number.isFinite(r.x0)&&Number.isFinite(r.x1));}
 assert(!rails.some(r=>r.name==='east-left'&&r.from<NAV_JUNCTIONS.interchange.start+30));
 assert(rails.some(r=>r.name==='east-left'&&r.from>NAV_JUNCTIONS.interchange.end));
 assert(rails.some(r=>r.name==='exit-left'&&r.from>NAV_JUNCTIONS.exit.end));
});
test('original ramp lane keeps continuous right paint during auxiliary lane addition',()=>{
 for(let z=NAV_EAST_WIDEN.start;z<NAV_EAST_WIDEN.end;z+=1){
  const g=navRoadGeometry(z),r=g.roads.find(q=>q.id==='east');
  const p=g.markings.find(m=>m.id==='east-divider');
  assert(p&&Math.abs(p.x-r.left-NAV_LANE)<1e-8);
  if(r.right-r.left<1.5*NAV_LANE)assert.equal(p.kind,'solid');
 }
});
test('outside freeway shoulder keeps the barrier separate from the right travel lane',()=>{
 for(const z of [100,540,810,1200,1400,1600]){
  const g=navRoadGeometry(z),outer=g.roads.at(-1),barrier=g.barriers.find(b=>b.name===outer.id+'-right');
  assert(barrier&&barrier.x-outer.right>=2.7);
 }
});

test('missed east interchange has a physically continuous alternate lane and no teleport',()=>{
 const j=NAV_JUNCTIONS.alternate;
 const before=navRoadGeometry(j.start-1).roads.find(r=>r.id==='main');
 const split=navRoadGeometry(j.start),west=split.roads.find(r=>r.id==='west-exit'),main=split.roads.find(r=>r.id==='main');
 assert.equal(west.right,before.right);assert.equal(west.left,main.right);
 const after=navRoadGeometry(j.end+1),route=after.roads.find(r=>r.id==='west-exit');
 assert(route.left-after.roads.find(r=>r.id==='main').right>7);
 assert(after.roads.find(r=>r.id==='east').left-route.right>5);
 assert.equal(navRoadGeometry(1601).roads.find(r=>r.id==='west-exit').controlledAccess,false);
});

test('separated connector lanes have a paved usable shoulder and rail edges outside it',()=>{
 for(const z of [750,900,1200,1300]){
  const g=navRoadGeometry(z),main=g.roads.find(r=>r.id==='main'),rail=g.barriers.find(r=>r.name==='main-right');
  assert(main.rightShoulder>2.4);assert(rail.x-main.right>2.5);
 }
});
test('urban navigation fixtures stay outside all actual travel lanes',async()=>{
 const {navigationLampSites}=await import('../src/vision-ap3-road.js');
 for(let z=12;z<1800;z+=48){const roads=navRoadGeometry(z).roads,sites=navigationLampSites(z);assert(sites.length);for(const s of sites)assert(!roads.some(r=>s.poleX>=r.left&&s.poleX<=r.right));}
});
