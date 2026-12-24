import test from'node:test';import assert from'node:assert/strict';import{readFile}from'node:fs/promises';import{buildAtlantaDistrict}from'../src/atlanta-district.js';import{meshHeightNear}from'../src/atlanta-physical-region.js';import{RigidCar,initRigidPhysics}from'../src/rigid-vehicle.js';
const load=p=>readFile(new URL(p,import.meta.url),'utf8').then(JSON.parse);
const [d,terrain,siteGrid]=await Promise.all([load('./fixtures/atlanta-hill-public-site.json'),load('../public/atlanta-data/terrain.json'),load('../public/atlanta-data/hill-lidar-ground-v1.json')]);terrain.hillGrid=siteGrid;
const q=buildAtlantaDistrict({...d,terrain,cx:-620,cz:-2470,radius:200,buildings:[]});
test('actual source-mapped North Ave pedestrian bridge is a shared elevated deck, not a strip across asphalt',()=>{
 const b=q.bridges.pedestrianBridge;assert.ok(b);assert.deepEqual(b.sourceWays,['30455708','241039476','241193241']);assert.ok(b.clearance>=5.17);assert.ok(b.slab.length&&b.rails.length);
 for(let z=-2467;z<=-2456;z+=.5){const x=-610.45,r=meshHeightNear([q.roadGround],x,z,-8.5,3),h=meshHeightNear([q.bridges.groundMesh],x,z,b.deck,.1);assert.notEqual(r,null);assert.notEqual(h,null);assert.ok(h-r-.34>=5.17);const v=q.sidewalks.bridgeWalkway;for(let i=0;i<v.length;i+=9){const xs=[v[i],v[i+3],v[i+6]],zs=[v[i+2],v[i+5],v[i+8]];assert.ok(x<Math.min(...xs)||x>Math.max(...xs)||z<Math.min(...zs)||z>Math.max(...zs),'old ground-level bridge ribbon absent');}}
 console.log('actual standalone mapped bridge deck',b.deck.toFixed(2),'m, estimated minimum underside clearance',b.clearance.toFixed(2),'m');
});
test('actual Rapier cars pass beneath the standalone pedestrian bridge in both directions',async()=>{
 await initRigidPhysics();for(const [x,z,yaw,goal,sign] of [[-638,-2455.7,-1.553,-591,1],[-592,-2467,1.589,-632,-1]]){
  const y=meshHeightNear([q.roadGround],x,z,-8,4);assert.notEqual(y,null);const c=new RigidCar({x,z,y,yaw,speed:7,carId:'tesla',groundMeshes:q.colliderGround,obstacleMeshes:q.colliderObstacles});let contacts=0,impacts=0,steps=0;
  try{for(;steps<540;steps++){const p=c.pose();if((p.x-goal)*sign>0)break;const steer=Math.max(-.12,Math.min(.12,(p.z-z)*.015*sign));c.step({throttle:p.speed<8?.16:0,brake:p.speed>9?.08:0,steer});if(c.pose().wheels.every(w=>w.contact))contacts++;if(c.contacts().length)impacts++;}
   const p=c.pose();assert.ok((p.x-goal)*sign>0,JSON.stringify(p));assert.equal(impacts,0);assert.ok(contacts/steps>.97,JSON.stringify({contacts,steps}));console.log(sign===1?'eastbound':'westbound',Math.abs(p.x-x).toFixed(1)+'m',contacts+'/'+steps+' all-wheel contact',impacts+' impacts');
  }finally{c.dispose();}
 }
});
