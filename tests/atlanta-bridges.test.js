import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildRoadSurfaces,mergeSurfaceTriangles,FIFTH_STREET_DIMENSIONS} from '../src/atlanta-road-network.js';
import {buildBridgeGeometry,bridgeSurfaceHeight} from '../src/atlanta-bridge-geometry.js';
import {elevationSampler} from '../src/atlanta-terrain.js';
import {terrainPatch} from '../src/atlanta-world-runtime.js';
import {RigidCar,initRigidPhysics} from '../src/rigid-vehicle.js';

const load=async name=>JSON.parse(await readFile(new URL('../public/atlanta-data/'+name+'.json',import.meta.url)));
const [all,terrain]=await Promise.all([load('roads'),load('terrain')]);
const e=elevationSampler(terrain,300);
// Actual mapped sidewalks on opposite sides of North Avenue, OSM IDs
// 924968756/924968760 from the same Dec 23 full-area extract.
const bridgePaths=[{id:'924968756',points:[[-307.78,-2453.13],[-230.49,-2452.41]],tags:{highway:'footway',bridge:'yes',layer:'1'}},{id:'924968760',points:[[-306.81,-2478.66],[-231.91,-2477.16]],tags:{highway:'footway',bridge:'yes',layer:'1'}}];
function district(cx,cz,radius=250,look=400){
 const roads=all.filter(r=>r.points.some(p=>Math.hypot(p[0]-cx,p[1]-cz)<look)||r.points.length>1&&r.points.some(p=>Math.abs(p[0]-cx)<1500&&Math.abs(p[1]-cz)<80));
 const n=buildRoadSurfaces(roads,e,{step:5,paths:bridgePaths}),pieces=n.nearby(cx,cz,radius),bridge=buildBridgeGeometry(pieces,e);
 return {n,pieces,bridge,ground:mergeSurfaceTriangles(pieces),land:terrainPatch(e,cx,cz,radius,10)};
}
function sample(pieces,way,x,z){
 let best=null;
 for(const p of pieces)if(p.way===way){
  const v=p.vertices,a=[(v[0]+v[3])/2,(v[1]+v[4])/2,(v[2]+v[5])/2],b=[(v[6]+v[15])/2,(v[7]+v[16])/2,(v[8]+v[17])/2];
  const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz),t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/(len*len)));
  const xx=a[0]+dx*t,zz=a[2]+dz*t,d=Math.hypot(x-xx,z-zz);
  if(!best||d<best.d)best={x:xx,z:zz,y:a[1]+(b[1]-a[1])*t,d,yaw:Math.atan2(-dx,-dz)};
 }
 return best;
}
function drive(d,q){
 const s=sample(d.pieces,q.way,q.x,q.z);assert.ok(s,q.name+' mapped start');
 const c=new RigidCar({...s,yaw:s.yaw+(q.reverse?Math.PI:0),speed:q.speed??9,carId:'tesla',groundMeshes:[d.ground,d.land,...(d.bridge.groundMesh?[d.bridge.groundMesh]:[])],obstacleMeshes:d.bridge.solidMesh?[d.bridge.solidMesh]:[]});
 try{
  const start=c.pose();let hits=0,contact=0;
  for(let i=0;i<q.steps;i++){c.step({throttle:q.throttle??.28});if(c.contacts().length)hits++;if(c.pose().wheels.every(w=>w.contact))contact++}
  const end=c.pose(),distance=Math.hypot(end.x-start.x,end.z-start.z);
  assert.ok(q.cross(start,end),JSON.stringify({name:q.name,start:[start.x,start.z],end:[end.x,end.z]}));
  assert.equal(hits,0,q.name+' collision');
  assert.ok(contact>=q.steps*.95,JSON.stringify({name:q.name,contact,steps:q.steps}));
  assert.ok(distance>45,q.name+' travel');
  console.log(q.name,distance.toFixed(1)+'m',contact+'/'+q.steps+' full wheel contact',hits+' impacts');
 }finally{c.dispose()}
}
const crossX=(a,b)=>(s,e)=>a>b?s.x>a&&e.x<b:s.x<a&&e.x>b;
const crossZ=(a,b)=>(s,e)=>a>b?s.z>a&&e.z<b:s.z<a&&e.z>b;

test('Fifth Street plaza uses actual crossing tags and published bridge dimensions',()=>{
 const d=district(-340,-3085,220,260);
 const cs=d.n.profiles.crossings.filter(c=>c.upper==='26800206'&&['560940890','560940891'].includes(c.lower));
 assert.equal(cs.length,2);
 for(const c of cs){
  assert.notEqual(c.upperNode,c.lowerNode);
  assert.ok(c.estimatedClearance>=5.17,JSON.stringify(c));
  assert.equal(c.thickness,FIFTH_STREET_DIMENSIONS.depth);
 }
 assert.ok(d.pieces.some(v=>v.way==='560940890'&&v.tunnel));
 assert.ok(d.pieces.some(v=>v.way==='560940891'&&v.tunnel));
 const spans=d.n.profiles.spans.get('26800206');assert.ok(spans.some(v=>v.kind==='fifth-plaza'&&v.width===FIFTH_STREET_DIMENSIONS.width));
 assert.ok(d.bridge.supports.some(v=>v.roadId==='26800206'));
 assert.ok(d.bridge.groundMesh.indices.length>20);
 assert.ok(d.bridge.solidMesh.indices.length>20);
});
test('actual Rapier cross Fifth Street both ways and both Connector carriageways below',async()=>{
 await initRigidPhysics();const d=district(-340,-3085,220,260);
 for(const q of [
  {name:'Fifth west',way:'233974204',x:-274,z:-3086,steps:450,cross:crossX(-302,-379)},
  {name:'Fifth east',way:'26800206',x:-400,z:-3086,reverse:true,steps:450,cross:crossX(-379,-302)},
  {name:'Connector south',way:'337901434',x:-365,z:-3138,steps:470,cross:crossZ(-3124,-3054)},
  {name:'Connector north',way:'337901396',x:-315,z:-3038,steps:470,cross:crossZ(-3054,-3124)}
 ])drive(d,q)
});
test('actual Rapier crossing above and below North Avenue bridge',async()=>{
 await initRigidPhysics();const d=district(-270,-2467);
 assert.ok(d.n.profiles.crossings.filter(c=>c.upper==='38976991').length>=4);
 const s=d.n.profiles.spans.get('38976991')[0];assert.ok(s.width>28,s.width);assert.equal(s.widthSource,'mapped adjacent bridge path envelope');
 for(const v of bridgePaths){
  for(const f of [0,.25,.5,.75,1]){const x=v.points[0][0]+(v.points[1][0]-v.points[0][0])*f,z=v.points[0][1]+(v.points[1][1]-v.points[0][1])*f,h=bridgeSurfaceHeight(d.pieces,x,z,v.tags);assert.ok(h!=null,JSON.stringify({x,z,h,ground:e(x,z)}));if(f===.5)assert.ok(h>e(x,z)+3);}
 }
 assert.ok(d.n.profiles.crossings.filter(c=>c.upper==='38976991').every(c=>c.estimatedClearance>=5.17));
 for(const q of [
  {name:'North Avenue east',way:'38976989',x:-311,z:-2467,steps:410,cross:crossX(-307,-231)},
  {name:'North Avenue west',way:'311764292',x:-220,z:-2467,reverse:true,steps:410,cross:crossX(-231,-307)},
  {name:'below North Avenue south',way:'337901411',x:-286,z:-2510,steps:430,cross:crossZ(-2470,-2463)},
  {name:'below North Avenue north',way:'337901447',x:-246,z:-2410,steps:430,cross:crossZ(-2463,-2470)}
 ])drive(d,q)
});
test('actual Rapier I-20 ramp and both lower freeway directions; rail is solid',async()=>{
 await initRigidPhysics();const d=district(1877,576);
 const cs=d.n.profiles.crossings.filter(c=>c.upper==='38943948'&&['877766395','9186247'].includes(c.lower));
 assert.equal(cs.length,2);assert.ok(cs.every(c=>c.estimatedClearance>=5.17));
 for(const q of [
  {name:'I-20 upper ramp',way:'38943948',x:1877.5,z:546,steps:375,speed:6,throttle:.18,cross:crossZ(562,591)},
  {name:'I-20 lower east',way:'9186247',x:1830,z:592,steps:420,cross:crossX(1870,1885)},
  {name:'I-20 lower west',way:'877766395',x:1930,z:562,steps:420,cross:crossX(1885,1870)}
 ])drive(d,q);
 // Intentionally steer a simulated car into the outer rail: it must be a
 // physical obstacle, not an invisible visual prop or wheel-road surface.
 const piece=d.pieces.filter(v=>v.way==='38943948').reduce((a,v)=>Math.abs(v.centre[1]-560)<Math.abs(a.centre[1]-560)?v:a);
 const c=new RigidCar({x:piece.centre[0],z:piece.centre[1],y:piece.vertices[1],yaw:Math.PI,speed:6,carId:'tesla',groundMeshes:[d.ground,d.land,d.bridge.groundMesh],obstacleMeshes:[d.bridge.solidMesh]});
 try{
  let contact=0;
  for(let i=0;i<130;i++){c.step({throttle:.1,steer:1});for(const pc of c.playerColliders)c.world.contactPairsWith(pc,o=>{if(!c.groundHandles.has(o.handle)&&!c.playerColliders.some(v=>v.handle===o.handle))contact++})}
  assert.ok(contact>0);assert.ok(c.pose().speed<.5);assert.ok(c.pose().y>piece.vertices[1]-.5);
 }finally{c.dispose()}
});
