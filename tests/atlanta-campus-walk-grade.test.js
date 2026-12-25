import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {buildAtlantaDistrict} from '../src/atlanta-district.js';import {meshHeightNear,prepareGroundIndex} from '../src/atlanta-physical-region.js';import {CAMPUS_ROAD_MEASUREMENTS} from '../src/atlanta-campus-road-measurements.js';import {measuredRoadProfile} from '../src/atlanta-measured-road-grade.js';import {publicMotorRoad} from '../src/atlanta-world-geometry.js';import {junctionSurfaceHeight} from '../src/atlanta-road-junctions.js';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url))),fixture=read('./fixtures/atlanta-campus-walk.json'),terrain=read('../public/atlanta-data/terrain.json');terrain.hillGrid=read('../public/atlanta-data/hill-lidar-ground-v1.json');
const street=fixture.roads.find(r=>r.id==='365406930'),aisle=fixture.roads.find(r=>r.id==='43393621');
test('actual measured Fourth Street centreline and shared lower aisle node keep the same grade mesh, no unsupported plane',()=>{
 const q=buildAtlantaDistrict({...fixture,terrain,cx:-515.75,cz:-2957.09,radius:160}),collider=q.colliderGround.map(m=>m.sampleIndex?m:prepareGroundIndex(m));
 let maxErr=0;
 for(const [s,x,z,h,n,spread] of CAMPUS_ROAD_MEASUREMENTS['365406930']){
  assert.ok(n>=2&&spread<=.18);const y=meshHeightNear([q.roadGround],x,z,h,2);assert.ok(Number.isFinite(y),JSON.stringify({s,x,z,h}));maxErr=Math.max(maxErr,Math.abs(y-h));
  const physical=meshHeightNear(collider,x,z,y,.15);assert.ok(Number.isFinite(physical)&&Math.abs(y-physical)<.001);
 }
 assert.ok(maxErr<.20,maxErr);
 const fan=q.pieces.find(p=>p.junctionId==='69370152');assert.ok(fan);for(const mouth of fan.mouths){const rows=q.pieces.filter(p=>p.roadId===mouth.roadId);for(let i=0;i<=20;i++){const t=i/20,v=mouth.ends[0].map((a,k)=>a+(mouth.ends[1][k]-a)*t),y=junctionSurfaceHeight(fan,v[0],v[2]),r=Math.max(...rows.map(p=>junctionSurfaceHeight(p,v[0],v[2])??-Infinity));assert.ok(Math.abs(y-v[1])<1e-5&&Math.abs(r-v[1])<1e-5,JSON.stringify({v,y,r}));}}
 const points=[[-522.02,-2959.05],[-518.68,-2957.14],[-512.53,-2953.39],[-511.09,-2952.51]];
 let count=0,maxStep=0,last=null;
 for(let i=1;i<points.length;i++){const [a,b]=[points[i-1],points[i]],n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.05);for(let j=0;j<=n;j++){
  const t=j/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t,h=meshHeightNear([q.roadGround,q.sidewalks.physical],x,z,-20.7,1.2),v=meshHeightNear(q.ground,x,z,h??-20.7,1.2),c=meshHeightNear(collider,x,z,h??-20.7,1.2);assert.ok(Number.isFinite(h)&&Number.isFinite(v)&&Number.isFinite(c)&&Math.abs(v-c)<.001,JSON.stringify({x,z,h,v,c}));
  if(last!=null)maxStep=Math.max(maxStep,Math.abs(h-last));last=h;count++;
 }}
 assert.ok(maxStep<.12,JSON.stringify({count,maxStep}));console.log({maxErr,count,maxStep});
});
test('measured correction fades continuously outside surveyed cells, rejects changed, clipped and grade-separated ways; steep aisle not authorized for public auto routing',()=>{
 const base=s=>-18-s*.01,p=measuredRoadProfile(street,base);assert.ok(p);const first=CAMPUS_ROAD_MEASUREMENTS[street.id][0][0],last=CAMPUS_ROAD_MEASUREMENTS[street.id].at(-1)[0],eps=.0001;
 for(const s of [first-24,first,last,last+24])assert.ok(Math.abs(p.evaluate(s-eps,base(s-eps))-p.evaluate(s+eps,base(s+eps)))<.002);
 for(const other of [{...street,clipped:true},{...street,tags:{...street.tags,bridge:'yes'}},{...street,tags:{...street.tags,tunnel:'yes'}},{...street,tags:{...street.tags,layer:'1'}},{...street,points:street.points.map(([x,z])=>[x+.1,z])}])assert.equal(measuredRoadProfile(other,base),null);
 assert.equal(publicMotorRoad(street),true);assert.equal(publicMotorRoad(aisle),false);
});

import {weldMeasuredWalkBoundary} from '../src/atlanta-measured-walk-seam.js';
test('measured same-level shared edge weld rejects unrelated, interior, ambiguous and excessively different planes',()=>{
 const v=[1,.15,0],owner={owner:'sidewalk',p:[[0,0,0],[2,.10,0],[0,0,2]]};
 assert.deepEqual(weldMeasuredWalkBoundary(v,[owner],1),[1,.05,0]);
 assert.equal(weldMeasuredWalkBoundary(v,[owner],.49),v);
 assert.equal(weldMeasuredWalkBoundary(v,[{...owner,owner:'road'}],1),v);
 assert.equal(weldMeasuredWalkBoundary(v,[{...owner,owner:'bridgeWalkway'}],1),v);
 assert.equal(weldMeasuredWalkBoundary(v,[owner,{...owner,p:owner.p.map(([x,y,z])=>[x,y+.02,z])}],1),v);
 const high=[1,1,0],inside=[.5,.15,.5];assert.equal(weldMeasuredWalkBoundary(high,[owner],1),high);assert.equal(weldMeasuredWalkBoundary(inside,[owner],1),inside);
});

import {AtlantaTileStore,visualBuildings} from '../src/atlanta-tile-store.js';
const worldPath=new URL('../public/atlanta-world-v2/manifest.json',import.meta.url),sceneryPath=new URL('../public/atlanta-scenery-v1/manifest.json',import.meta.url);
test('actual public atlas campus walk keeps continuous clipped sidewalk/footway seam, with physical mesh agreement',{skip:!fs.existsSync(worldPath)||!fs.existsSync(sceneryPath)},async()=>{
 const open=base=>AtlantaTileStore.open('unused',{fetchBytes:p=>fs.readFileSync(new URL('../public/'+base+'/'+p,import.meta.url))}),atlas=await open('atlanta-world-v2'),scenery=await open('atlanta-scenery-v1'),cx=-515.75,cz=-2957.09,world=await atlas.around(cx,cz,780),s=await scenery.around(cx,cz,780);
 const q=buildAtlantaDistrict({...world,parking:s.parking,buildings:visualBuildings(world.buildings),terrain,cx,cz,radius:240}),collider=q.colliderGround.map(m=>m.sampleIndex?m:prepareGroundIndex(m));
 let n=0,last=null,max=0;
 const pts=[[-522.02,-2959.05],[-518.68,-2957.14],[-512.53,-2953.39],[-511.09,-2952.51]];
 for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],steps=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.025);for(let j=0;j<=steps;j++){
  const t=j/steps,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t,h=meshHeightNear([q.sidewalks.physical,q.roadGround],x,z,-20.7,1.5),v=meshHeightNear(q.ground,x,z,h??-20.7,.15),c=meshHeightNear(collider,x,z,h??-20.7,.15);
  assert.ok(Number.isFinite(h)&&Number.isFinite(v)&&Number.isFinite(c)&&Math.abs(v-c)<.001,JSON.stringify({x,z,h,v,c}));if(last!==null)max=Math.max(max,Math.abs(last-h));last=h;n++;
 }}
 assert.ok(n>=500&&max<.025,JSON.stringify({n,max}));
 // Exact previously torn mouth: both surfaces now share a grade rather
 // than a 14.7cm step across this 2.5cm transect. Ground immediately below
 // both is independently sampled at the actual lower public exterior.
 const qh=(x,z)=>meshHeightNear([q.sidewalks.physical],x,z,-20.7,1.5),a=qh(-515.14753377,-2954.98606748),b=qh(-515.12619377,-2954.97304498);
 assert.ok(Math.abs(a-b)<.005,JSON.stringify({a,b}));console.log({n,max,seam:[a,b]});
});

test('actual Fourth Street driver district exposes measured right sidewalk without changing physical pavement support',{skip:!fs.existsSync(worldPath)||!fs.existsSync(sceneryPath)},async()=>{
 const open=base=>AtlantaTileStore.open('unused',{fetchBytes:p=>fs.readFileSync(new URL('../public/'+base+'/'+p,import.meta.url))}),atlas=await open('atlanta-world-v2'),scenery=await open('atlanta-scenery-v1'),cx=-534,cz=-2956.47,world=await atlas.around(cx,cz,1050),s=await scenery.around(cx,cz,1050);
 const q=buildAtlantaDistrict({...world,parking:s.parking,buildings:visualBuildings(world.buildings),terrain,cx,cz,radius:720}),collider=q.colliderGround.map(m=>m.sampleIndex?m:prepareGroundIndex(m)),sidewalk=prepareGroundIndex({vertices:q.sidewalks.sidewalk,indices:Uint32Array.from({length:q.sidewalks.sidewalk.length/3},(_,i)=>i)}),land=prepareGroundIndex(q.land);
 let count=0,buried=0,maxBurial=0;
 // Exact observed right-side sidewalk strip. Original source correction
 // left 685 buried 10cm-grid samples across the larger driver view;
 // all these local public face samples must have actual pavement support.
 for(let x=-523;x<=-504.5;x+=.10)for(let z=-2944;z<=-2931;z+=.10){
  const y=meshHeightNear([sidewalk],x,z,-20.7,4);if(y==null)continue;count++;
  const g=meshHeightNear([land],x,z,y,3),v=meshHeightNear(q.ground,x,z,y,.15),c=meshHeightNear(collider,x,z,y,.15);
  if(g!=null){maxBurial=Math.max(maxBurial,g-y);if(g-y>.012)buried++;}
  assert.ok(Number.isFinite(v)&&Number.isFinite(c)&&Math.abs(v-c)<.001&&Math.abs(v-y)<.001,JSON.stringify({x,z,y,v,c}));
 }
 assert.ok(count>1000);assert.equal(buried,0);assert.ok(q.sidewalks.roadTerrainCuts.measuredEdgeTriangles>0);console.log({count,buried,maxBurial});
});
