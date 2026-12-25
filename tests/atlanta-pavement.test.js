import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildRoadSurfaces,mergeSurfaceTriangles} from '../src/atlanta-road-network.js';
import {treeExclusions} from '../src/atlanta-tree-placement.js';
import {buildAtlantaPavements,sampleDistrictGround} from '../src/atlanta-pavement.js';
import {elevationSampler} from '../src/atlanta-terrain.js';
import {siteAdjustedElevation} from '../src/atlanta-site-grades.js';
import {districtTerrain} from '../src/atlanta-district.js';
import {meshHeightNear} from '../src/atlanta-physical-region.js';
import {RigidCar,initRigidPhysics} from '../src/rigid-vehicle.js';
const triangleList=vertices=>{const out=[];for(let i=0;i<vertices.length;i+=9)out.push([Array.from(vertices.slice(i,i+3)),Array.from(vertices.slice(i+3,i+6)),Array.from(vertices.slice(i+6,i+9))]);return out};
const weights=(t,x,z)=>{
 const [a,b,c]=t,det=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(det)<1e-9)return null;
 const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/det,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/det;return [u,v,1-u-v];
};
function height(t,x,z,tolerance=1e-5){const w=weights(t,x,z);return w&&Math.min(...w)>=-tolerance?w.reduce((s,v,i)=>s+v*t[i][1],0):null}
function surfaces(triangles,x,z,strict=false){return triangles.map(t=>height(t,x,z,strict?-1e-4:1e-5)).filter(v=>v!==null)}
const road=(id,nodes,points,tags={})=>({id,osmWay:id,nodes,points,tags:{highway:'primary',lanes:'2',...tags}});
const foot=(id,points,tags={})=>({id,points,tags:{highway:'footway',...tags}});
const flatRoads=[road('main',['a','b'],[[-35,0],[35,0]])];
const flatPaths=[foot('side',[[-35,4.8],[35,4.8]],{surface:'concrete'}),foot('cross',[[0,-4.6],[0,4.8]],{crossing:'traffic_signals'})];
const n=buildRoadSurfaces(flatRoads,()=>0),p=buildAtlantaPavements(n.pieces,flatPaths,()=>0),rt=n.pieces.flatMap(q=>triangleList(q.vertices)),pt=triangleList(p.physical.vertices);
const surface=(x,z)=>Math.max(...surfaces([...rt,...pt],x,z));
test('road/curb/sidewalk/verge share exact elevations; tagged crossing is flush',()=>{
 assert.ok(p.stats.matchedEdges>0);assert.ok(p.sidewalk.length>0);
 for(const x of [-20,-10,10,20]){
  assert.ok(Math.abs(surface(x,3.15)-.06)<.001);
  assert.ok(Math.abs(surface(x,3.28)-.18)<.005);
  assert.ok(surface(x,4.8)>.15&&surface(x,4.8)<.19);
  assert.ok(Number.isFinite(surface(x,6.8)));
  // apron ends at shared terrain, not a 0.9m vertical ridge
  let prev=surface(x,3.15),max=0;for(let z=3.2;z<7.9;z+=.05){const y=surface(x,z);if(!Number.isFinite(y))break;max=Math.max(max,Math.abs(y-prev));prev=y;}assert.ok(max<.12,max);
 }
 assert.ok(surface(0,3.28)<.075,'crossing curb ramp must be flush');
 assert.ok(surface(0,4.0)<.075);
 const mesh=mergeSurfaceTriangles(n.pieces);assert.equal(mesh.indices.length,n.pieces.length*6);
});
test('exact clipping eliminates internal footprint overlap for real and synthetic paths',()=>{
 let checked=0;
 for(let x=-22.83;x<22;x+=.37)for(let z=-5.91;z<8;z+=.19){const a=surfaces(rt,x,z,true),b=surfaces(pt,x,z,true);assert.ok(!(a.length&&b.length),JSON.stringify({x,z,a,b}));assert.ok(b.length<=1,JSON.stringify({x,z,b}));checked++}
 console.log(checked,'strictly interior road/pavement samples; no overlapping triangles');
});
test('ground sampler matches actual physical terrain triangles',()=>{
 const elev=(x,z)=>.012*x*x+.005*z*z/4,mesh=districtTerrain(elev,0,0,30,10),s=sampleDistrictGround(elev,0,0,30);
 for(const [x,z] of [[-22,7],[1,3],[9.5,8.5],[15,-19],[-.1,-.2]])assert.ok(Math.abs(s(x,z)-meshHeightNear([mesh],x,z,s(x,z),1))<1e-5);
});
test('real North/Spring mapped crosswalks remain bare roadway and curb paths stay continuous',async()=>{
 const load=async file=>JSON.parse(await readFile(new URL('../public/atlanta-data/'+file+'.json',import.meta.url)));
 const [roads,controls,terrain,fixture]=await Promise.all([load('roads'),load('controls'),load('terrain'),readFile(new URL('./fixtures/atlanta-north-spring-paths.json',import.meta.url),'utf8').then(JSON.parse)]);
 const x=-140.81,z=-2464.72,e=siteAdjustedElevation(elevationSampler(terrain,300)),local=roads.filter(r=>r.points.some(p=>Math.hypot(p[0]-x,p[1]-z)<250));
 const world=buildRoadSurfaces(local,e,{paths:fixture.paths,controls}),pieces=world.nearby(x,z,80),j=world.junctions.find(q=>q.junctionId==='69259129');assert.equal(j.paint.length,4);
 const surface=buildAtlantaPavements(pieces,fixture.paths,e,{groundAt:sampleDistrictGround(e,x,z,100)});
 const road=pieces.filter(q=>!q.tunnel&&!q.structure&&q.layer===0).flatMap(q=>triangleList(q.vertices)),pave=triangleList(surface.physical.vertices);
 const near=(tris)=>tris.filter(t=>t.some(v=>Math.hypot(v[0]-x,v[2]-z)<28));const a=near(road),b=near(pave);let sampled=0;
 for(let xx=x-20.17;xx<x+20;xx+=.47)for(let zz=z-20.13;zz<z+20;zz+=.43){const r=surfaces(a,xx,zz,true),s=surfaces(b,xx,zz,true);assert.ok(!(r.length&&s.length),JSON.stringify({xx,zz,r,s}));assert.ok(s.length<=1,JSON.stringify({xx,zz,s}));sampled++}
 assert.ok(surface.stats.matchedEdges>20);assert.ok(surface.curb.length>100);
 // Crossing center points belong only to the road; no gray path overlays.
 for(const m of j.paint){const source=controls.find(c=>String(c.id)===m.node);const [xx,zz]=source.point;assert.ok(surfaces(a,xx,zz).length);assert.equal(surfaces(b,xx,zz,true).length,0)}
 console.log('North/Spring real paths',fixture.paths.length,'curb/sidewalk matches',surface.stats.matchedEdges,'interior samples',sampled);
});
test('Rapier crosses a mapped flush curb ramp without falling into a pavement gap',async()=>{
 await initRigidPhysics();const mesh=mergeSurfaceTriangles(n.pieces),land=districtTerrain(()=>0,0,0,40,10);
 const c=new RigidCar({x:0,z:-1,y:.06,yaw:Math.PI,speed:1.6,carId:'tesla',groundMeshes:[mesh,p.physical,land]});
 try{let contact=0,steps=0,hits=0;
  for(;steps<360&&c.pose().z<5.4;steps++){c.step({throttle:c.pose().speed<2.3?.10:0,brake:c.pose().speed>3?.2:0});if(c.pose().wheels.every(w=>w.contact))contact++;if(c.contacts().length)hits++}
  const end=c.pose();assert.ok(end.z>5.3,JSON.stringify(end));assert.equal(hits,0);assert.ok(contact>=steps*.95,JSON.stringify({contact,steps,end}));
  console.log('actual curb crossing',contact+'/'+steps+' four-wheel contact',hits+' impacts');
 }finally{c.dispose()}
});
test('actual North Avenue / Spring east crosswalk mounts the mapped sidewalk with physical contact',async()=>{
 const load=async file=>JSON.parse(await readFile(new URL('../public/atlanta-data/'+file+'.json',import.meta.url)));
 const [roads,controls,terrain,fixture]=await Promise.all([load('roads'),load('controls'),load('terrain'),readFile(new URL('./fixtures/atlanta-north-spring-paths.json',import.meta.url),'utf8').then(JSON.parse)]);
 const x=-140.81,z=-2464.72,e=siteAdjustedElevation(elevationSampler(terrain,300)),local=roads.filter(r=>r.points.some(p=>Math.hypot(p[0]-x,p[1]-z)<250)),world=buildRoadSurfaces(local,e,{paths:fixture.paths,controls}),pieces=world.nearby(x,z,80);
 const p=buildAtlantaPavements(pieces,fixture.paths,e,{groundAt:sampleDistrictGround(e,x,z,100)}),roadMesh=mergeSurfaceTriangles(pieces);
 const source=fixture.paths.find(p=>p.id==='1284945059'),a=source.points[1],b=source.points[2],d=Math.hypot(a[0]-b[0],a[1]-b[1]),dx=(b[0]-a[0])/d,dz=(b[1]-a[1])/d;
 const y=meshHeightNear([roadMesh],a[0],a[1],e(...a),4);assert.ok(y!==null);
 let last=null,maxStep=0;
 for(let s=0;s<d+1.1;s+=.1){const xx=a[0]+dx*s,zz=a[1]+dz*s,h=meshHeightNear([roadMesh,p.physical],xx,zz,last??y,1);assert.ok(h!==null,JSON.stringify({s,xx,zz}));if(last!==null)maxStep=Math.max(maxStep,Math.abs(h-last));last=h}
 assert.ok(maxStep<.18,maxStep);
 await initRigidPhysics();const c=new RigidCar({x:a[0],z:a[1],y,yaw:Math.atan2(-dx,-dz),speed:1.8,carId:'tesla',groundMeshes:[roadMesh,p.physical]});
 try{let contact=0,steps=0,hits=0,progress=0;const begin=c.pose();for(;steps<520&&progress<d+.6;steps++){const pos=c.pose();c.step({throttle:pos.speed<2.7?.16:0,brake:pos.speed>3.1?.2:0});const q=c.pose();progress=(q.x-begin.x)*dx+(q.z-begin.z)*dz;if(q.wheels.every(w=>w.contact))contact++;if(c.contacts().length)hits++}
 assert.ok(progress>d+.4,JSON.stringify({progress,steps,pose:c.pose()}));assert.equal(hits,0);assert.ok(contact>=steps*.97,JSON.stringify({steps,contact,pose:c.pose()}));console.log('Actual mapped east crosswalk/curb',progress.toFixed(2)+'m',contact+'/'+steps+' four-wheel contact',hits+' impacts; max sampled 10cm-run elevation change',maxStep.toFixed(3)+'m');
 }finally{c.dispose()}
});
test('generic pavement clips against an explicitly modeled frontage, preserving its own surface',()=>{
 const v=[-5,.18,3.3,5,.18,3.3,-5,.18,5.7,-5,.18,5.7,5,.18,3.3,5,.18,5.7],reserved={vertices:Float32Array.from(v),indices:Uint32Array.from([0,1,2,3,4,5])};
 const m=buildAtlantaPavements(n.pieces,flatPaths,()=>0,{reservedMeshes:[reserved]}),triangles=triangleList(m.physical.vertices);let checked=0;
 for(let x=-4.9;x<4.9;x+=.23)for(let z=3.4;z<5.6;z+=.1){assert.equal(surfaces(triangles,x,z,true).length,0,JSON.stringify({x,z}));checked++}
 assert.ok(checked>500);
});

test('Midtown mapped service apron has shared sloping road-edge geometry, not a cliff',async()=>{
 const load=async file=>JSON.parse(await readFile(new URL('../public/atlanta-data/'+file+'.json',import.meta.url)));
 const [roads,controls,terrain]=await Promise.all([load('roads'),load('controls'),load('terrain')]);
 const x=239.76,z=-2673.445,e=siteAdjustedElevation(elevationSampler(terrain,300)),local=roads.filter(r=>r.points.some(p=>Math.hypot(p[0]-x,p[1]-z)<120));
 const world=buildRoadSurfaces(local,e,{controls}),pieces=world.nearby(x,z,60);
 const pavement=buildAtlantaPavements(pieces,[],e,{groundAt:sampleDistrictGround(e,x,z,100,12,-.75)});
 const ground=districtTerrain(e,x,z,100,12,-.75),roadMesh=mergeSurfaceTriangles(pieces);
 let last=null,maxStep=0;
 for(let d=0;d<=5;d+=.05){
  const h=meshHeightNear([roadMesh,pavement.physical,ground],x,z+d,last??e(x,z),1.5);
  assert.ok(h!==null,JSON.stringify({d,h}));if(last!==null)maxStep=Math.max(maxStep,Math.abs(h-last));last=h;
 }
 assert.ok(maxStep<.12,JSON.stringify({maxStep}));
 console.log('Midtown mapped apron road-to-grade maximum 5cm step',maxStep.toFixed(3)+'m');
 // Drive along the actual mapped apron, not simply validate triangles.
 // The cross-edge height sampling above is separate from this driving check.
 await initRigidPhysics();
 const startX=232.2,startZ=-2673.7,y=meshHeightNear([roadMesh,pavement.physical,ground],startX,startZ,e(startX,startZ),1.5);
 const c=new RigidCar({x:startX,z:startZ,y,yaw:-Math.PI/2+.035,speed:1.5,carId:'tesla',groundMeshes:[roadMesh,pavement.physical,ground]});
 try{
  let steps=0,contacts=0,impacts=0;
  for(;steps<500&&c.pose().x<242;steps++){const pose=c.pose();c.step({throttle:pose.speed<2.3?.2:0,brake:pose.speed>3.0?.2:0});if(c.pose().wheels.every(w=>w.contact))contacts++;if(c.contacts().length)impacts++;}
  assert.ok(c.pose().x>=242,JSON.stringify({steps,pose:c.pose()}));assert.equal(impacts,0);
  assert.ok(contacts>=steps*.95,JSON.stringify({steps,contacts}));
  console.log('Actual Rapier drive along mapped apron',steps,contacts,'four-wheel frames, zero impacts');
 }finally{c.dispose()}
});

test('public lilli Third/Peachtree visual apron keeps actual road and walkway meshes disjoint without inventing a travel lane',async()=>{
 const load=async file=>JSON.parse(await readFile(new URL('../public/atlanta-data/'+file+'.json',import.meta.url)));
 const roads=await load('roads'),controls=await load('controls');const x=240,z=-2736;
 const local=roads.filter(r=>r.points.some(p=>Math.hypot(p[0]-x,p[1]-z)<130));
 const paths=[foot('1054088655',[[282.72,-2737.08],[237.34,-2739.21]],{surface:'concrete'}),foot('1038078352',[[237.34,-2739.21],[235.91,-2713.3]],{surface:'concrete'})];
 const world=buildRoadSurfaces(local,()=>0,{paths,controls}),pieces=world.nearby(x,z,65);
 const p=buildAtlantaPavements(pieces,paths,()=>0);
 assert.ok(p.midtownAsphaltApron.length>100);assert.ok(p.concreteWalkway.length>100);
 const roadTriangles=pieces.filter(q=>!q.tunnel&&!q.structure&&q.layer===0).flatMap(q=>triangleList(q.vertices)),pave=triangleList(p.physical.vertices),asphalt=triangleList(p.midtownAsphaltApron),concrete=triangleList(p.concreteWalkway);
 assert.ok(surfaces(asphalt,233.5,-2727).length,'source-backed paved curbside area');
 assert.ok(surfaces(concrete,238.2,-2727).length,'public concrete walkway to building');
 assert.ok(pieces.some(q=>q.way==='959690884'&&q.spec.lanes===2&&q.spec.width===6.3),'original travel lane geometry retained');
 let checked=0;
 for(let xx=230.21;xx<243;xx+=.32)for(let zz=-2742.17;zz<-2714;zz+=.43){
  const a=surfaces(roadTriangles,xx,zz,true),b=surfaces(pave,xx,zz,true);
  assert.ok(!(a.length&&b.length),JSON.stringify({xx,zz,a,b}));assert.ok(b.length<=1,JSON.stringify({xx,zz,b}));checked++;
 }assert.ok(checked>1900);
});

test('715 Peachtree public plaza has a draped hard surface rather than a terrain-covered lawn',async()=>{
 const load=async file=>JSON.parse(await readFile(new URL('../public/atlanta-data/'+file+'.json',import.meta.url)));
 const roads=await load('roads'),controls=await load('controls');const x=248,z=-2758;
 const local=roads.filter(r=>r.points.some(p=>Math.hypot(p[0]-x,p[1]-z)<160));
 const paths=[foot('1054088655',[[282.72,-2737.08],[237.34,-2739.21]],{surface:'concrete'}),foot('1038078352',[[237.34,-2739.21],[235.91,-2713.3]],{surface:'concrete'}),foot('1054088656',[[323.86,-2748.46],[237.78,-2752.97]],{surface:'concrete'}),foot('1038078361',[[237.78,-2752.97],[241.06,-2816.46]],{surface:'concrete'})];
 const world=buildRoadSurfaces(local,()=>0,{paths,controls}),pieces=world.nearby(x,z,105);
 const ground=(x,z)=>.16*Math.sin(x*.5)*Math.cos(z*.45)-.12;
 const p=buildAtlantaPavements(pieces,paths,()=>0,{groundAt:ground});
 const concrete=triangleList(p.concreteWalkway);
 let checked=0;
 for(let x=245.1;x<248.5;x+=.23)for(let z=-2807.8;z<-2760;z+=.39){
  const h=surfaces(concrete,x,z);if(!h.length)continue;for(const y of h)assert.ok(y>ground(x,z)-.015,JSON.stringify({x,z,y}));checked++;
 }
 assert.ok(checked>1200,checked);
});

test('Crest public Third and Peachtree frontage retains a separate asphalt band and clear sidewalk without new traffic lanes',async()=>{
 const load=async file=>JSON.parse(await readFile(new URL('../public/atlanta-data/'+file+'.json',import.meta.url)));
 const roads=await load('roads'),controls=await load('controls'),x=220,z=-2750;
 const local=roads.filter(r=>r.points.some(p=>Math.hypot(p[0]-x,p[1]-z)<160));
 const paths=[foot('1054088655',[[282.72,-2737.08],[237.34,-2739.21]],{surface:'concrete'}),foot('1038078358',[[218.35,-2754.14],[221.38,-2810.46]],{surface:'concrete'}),foot('1038078363',[[218.35,-2754.14],[175.73,-2755.19]],{surface:'concrete'})];
 const world=buildRoadSurfaces(local,()=>0,{paths,controls}),pieces=world.nearby(x,z,95);
 const p=buildAtlantaPavements(pieces,paths,()=>0),asphalt=triangleList(p.midtownAsphaltApron),concrete=triangleList(p.concreteWalkway);
 assert.ok(surfaces(asphalt,223,-2770).length);
 assert.ok(surfaces(concrete,219.3,-2770).length);
 assert.ok(pieces.some(q=>q.way==='959690884'&&q.spec.width===6.3&&q.spec.lanes===2));
});

test('Circa public plaza has four shallow terrace treads backed by shared physical geometry',async()=>{
 const load=async file=>JSON.parse(await readFile(new URL('../public/atlanta-data/'+file+'.json',import.meta.url)));
 const roads=await load('roads'),controls=await load('controls'),x=224,z=-2829;
 const local=roads.filter(r=>r.points.some(p=>Math.hypot(p[0]-x,p[1]-z)<160));
 const paths=[foot('1054088655',[[282.72,-2737.08],[237.34,-2739.21]],{surface:'concrete'}),foot('1343480966',[[218.41,-2829.01],[213.5,-2829.27]],{surface:'concrete'}),foot('1343480967',[[225.56,-2838.09],[222.71,-2838.21]],{highway:'steps'}),foot('1343480968',[[224.45,-2818.61],[221.59,-2818.75]],{highway:'steps'})];
 const world=buildRoadSurfaces(local,()=>0,{paths,controls}),pieces=world.nearby(x,z,95);
 const p=buildAtlantaPavements(pieces,paths,()=>0),t=triangleList(p.concreteWalkway),physical=triangleList(p.physical.vertices);
 const top=[(221.59+222.71)/2,(-2818.75-2838.21)/2],bottom=[(224.45+225.56)/2,(-2818.61-2838.09)/2];
 const y=[];for(let i=0;i<4;i++){const u=(i+.5)/4,a=top[0]+(bottom[0]-top[0])*u,b=top[1]+(bottom[1]-top[1])*u;
  const h=surfaces(t,a,b);assert.equal(h.length,1);assert.ok(surfaces(physical,a,b).some(v=>Math.abs(v-h[0])<.001));y.push(h[0]);}
 for(let i=1;i<4;i++)assert.ok(y[i]<y[i-1]-.05&&y[i]>y[i-1]-.13,JSON.stringify(y));
 assert.equal(p.stats.circaTerraceRisers,64);
});

test('Rambler public Fourth and Peachtree sidewalk reaches facade without extending road lanes',async()=>{
 const load=async file=>JSON.parse(await readFile(new URL('../public/atlanta-data/'+file+'.json',import.meta.url)));
 const roads=await load('roads'),controls=await load('controls'),x=224,z=-2860;
 const local=roads.filter(r=>r.points.some(p=>Math.hypot(p[0]-x,p[1]-z)<160));
 const paths=[foot('1054088655',[[282.72,-2737.08],[237.34,-2739.21]],{surface:'concrete'}),foot('1038078358',[[226.14,-2848.17],[227.35,-2875.95],[229.32,-2877.41]],{surface:'concrete'}),foot('1038078403',[[227.35,-2875.95],[109.35,-2882.48],[107.49,-2882.02],[106.18,-2880.93]],{surface:'concrete'})];
 const world=buildRoadSurfaces(local,()=>0,{paths,controls}),pieces=world.nearby(x,z,110),p=buildAtlantaPavements(pieces,paths,()=>0),t=triangleList(p.concreteWalkway),physical=triangleList(p.physical.vertices);
 for(const [a,b] of [[225,-2862],[228,-2862],[230,-2870],[190,-2877.4],[165,-2878.9]]){const h=surfaces(t,a,b);assert.ok(h.length,JSON.stringify({a,b}));assert.ok(surfaces(physical,a,b).some(v=>Math.abs(v-h[0])<.001));}
 assert.ok(pieces.some(q=>q.way==='959690884'&&q.spec.width===6.3&&q.spec.lanes===2));
});

test('754 Peachtree public hardscape follows mapped east and Fourth paths against existing road geometry',async()=>{
 const load=async file=>JSON.parse(await readFile(new URL('../public/atlanta-data/'+file+'.json',import.meta.url)));
 const roads=await load('roads'),controls=await load('controls'),x=230,z=-2916;
 const local=roads.filter(r=>r.points.some(p=>Math.hypot(p[0]-x,p[1]-z)<210));
 const paths=[foot('1054088655',[[282.72,-2737.08],[237.34,-2739.21]],{surface:'concrete'}),foot('1049120439',[[229.77,-2888.18],[227.4,-2892.33],[229.88,-2932.88]],{surface:'concrete'}),foot('1345268672',[[149.77,-2897.24],[227.4,-2892.33]],{surface:'concrete'})];
 const world=buildRoadSurfaces(local,()=>0,{paths,controls}),pieces=world.nearby(x,z,110),p=buildAtlantaPavements(pieces,paths,()=>0),t=triangleList(p.concreteWalkway),physical=triangleList(p.physical.vertices);
 for(const [a,b] of [[227,-2910],[229,-2916],[231,-2920],[175,-2896.5],[190,-2895.8]]){const h=surfaces(t,a,b);assert.ok(h.length,JSON.stringify({a,b}));assert.ok(surfaces(physical,a,b).some(v=>Math.abs(v-h[0])<.001));}
 // The exact OSM tree nodes remain open to the soil surface, not clipped
 // through by concrete or rendered with a root below the raised sidewalk.
 assert.equal(p.treePits.length,3);
 const excluded=treeExclusions({pavement:p,roadPieces:pieces}),soil=triangleList(p.sitePlant);
 for(const pit of p.treePits){assert.equal(excluded(pit.x,pit.z),false,pit.id);
  assert.ok(surfaces(soil,pit.x,pit.z).some(y=>Math.abs(y-pit.y)<1e-4));
  assert.equal(surfaces(t,pit.x,pit.z,true).length,0);
 }
 // Previously all these are turf or a raised road-side verge. The new
 // pavement spans them at sidewalk grade without widening the travel lane.
 for(const [a,b] of [[234,-2906],[234.5,-2916],[235,-2926]]){
  assert.ok(surfaces(t,a,b).length,JSON.stringify([a,b]));
  assert.equal(excluded(a,b),true);
 }
 assert.ok(pieces.some(q=>q.way==='959690884'&&q.spec.width===6.3&&q.spec.lanes===2));
});
