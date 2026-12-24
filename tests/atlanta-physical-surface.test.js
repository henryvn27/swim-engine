import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {buildRoadSurfaces,mergeSurfaceTriangles} from '../src/atlanta-road-network.js';import {elevationSampler} from '../src/atlanta-terrain.js';import {RigidCar,initRigidPhysics} from '../src/rigid-vehicle.js';
test('real mapped Atlanta road supports actual shared four-wheel Rapier physics',async()=>{
 const load=async name=>JSON.parse(await readFile(new URL('../public/atlanta-data/'+name+'.json',import.meta.url)));
 const [roads,terrain]=await Promise.all([load('roads'),load('terrain')]);
 const terrainAt=elevationSampler(terrain,300);
 let route=null;
 for(const r of roads){if(r.tags.highway!=='motorway'||r.tags.bridge||r.tags.tunnel)continue;
  for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),h0=terrainAt(...a),h1=terrainAt(...b);
   if(l>80&&l<200&&h0!==null&&h1!==null&&Math.abs(h1-h0)/l<.035){route={r,a,b,dx,dz,l,h0,h1};break}}
  if(route)break;
 }
 assert.ok(route,'real motorway segment');
 const {r,a,b,dx,dz,l,h0,h1}=route;
 const x=a[0]+dx*10/l,z=a[1]+dz*10/l,y=h0+(h1-h0)*10/l+.06;
 const network=buildRoadSurfaces([{...r,nodes:['a','b'],points:[a,b]}],terrainAt);
 const mesh=mergeSurfaceTriangles(network.pieces);
 await initRigidPhysics();
 const car=new RigidCar({x,z,y,yaw:Math.atan2(-dx,-dz),groundMeshes:[mesh]});
 try{
  let start=car.pose();assert.ok(start.wheels.every(w=>w.contact),JSON.stringify(start));
  for(let i=0;i<300;i++)car.step({throttle:.4});
  let end=car.pose(),progress=((end.x-x)*dx+(end.z-z)*dz)/l;
  assert.ok(progress>35,JSON.stringify({progress,end}));assert.ok(end.wheels.every(w=>w.contact));assert.equal(car.contacts().length,0);assert.ok(Math.abs(end.y-y)<3);
  console.log('actual mapped way',r.osmWay,'travel',progress.toFixed(2),'m; speed',end.speed.toFixed(2),'m/s; wheels',end.wheels.map(w=>w.contact));
 }finally{car.dispose()}
});
