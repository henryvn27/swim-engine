import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PLAYER_CARS} from '../src/player-cars.js';
import {garagePaints,CAR_COSTS} from '../src/profile.js';
import {initialTraffic,seeded} from '../src/traffic.js';
test('Defender 110 is a garage car with black factory paint and P400-inspired AWD geometry',()=>{
 const car=PLAYER_CARS.defender;
 assert.ok(car,'Defender missing from garage');
 assert.equal(car.fleetType,'defender');
 assert.equal(car.drive,'all');
 assert.equal(car.wheelbase,3.022);
 assert.equal(car.length,5.018);
 assert.equal(garagePaints('defender')[0].name,'Santorini Black');
 assert.ok(Number.isFinite(CAR_COSTS.defender));
 assert.ok(car.mass>PLAYER_CARS.crv.mass);
});
test('A stock traffic fleet includes the same black Defender dimensions',()=>{
 const npc=initialTraffic(seeded(43),{roadCars:true}).find(c=>c.type==='defender');
 assert.ok(npc,'Defender missing from traffic');
 assert.equal(npc.color,PLAYER_CARS.defender.paint);
 assert.equal(npc.width,PLAYER_CARS.defender.width);
 assert.equal(npc.length,PLAYER_CARS.defender.length);
});

test('Defender asset has four isolated wheel pivots, fixed spare and dedicated lamps',async()=>{
 const {NodeIO}=await import('@gltf-transform/core');
 const {EXTMeshoptCompression}=await import('@gltf-transform/extensions');
 const {MeshoptDecoder}=await import('meshoptimizer');
 await MeshoptDecoder.ready;
 const io=new NodeIO().registerExtensions([EXTMeshoptCompression]).registerDependencies({'meshopt.decoder':MeshoptDecoder});
 const gltf=(await io.read(new URL('../src/assets/swim-defender-110.glb',import.meta.url).pathname)).getRoot();
 const wheels=gltf.listNodes().filter(n=>n.getName().startsWith('Wheel_'));
 assert.deepEqual(wheels.map(n=>n.getName()).sort(),['Wheel_FL','Wheel_FR','Wheel_RL','Wheel_RR']);
 assert.equal(gltf.listScenes()[0].listChildren().length,5,'the spare has no rotating group');
 for(const wheel of wheels){
  const [x,y,z]=wheel.getTranslation();
  assert.ok(PLAYER_CARS.defender.wheelPositions.some(([px,pz])=>Math.abs(x-px)<.002&&Math.abs(z-pz)<.002));
  assert.ok(Math.abs(y-.399)<.002);
  for(const node of wheel.listChildren())for(const part of node.getMesh().listPrimitives()){
   const vertices=part.getAttribute('POSITION').getArray();
   for(let i=0;i<vertices.length;i+=3){
    assert.ok(Math.abs(vertices[i])<.17,'stationary bodywork must not spin');
    assert.ok(Math.hypot(vertices[i+1],vertices[i+2])<.404,'rotating tread stays inside the tire envelope');
   }
  }
 }
 const names=gltf.listMaterials().map(m=>m.getName());
 for(const m of ['Paint_carla-defender','HeadlightLens','TailLight','AmberIndicator'])assert.ok(names.includes(m));
});
