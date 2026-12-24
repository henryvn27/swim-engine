import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {buildAtlantaDistrict} from '../src/atlanta-district.js';
import {buildRoadSurfaces} from '../src/atlanta-road-network.js';
import {HILL_PROMENADE_WAYS} from '../src/atlanta-hill-promenade.js';
import {isRoadsidePiece} from '../src/atlanta-pavement.js';
import {meshHeightNear} from '../src/atlanta-physical-region.js';
import {createSiteGround} from '../src/atlanta-site-ground.js';
import {RigidCar,initRigidPhysics} from '../src/rigid-vehicle.js';
const load=p=>readFile(new URL(p,import.meta.url),'utf8').then(JSON.parse);
const [d,terrain,grid]=await Promise.all([load('./fixtures/atlanta-hill-public-site.json'),load('../public/atlanta-data/terrain.json'),load('../public/atlanta-data/hill-lidar-ground-v1.json')]);terrain.hillGrid=grid;
const q=buildAtlantaDistrict({...d,terrain,cx:d.x,cz:d.z,radius:200}),original=buildRoadSurfaces(d.roads,q.terrainAt,{paths:d.paths,controls:d.controls}).nearby(d.x,d.z,200);
const key=p=>p.roadId+':'+p.station;
test('promenade uses measured class-2 pavement rather than the coarse DEM ridge; other roads byte-identical',()=>{
 const changed=q.pieces.filter(p=>p.hillPromenade);assert.equal(changed.length,31);assert.ok(changed.every(p=>HILL_PROMENADE_WAYS.has(p.way)&&isRoadsidePiece(p)));assert.ok(q.hillPromenade.maxCorrection>1.5);
 const beforeById=new Map(original.map(p=>[key(p),p])),ref=createSiteGround({grid,baseGroundAt:q.terrainAt});
 for(const p of q.pieces.filter(p=>!p.hillPromenade&&!p.hillMeasuredService)){const before=beforeById.get(key(p));assert.ok(before);assert.deepEqual(p.vertices,before.vertices,'unrelated road geometry '+p.way);}
 let max=0,total=0,count=0;
 for(const p of changed.filter(p=>p.way!=='562662574'))for(const [i,j] of [[0,3],[6,15]]){const x=(p.vertices[i]+p.vertices[j])/2,z=(p.vertices[i+2]+p.vertices[j+2])/2,h=(p.vertices[i+1]+p.vertices[j+1])/2,err=Math.abs(h-ref(x,z));max=Math.max(max,err);total+=err;count++}
 assert.ok(max<.075,max);assert.ok(total/count<.02);
 const h=meshHeightNear([q.roadGround],-686.7,-2538.07,-4.31,3);assert.ok(Math.abs(h+4.31)<.025,h);
 const a=original.find(p=>p.way==='562662574'&&p.station===0),b=changed.find(p=>p.way==='562662574'&&p.station===0);assert.deepEqual(a.vertices.slice(0,6),b.vertices.slice(0,6),'unchanged North Avenue access terminal');
 console.log('Measured road-center max error',max.toFixed(3),'m; old −2.72m, new',h.toFixed(3),'m; no other roads changed');
});
test('actual lower stair toe, full promenade, and lawn-side apron are continuously paved; terrain cannot cover the seam',()=>{
 let last=null,maxChange=0,checked=0;
 for(let z=-2540.85;z<=-2535.01;z+=.05){
  const x=-686.7,h=meshHeightNear([q.roadGround,q.sidewalks.physical],x,z,-4.3,1.2);assert.notEqual(h,null,JSON.stringify({x,z}));
  if(last!==null)maxChange=Math.max(maxChange,Math.abs(h-last));
  const land=meshHeightNear([q.land],x,z,h,2);assert.ok(land===null||land<=h+.003,JSON.stringify({x,z,h,land}));last=h;checked++;
 }
 assert.ok(maxChange<.065,maxChange);assert.ok(q.sidewalks.promenadeRoad.length>0&&q.sidewalks.promenadeVerge.length>0);
 console.log(checked,'5cm samples across lower stair-toe / promenade / apron; max change',maxChange.toFixed(3),'m, no terrain above actual pavement');
});
test('Rapier drives actual campus promenade without terrain collider rescue or sudden vertical discontinuity',async()=>{
 await initRigidPhysics();const x=-691,z=-2537.8,y=meshHeightNear([q.roadGround],x,z,-4.4,1);assert.notEqual(y,null);
 const c=new RigidCar({x,z,y,yaw:-Math.PI/2,speed:3,carId:'tesla',groundMeshes:[q.roadGround,q.sidewalks.physical]});
 try{let contact=0,steps=0,hits=0;const a=c.pose();
  for(;steps<450&&c.pose().x<-664;steps++){c.step({throttle:c.pose().speed<4.2?.15:0,brake:c.pose().speed>4.6?.12:0});if(c.pose().wheels.every(w=>w.contact))contact++;if(c.contacts().length)hits++}
  const b=c.pose();assert.ok(b.x-a.x>26,JSON.stringify({a,b}));assert.equal(hits,0);assert.ok(contact>=steps*.97,JSON.stringify({steps,contact,b}));
  console.log('Actual promenade', (b.x-a.x).toFixed(1)+'m',contact+'/'+steps+' four wheel contact',hits+' impacts');
 }finally{c.dispose()}
});
