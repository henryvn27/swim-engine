import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildRoadSurfaces,mergeSurfaceTriangles} from '../src/atlanta-road-network.js';
import {junctionSurfaceHeight} from '../src/atlanta-road-junctions.js';
import {roadMarkings} from '../src/atlanta-road-markings.js';
import {elevationSampler} from '../src/atlanta-terrain.js';
import {siteAdjustedElevation} from '../src/atlanta-site-grades.js';
import {RigidCar,initRigidPhysics} from '../src/rigid-vehicle.js';

const load=async p=>JSON.parse(await readFile(new URL('../public/atlanta-data/'+p+'.json',import.meta.url)));
const [roads,controls,terrain]=await Promise.all([load('roads'),load('controls'),load('terrain')]);
const local=roads.filter(r=>r.points.some(([x,z])=>Math.hypot(x+140,z+2465)<400));
const elev=siteAdjustedElevation(elevationSampler(terrain,300));
const n=buildRoadSurfaces(local,elev,{controls}),spring=n.junctions.find(j=>j.junctionId==='69259129');
const road=(id,nodes,points,tags={})=>({id,osmWay:id,nodes,points,tags:{highway:'primary',lanes:'2',...tags}});
test('real North Ave / Spring shared OSM node has four exact joined pavement mouths and mapped crosswalks',()=>{
 assert.ok(spring);assert.equal(spring.mouths.length,4);
 assert.equal(spring.boundaryEdges.length,4);
 assert.deepEqual(new Set(spring.mouths.map(m=>m.roadId)),new Set(['119882106','9248452','630697021','175629467']));
 assert.deepEqual(new Set(roadMarkings(spring).map(m=>m.node)),new Set(['8584487673','11920365788','5999063436','11920365783']));
 assert.ok(roadMarkings(spring).every(m=>m.kind==='mapped-crosswalk'&&m.vertices.length>100));
 for(const m of spring.mouths){
  const p=n.pieces.find(p=>p.roadId===m.roadId&&Math.abs(p.station-m.station)<1e-5)||n.pieces.find(p=>p.roadId===m.roadId&&Math.abs(p.station+p.length-m.station)<1e-5);
  assert.ok(p,m.roadId);
  const edges=Math.abs(p.station-m.station)<1e-5?[p.vertices.slice(0,3),p.vertices.slice(3,6)]:[p.vertices.slice(6,9),p.vertices.slice(15,18)];
  assert.deepEqual(edges,m.ends);
 }
 assert.ok(n.junctions.length>20);
 assert.ok(n.junctions.every(j=>j.vertices.every(Number.isFinite)));
 console.log(n.junctions.length,'actual local street junctions;',spring.paint.length,'mapped crosswalks');
});
test('do not fill grade-separated or geometrically crossing but disconnected roads',()=>{
 const a=road('a',['a','n','b'],[[-30,0],[0,0],[30,0]]),b=road('b',['c','n','d'],[[0,-30],[0,0],[0,30]],{bridge:'yes',layer:'1'});
 assert.equal(buildRoadSurfaces([a,b],()=>0).junctions.length,0);
 const disconnected=road('c',['c','x','d'],[[0,-30],[0,0],[0,30]]);
 assert.equal(buildRoadSurfaces([a,disconnected],()=>0).junctions.length,0);
 const ground=road('b',['c','n','d'],[[0,-30],[0,0],[0,30]]);
 const j=buildRoadSurfaces([a,ground],()=>0).junctions[0];assert.ok(j);assert.equal(j.paint.length,0);assert.equal(j.mouths.length,4);
});
const surfaceY=(x,z)=>{
 let max=-Infinity;for(const p of n.pieces)for(let i=0;i<p.vertices.length;i+=9){const [ax,ay,az,bx,by,bz,cx,cy,cz]=p.vertices.slice(i,i+9),den=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
 if(Math.abs(den)<1e-8)continue;
 const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/den,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/den,w=1-u-v;
 if(Math.min(u,v,w)>=-1e-6)max=Math.max(max,u*ay+v*by+w*cy);}
 return max;
};
test('Rapier traverses actual mapped North Ave / Spring pavement in three legal directions without terrain rescue',async()=>{
 await initRigidPhysics();
 const mesh=mergeSurfaceTriangles(n.nearby(-140.81,-2464.72,120));
 for(const q of [
  {name:'North Avenue eastbound',x:-180,z:-2461,yaw:-Math.PI/2,dx:1,dz:0},
  {name:'North Avenue westbound',x:-100,z:-2469,yaw:Math.PI/2,dx:-1,dz:0},
  {name:'Spring Street southbound',x:-144,z:-2504,yaw:Math.PI,dx:0,dz:1}
 ]){
  const y=surfaceY(q.x,q.z);assert.ok(Number.isFinite(y));
  const car=new RigidCar({...q,y,speed:7,carId:'tesla',groundMeshes:[mesh]});
  try{let four=0,hits=0,minY=Infinity;
   const start=car.pose();for(let i=0;i<400;i++){car.step({throttle:.22});const p=car.pose();if(p.wheels.every(w=>w.contact))four++;if(car.contacts().length)hits++;minY=Math.min(minY,p.y)}
   const end=car.pose(),distance=(end.x-start.x)*q.dx+(end.z-start.z)*q.dz;
   assert.ok(distance>60,JSON.stringify({q,distance,end}));assert.equal(hits,0);assert.ok(four>=395,JSON.stringify({q,four,end}));assert.ok(minY>-5);
   console.log(q.name,distance.toFixed(1)+'m',four+'/400 four-wheel contact',hits+' impacts');
  }finally{car.dispose();}
 }
});
test('Rapier completes a right turn across the paved intersection, not just straight travel',async()=>{
 await initRigidPhysics();const mesh=mergeSurfaceTriangles(n.nearby(-140.81,-2464.72,120));
 const x=-174,z=-2461,car=new RigidCar({x,z,y:surfaceY(x,z),yaw:-Math.PI/2,speed:5,carId:'tesla',groundMeshes:[mesh]});
 // QA-only path: this is not supplied to a perception or driving module.
 const route=[[-169,-2461],[-161,-2461],[-156,-2461],[-151,-2459],[-147,-2455],[-145,-2450],[-145,-2440],[-145,-2426],[-145,-2410]];
 let next=0,four=0,steps=0,hits=0;
 try{
  for(;steps<900;steps++){
   const p=car.pose(),distance=Math.hypot(route[next][0]-p.x,route[next][1]-p.z);
   if(distance<4&&next<route.length-1)next++;
   if(next===route.length-1&&p.z>-2420)break;
   const [tx,tz]=route[next],yaw=Math.atan2(-(tx-p.x),-(tz-p.z)),err=Math.atan2(Math.sin(yaw-p.yaw),Math.cos(yaw-p.yaw));
   car.step({steer:Math.max(-1,Math.min(1,-err*1.5)),throttle:p.speed<6?.2:0,brake:p.speed>7?.15:0});
   if(car.pose().wheels.every(w=>w.contact))four++;
   if(car.contacts().length)hits++;
  }
  const end=car.pose();assert.equal(hits,0);assert.ok(four>=steps*.98,JSON.stringify({steps,four,end}));
  assert.ok(end.z>-2422&&Math.abs(end.x+145)<3&&Math.abs(Math.cos(end.yaw)+1)<.15,JSON.stringify({next,steps,end}));
  console.log('North Avenue eastbound to Spring southbound right turn',four+'/'+steps+' four-wheel contact',hits+' impacts');
 }finally{car.dispose();}
});

test('close opposing Midtown driveways do not lay a second physical surface over the active road',()=>{
 const local=roads.filter(r=>r.points.some(([x,z])=>Math.hypot(x-233,z+2816)<180));
 const network=buildRoadSurfaces(local,elev,{controls}),junction=network.junctions.find(p=>p.junctionId==='9561221585');
 const host=[...network.pieces.filter(p=>p.way==='959690884'&&Math.abs(p.centre[1]+2816.63)<15),junction].filter(Boolean);
 const entry=network.pieces.find(p=>p.way==='1038078362'&&p.joinedApron);
 assert.ok(entry&&junction);
 const surface=(x,z)=>Math.max(...host.map(p=>junctionSurfaceHeight(p,x,z)??-Infinity));
 for(const point of [entry.vertices.slice(0,3),entry.vertices.slice(3,6)])assert.ok(Math.abs(surface(point[0],point[2])-point[1])<.003);
 const next=network.pieces.find(p=>p.roadId===entry.roadId&&Math.abs(p.station-entry.station-entry.length)<.001);
 assert.deepEqual(next.vertices.slice(0,3),entry.vertices.slice(6,9));assert.deepEqual(next.vertices.slice(3,6),entry.vertices.slice(15,18));
 for(let x=233.2;x<236;x+=.13)for(let z=-2817.91;z<-2815.16;z+=.17)if(Number.isFinite(surface(x,z)))assert.equal(junctionSurfaceHeight(entry,x,z),null,JSON.stringify({x,z}));
});
