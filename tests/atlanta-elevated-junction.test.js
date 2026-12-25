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

test('reviewed elevated public sidewalk and crossing art is backed by the deck and never paints beige asphalt',async()=>{
 const {buildAtlantaPavements}=await import('../src/atlanta-pavement.js');
 const {meshHeightNear,prepareGroundIndex}=await import('../src/atlanta-physical-region.js');
 const p=buildAtlantaPavements(pieces,paths,e),v=p.bridgeWalkway;
 assert.ok(v.length>100,'mapped elevated sidewalk remains visible');
 const t=[];
 for(let i=0;i<v.length;i+=9)t.push({vertices:Array.from(v.slice(i,i+9))});
 const road=pieces.filter(q=>q.layer===1&&(q.structure?.kind==='elevated-junction'||['40868318','1051353373','1528183216'].includes(q.roadId)));
 let overlaps=0,checked=0,duplicate=0;
 for(let x=cx-26.17;x<cx+26;x+=.37)for(let z=cz-26.13;z<cz+26;z+=.41){
  const h=road.map(q=>junctionSurfaceHeight(q,x,z)).filter(Number.isFinite),ribbons=t.map(q=>junctionSurfaceHeight(q,x,z)).filter(Number.isFinite);
  if(ribbons.some((y,i)=>ribbons.slice(i+1).some(z=>Math.abs(y-z)<.02)))duplicate++;
  if(!h.length)continue;if(ribbons.some(y=>h.some(a=>Math.abs(y-a)<.16)))overlaps++;checked++;
 }
 const deck=prepareGroundIndex(bridge.groundMesh),asphalt=prepareGroundIndex(mergeSurfaceTriangles(road));let unsupported=0,deckIntrusions=0;
 // The expanded deck fan and narrower roadway fan were independently
 // triangulated. At 334 sample points the prior deck itself rose above
 // the asphalt, even when all overlay ribbons had been clipped away.
 for(let x=cx-26.17;x<cx+26;x+=.37)for(let z=cz-26.13;z<cz+26;z+=.41){
  const y=meshHeightNear([asphalt],x,z,17,8);if(y==null)continue;const h=meshHeightNear([deck],x,z,y,.3);
  if(h!=null&&h>y+.002)deckIntrusions++;
 }
 // Check complete support across one exact curved approach cross-section
 // from its asphalt center to the outside pavement shoulder.
 const sample=road.filter(q=>q.roadId==='1528183216').reduce((a,b)=>Math.abs(a.centre[1]+676)<Math.abs(b.centre[1]+676)?a:b),row=sample.vertices;
 const l=[(row[0]+row[6])/2,(row[1]+row[7])/2,(row[2]+row[8])/2],r=[(row[3]+row[15])/2,(row[4]+row[16])/2,(row[5]+row[17])/2],width=Math.hypot(l[0]-r[0],l[2]-r[2]),extra=(sample.structure.width-sample.width)/2;
 let last=null,maxStep=0,continuous=0;for(let k=0;k<=100;k++){const f=-.5+(width+2*extra-.12)/width*k/100+.5-(extra-.06)/width,x=l[0]+(r[0]-l[0])*f,z=l[2]+(r[2]-l[2])*f,h=meshHeightNear([asphalt,deck],x,z,l[1],.6);assert.notEqual(h,null,JSON.stringify({x,z,f}));if(last!=null)maxStep=Math.max(maxStep,Math.abs(h-last));last=h;continuous++;}
 assert.ok(maxStep<.2,JSON.stringify({maxStep}));
 for(let i=0;i<v.length;i+=3){const [x,y,z]=v.slice(i,i+3),h=meshHeightNear([deck],x,z,y,.2);if(h==null||Math.abs(y-h)>.13)unsupported++;}
 console.log({checked,overlaps,unsupported,duplicate,deckIntrusions,continuous,maxStep,walkwayTriangles:v.length/9});
 assert.ok(checked>3000);
 assert.equal(overlaps,0,'elevated concrete ribbon overlaps marked driving surface');
 assert.equal(unsupported,0,'path triangles have unsupported flying vertices');
 assert.equal(duplicate,0,'reviewed visual ribbons must not overlap each other');
 assert.equal(deckIntrusions,0,'expanded structural deck must not rise above active asphalt');
 assert.equal(junction.paint.length,3,'mapped crosswalk paint remains');
});
