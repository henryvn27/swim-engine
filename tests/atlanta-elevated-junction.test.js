import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildRoadSurfaces,mergeSurfaceTriangles} from '../src/atlanta-road-network.js';
import {buildBridgeGeometry,bridgeSurfaceHeight} from '../src/atlanta-bridge-geometry.js';
import {junctionSurfaceHeight} from '../src/atlanta-road-junctions.js';
import {elevationSampler} from '../src/atlanta-terrain.js';
import {RigidCar,initRigidPhysics,physicalContact} from '../src/rigid-vehicle.js';

const load=async p=>JSON.parse(await readFile(new URL('../public/atlanta-data/'+p+'.json',import.meta.url)));
const [all,terrain,controls,paths]=await Promise.all([load('roads'),load('terrain'),load('controls'),readFile(new URL('./fixtures/atlanta-elevated-junction-paths.json',import.meta.url),'utf8').then(JSON.parse)]);
const e=elevationSampler(terrain,300);
const cx=-946.49,cz=-695.02;
const roads=all.filter(r=>r.points.some(([x,z])=>Math.hypot(x-cx,z-cz)<500));
const n=buildRoadSurfaces(roads,e,{step:5,paths,controls}),pieces=n.nearby(cx,cz,130),bridge=buildBridgeGeometry(pieces,e);
const junction=n.junctions.find(j=>j.junctionId==='69349913');
test('same-layer mapped roads form a connected elevated junction without incorrect internal guardrails',()=>{
 assert.ok(junction,'actual mapped three-arm elevated junction needs shared surface');
 assert.equal(junction.layer,1);assert.equal(junction.structure.kind,'elevated-junction');
 assert.deepEqual(new Set(junction.mouths.map(m=>m.roadId)),new Set(['40868318','1051353373','1528183216']));
 assert.equal(junction.boundaryEdges.length,3);
 assert.deepEqual(new Set(junction.paint.map(p=>p.node)),new Set(['9627846759','9627846761','9627846763']));
 for(const m of junction.mouths){const p=pieces.find(p=>p.roadId===m.roadId&&Math.abs(p.station-m.station)<1e-5)||pieces.find(p=>p.roadId===m.roadId&&Math.abs(p.station+p.length-m.station)<1e-5);assert.ok(p);
  const row=Math.abs(p.station-m.station)<1e-5?[p.vertices.slice(0,3),p.vertices.slice(3,6)]:[p.vertices.slice(6,9),p.vertices.slice(15,18)];assert.deepEqual(row,m.ends);}
 assert.ok(bridge.groundMesh&&bridge.solidMesh);
 // A marked source sidewalk crossing runs through the exterior deck fan;
 // it must remain on the deck, rather than use the ground-level fallback.
 const h=bridgeSurfaceHeight(pieces,cx+1,cz+2,{bridge:'yes',layer:'1'});
 assert.ok(Number.isFinite(h)&&Math.abs(h-junctionSurfaceHeight(junction,cx+1,cz+2))<.005);
 assert.equal(bridgeSurfaceHeight(pieces,cx+1,cz+2,{tunnel:'yes',layer:'-1'}),null);
 for(const m of junction.mouths){const p=pieces.find(p=>p.roadId===m.roadId&&p.structure?.kind==='bridge');assert.equal(p.spec.laneCountSource,'aerial-reference-estimate');assert.equal(p.spec.lanes,4);assert.ok(p.width>18&&p.width<21);assert.equal(p.structure.widthSource,'public aerial envelope estimate');}

});

const surfaceY=(x,z)=>Math.max(...pieces.map(p=>junctionSurfaceHeight(p,x,z)??-Infinity));
const drives=[
 {name:'through elevated Centennial Olympic Park Drive junction',path:[[-930,-716],[-936,-708.5],[-942,-700],[-946.5,-695],[-950.3,-690.4],[-956,-682],[-966,-667],[-976,-649]],arrived:p=>p.z>-655},
 {name:'turns from Centennial Olympic Park Drive onto Andrew Young Boulevard',path:[[-930,-716],[-936,-708.5],[-941,-702],[-944,-700],[-949,-704],[-956,-710],[-968,-720],[-985,-733]],arrived:p=>p.x<-978}
];
for(const {name,path,arrived} of drives)test('Rapier '+name+', not just above it',async()=>{
 await initRigidPhysics();
 const [x,z]=path[0],y=surfaceY(x,z);assert.ok(Number.isFinite(y));
 const yaw=Math.atan2(-(path[1][0]-x),-(path[1][1]-z));
 const c=new RigidCar({x,z,y,yaw,speed:4,carId:'tesla',groundMeshes:[mergeSurfaceTriangles(pieces),bridge.groundMesh],obstacleMeshes:[bridge.solidMesh]});
 let next=1,four=0,hits=0,solidContacts=0,steps=0,minY=Infinity;
 try{
  for(;steps<1100;steps++){
   const p=c.pose();if(Math.hypot(path[next][0]-p.x,path[next][1]-p.z)<3&&next<path.length-1)next++;
   if(next===path.length-1&&arrived(p))break;
   const [tx,tz]=path[next],yaw=Math.atan2(-(tx-p.x),-(tz-p.z)),err=Math.atan2(Math.sin(yaw-p.yaw),Math.cos(yaw-p.yaw));
   c.step({steer:Math.max(-1,Math.min(1,-err*1.7)),throttle:p.speed<5?.18:0,brake:p.speed>6?.12:0});
   if(c.pose().wheels.every(w=>w.contact))four++;if(c.contacts().length)hits++;for(const pc of c.playerColliders)c.world.contactPairsWith(pc,o=>{if(!c.groundHandles.has(o.handle)&&!c.playerColliders.some(v=>v.handle===o.handle))c.world.contactPair(pc,o,m=>{if(physicalContact(m,c.mass).actual)solidContacts++})});minY=Math.min(minY,c.pose().y);
  }
  const end=c.pose();const data={steps,four,hits,solidContacts,next,minY,end:[end.x,end.y,end.z]};
  console.log(data);assert.ok(arrived(end),JSON.stringify(data));assert.equal(hits,0,JSON.stringify(data));assert.equal(solidContacts,0,JSON.stringify(data));assert.ok(four>=steps*.98,JSON.stringify(data));
 }finally{c.dispose();}
});
