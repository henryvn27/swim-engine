import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MARTA_BUS,seedMartaBus,extendMartaBus} from '../src/marta-traffic.js';
import {initialTraffic,seeded,extendTraffic} from '../src/traffic.js';
import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
const on=(seed=43)=>new RigidSimulation(seed,'porsche',null,{martaBuses:true});
const bus=cars=>cars.find(c=>c.type===MARTA_BUS.type);
const pos=cars=>cars.map(c=>[c.id,c.lane,c.z]);
test('a seeded casual bus replaces one right-lane spawn without changing count, positions, or random stream',()=>{
 let found=0;
 for(let seed=1;seed<=50;seed++){
  const base=initialTraffic(seeded(seed),{roadCars:true,hideRetiredTraffic:true});
  const random=seeded(seed),withBus=initialTraffic(random,{roadCars:true,hideRetiredTraffic:true});
  const added=seedMartaBus(withBus,seed);
  assert.deepEqual(pos(base),pos(withBus));
  if(added){
   found++;
   assert.equal(bus(withBus),added);
   assert.equal(added.lane,4);
   assert(added.speed<=18.3&&added.length===12.5);
   for(const n of withBus.filter(c=>c.lane===added.lane&&c!==added))assert(Math.abs(n.z-added.z)>=24);
  }
  const fresh=seeded(seed);initialTraffic(fresh,{roadCars:true,hideRetiredTraffic:true});
  assert.equal(random(),fresh());
 }
 assert(found>=10&&found<=40);
});
test('spawn expansion reserves a spaced newly generated right-lane slot and never stacks buses',()=>{
 const cars=initialTraffic(seeded(43)),positions=pos(cars),rnd=seeded(600);
 let seq=Math.max(...cars.map(c=>c.id)),previousId=seq;
 seq=extendTraffic(cars,1220,rnd,seq);
 assert.deepEqual(pos(cars).slice(0,positions.length),positions);
 const added=extendMartaBus(cars,1220,previousId,200);
 assert(added&&added.id>previousId&&added.z>1610);
 assert.equal(extendMartaBus(cars,1220,previousId,200),null);
 assert.equal(extendMartaBus(cars.filter(c=>c!==added),1250,previousId,added.z),null);
 assert(cars.length===seq);
});
test('only casual Connector Endless and Group spawn MARTA; the full body collides, not only a hatchback-sized core',async()=>{
 await initRigidPhysics();
 const casual=on(),locked=new RigidSimulation(43,'porsche'),group=on();
 try{
  const b=bus(casual.traffic);
  assert(b&&b.width===2.60&&b.length===12.5&&b.height===3.32);
  const shape=casual.car.npcs.get(b.id);
  assert(Math.abs(shape.body.mass()-MARTA_BUS.mass)<.01);
  assert(Math.abs(shape.body.translation().y-(MARTA_BUS.height*.5+.01))<.001);
  const pts=shape.collider.shape.vertices;
  assert.equal(pts.length,48);
  const z=Array.from(pts).filter((_,i)=>i%3===2);
  assert.equal(Math.max(...z)-Math.min(...z),12.5);
  const wheel0=b.wheelDistance||0;
  for(let i=0;i<120;i++)casual.step({throttle:.7});
  assert(bus(casual.traffic).wheelDistance>wheel0+10);
  for(const mode of ['endless','group','pursuit','patrol']){
   locked.setMode(mode);assert(!bus(locked.traffic));
   group.setMode(mode);assert.equal(!!bus(group.traffic),mode==='endless'||mode==='group');
  }
  group.setMode('endless');group.setRoute('rural');assert(!bus(group.traffic));
  group.setRoute('connector');group.martaBuses=false;group.reset(43);assert(!bus(group.traffic));
 }finally{casual.car.dispose();locked.car.dispose();group.car.dispose();}
});
