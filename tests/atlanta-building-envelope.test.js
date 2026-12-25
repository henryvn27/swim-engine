import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {buildingStyle} from '../src/atlanta-building-style.js';
import {roofProfile} from '../src/atlanta-building-roof.js';
import {buildingVerticalEnvelope,elevatedRoofSupport,buildingBaseHeight} from '../src/atlanta-building-envelope.js';
import {buildingFoundationSegments,buildingFoundationVertices} from '../src/atlanta-building-foundation.js';
import {isSolidBuilding} from '../src/atlanta-building-colliders.js';
const box=(id,x,z,w,d,tags)=>({id,ring:[[x,z],[x+w,z],[x+w,z+d],[x,z+d],[x,z]],holes:[],tags});
const envelope=b=>{const s=buildingStyle(b);return buildingVerticalEnvelope(b,s,roofProfile(b,s));};
test('roof-only high levels emit only a supported cap, never street-to-roof walls/windows or foundations',()=>{
 const b=box('roof',0,0,10,10,{'building:part':'roof','building:levels':'20'}),e=envelope(b);
 assert(e.valid&&e.elevatedRoof);assert.equal(e.roofTop,66);assert.ok(Math.abs(e.roofTop-e.minHeight-.3)<1e-6);assert(!e.supports&&!e.windows&&!e.foundation&&!isSolidBuilding(b));
 const low=box('low',0,0,10,10,{building:'commercial',height:'16.5'});
 assert.equal(elevatedRoofSupport(b,e,0,[low],()=>0).supported,false);
 const high=box('high',0,0,10,10,{building:'commercial',height:'65.7'});
 assert.equal(elevatedRoofSupport(b,e,0,[high],()=>0).supported,true);
 assert.equal(elevatedRoofSupport(b,e,0,[box('half',0,0,5,10,{building:'commercial',height:'65.7'})],()=>0).supported,false);
 assert.equal(elevatedRoofSupport(b,e,0,[box('floating',0,0,10,10,{building:'commercial',height:'65.65'})],()=>0).supported,false);
 assert.equal(elevatedRoofSupport(b,e,0,[box('coplanar',0,0,10,10,{building:'commercial',height:'66'})],()=>0).supported,false);
});
test('ordinary source or estimated low canopy preserves opening and supported posts; raised body respects building:min_level',()=>{
 const canopy=box('canopy',0,0,8,10,{building:'carport'}),c=envelope(canopy);
 assert(c.openRoof&&c.supports&&!c.foundation&&!c.windows);assert.equal(c.roofTop,3.8);assert.equal(c.minHeight,3.5);assert(!isSolidBuilding(canopy));
 const lower=box('explicit',0,0,8,10,{building:'roof',height:'4.5',min_height:'3.7'}),l=envelope(lower);
 assert.equal(l.roofTop,4.5);assert.equal(l.minHeight,3.7);
 const raised=box('upper',0,0,10,10,{'building:part':'yes','building:levels':'5','building:min_level':'2'}),r=envelope(raised);
 assert.equal(r.minHeight,6.6);assert.equal(r.roofTop,16.5);assert(!r.foundation&&!isSolidBuilding(raised));
 assert.equal(envelope(box('impossible',0,0,10,10,{'building:part':'roof',height:'25',min_height:'1'})).valid,false);
});
test('ground-contact courtyard and outer wall skirt follows actual grade, leaves the horizontal courtyard open',()=>{
 const b={...box('courtyard',0,0,20,20,{building:'university'}),holes:[[[6,6],[6,14],[14,14],[14,6],[6,6]]]};
 const ground=(x,z)=>-.2+.05*x-.3*Math.cos(z),base=4;
 const seg=buildingFoundationSegments(b,base,ground),vertices=buildingFoundationVertices(b,base,ground);
 assert.equal(vertices.length,seg.length*18);
 const inHole=seg.filter(s=>s.a[0]>=6&&s.a[0]<=14&&s.a[1]>=6&&s.a[1]<=14);
 assert(inHole.length>30);assert(seg.length>inHole.length);
 for(const s of seg)for(const t of [0,.25,.5,.75,1]){const x=s.a[0]+(s.b[0]-s.a[0])*t,z=s.a[1]+(s.b[1]-s.a[1])*t;assert(s.bottom<=ground(x,z)+.04);assert.equal(s.top,base);}
 for(let i=0;i<vertices.length;i+=9){const [a,,b,c,,d,e,,f]=vertices.slice(i,i+9);assert(Math.abs((c-a)*(f-b)-(d-b)*(e-a))<1e-9,'vertical wall only, no horizontal pavement');}
 assert.deepEqual(buildingFoundationSegments(b,base,()=>null),[]);
});
test('actual renderer omits unsupported roof-only mass and emits a single elevated supported cap',async()=>{
 const T=await import('three'),{createAtlantaSceneBuilder}=await import('../src/atlanta-world-renderer.js');
 const roof=box('roof-test',0,0,10,10,{'building:part':'roof','building:levels':'20'}),body=box('body-test',0,0,10,10,{building:'commercial',height:'65.7'}),builder=createAtlantaSceneBuilder(()=>0,c=>new T.MeshLambertMaterial({color:c}));
 const g=new T.Group(),none=builder.buildings({buildings:[]},g,0,0,{buildings:[roof],outlines:0,overlapParts:0});
 assert.equal(none.unsupportedRoofCaps,1);assert.equal(none.count,0);assert.equal(g.children.length,0);
 const base=new T.Group(),combined=new T.Group();
 builder.buildings({buildings:[]},base,0,0,{buildings:[body],outlines:0,overlapParts:0});
 const out=builder.buildings({buildings:[]},combined,0,0,{buildings:[body,roof],outlines:0,overlapParts:0});
 assert.equal(out.unsupportedRoofCaps,0);assert.equal(out.count,2);
 const windows=g=>g.children.filter(o=>o.userData.atlantaWindow).reduce((n,o)=>n+o.count,0);
 assert.equal(windows(base),windows(combined));
 const positions=g=>g.children.filter(o=>o.userData.atlantaBuilding).flatMap(o=>Array.from(o.geometry.attributes.position.array));
 const high=positions(combined).filter((v,i)=>i%3===1&&v>65.8);
 assert(high.length>0&&Math.max(...high)<66.1);
 for(const group of [base,combined])group.traverse(o=>o.geometry?.dispose());
});

test('actual ODbL Midtown tall roof tags abstain without invented support, actual Tech courtyard foundation closes measured terrain',async t=>{
 const {AtlantaTileStore,visualBuildings}=await import('../src/atlanta-tile-store.js');
 const {resolveAtlantaBuildingVolumes}=await import('../src/atlanta-building-volumes.js');
 const {ATLANTA_LANDMARKS}=await import('../src/atlanta-landmarks.js');
 const {buildAtlantaDistrict}=await import('../src/atlanta-district.js');
 const {meshHeightNear}=await import('../src/atlanta-physical-region.js');
 const {siteAdjustedElevation}=await import('../src/atlanta-site-grades.js');
 const {elevationSampler}=await import('../src/atlanta-terrain.js');
 const dir=new URL('../public/atlanta-world-v2/',import.meta.url),load=p=>readFile(new URL(p,dir));
 let s;try{s=await AtlantaTileStore.open('',{fetchBytes:load});}catch(e){if(e.code==='ENOENT')return t.skip('optional local ODbL extracts');throw e;}
 const terrain=JSON.parse(await readFile(new URL('../public/atlanta-data/terrain.json',import.meta.url),'utf8'));
 terrain.hillGrid=JSON.parse(await readFile(new URL('../public/atlanta-data/hill-lidar-ground-v1.json',import.meta.url),'utf8'));
 const registry=new Set(Object.keys(ATLANTA_LANDMARKS)),elev=siteAdjustedElevation(elevationSampler(terrain,300)),mid=await s.around(223.6,-2610,820),vm=resolveAtlantaBuildingVolumes(visualBuildings(mid.buildings),registry).buildings;
 for(const id of ['1344630131','1344630132','1344630133','1344630134','1344630135','1344630136']){
  const b=vm.find(b=>b.id===id);assert(b);const e=envelope(b);assert(e.elevatedRoof&&!isSolidBuilding(b)&&e.roofTop>=41);
  assert.equal(elevatedRoofSupport(b,e,buildingBaseHeight(b,elev),vm,elev).supported,false);
 }
 const p=vm.find(b=>b.id==='1344630139');assert(p&&isSolidBuilding(p));assert.equal(buildingStyle(p).height,16.5);
 const cx=-680,cz=-2454.91,d=await s.around(cx,cz,820),district=buildAtlantaDistrict({...d,buildings:visualBuildings(d.buildings),terrain,cx,cz,radius:460});
 const b=district.buildingVolumes.buildings.find(b=>b.id==='r302115:0');assert(b&&b.holes.length===1&&isSolidBuilding(b));
 const base=buildingBaseHeight(b,district.terrainAt),ground=(x,z)=>meshHeightNear([district.land],x,z,district.terrainAt(x,z)-.85,9)??meshHeightNear([district.sidewalks.physical,district.lots,district.frontage].filter(Boolean),x,z,district.terrainAt(x,z)-.85,9);
 const ring=b.holes[0],sample=[-860.61,-2722.1],gap=base-ground(...sample);assert(gap>4.1);
 const seg=buildingFoundationSegments(b,base,ground),match=seg.filter(s=>ring.some(([x,z],i)=>{const q=ring[(i+1)%ring.length],dx=q[0]-x,dz=q[1]-z,l=dx*dx+dz*dz,t=l?Math.max(0,Math.min(1,((s.a[0]-x)*dx+(s.a[1]-z)*dz)/l)):0;return Math.hypot(s.a[0]-x-dx*t,s.a[1]-z-dz*t)<.001;}));
 assert(match.length>100);let maxGap=0;
 for(const s of match)for(const t of [0,.25,.5,.75,1]){const x=s.a[0]+(s.b[0]-s.a[0])*t,z=s.a[1]+(s.b[1]-s.a[1])*t,y=ground(x,z);if(y!=null)maxGap=Math.max(maxGap,s.bottom-y);}
 assert(maxGap<.08,maxGap);
 // Raycast the actual emitted facade/foundation and physical wall at the
 // same public-campus courtyard-facing edge, below the old facade base.
 const T=await import('three'),{createAtlantaSceneBuilder}=await import('../src/atlanta-world-renderer.js'),{pointInRing}=await import('../src/atlanta-scenery.js'),RAPIER=(await import('@dimforge/rapier3d-compat')).default;
 const edge=match.find(s=>Math.hypot(s.a[0]-sample[0],s.a[1]-sample[1])<1.0&&base-ground(...s.a)>3);
 assert(edge);
 const x=(edge.a[0]+edge.b[0])/2,z=(edge.a[1]+edge.b[1])/2,l=Math.hypot(edge.b[0]-edge.a[0],edge.b[1]-edge.a[1]),a=-(edge.b[1]-edge.a[1])/l,c=(edge.b[0]-edge.a[0])/l,sign=pointInRing(x+a*.2,z+c*.2,ring)?1:-1;
 const y=ground(x,z)+1.0,origin=new T.Vector3(x+a*sign,y,z+c*sign),direction=new T.Vector3(-a*sign,0,-c*sign),group=new T.Group();
 assert(y<base);
 const builder=createAtlantaSceneBuilder(district.terrainAt,color=>new T.MeshLambertMaterial({color}),district.rawTerrainAt,{buildingGroundAt:ground});
 builder.buildings({buildings:[]},group,cx,cz,{buildings:[b],outlines:0,overlapParts:0});group.updateMatrixWorld(true);
 const visible=new T.Raycaster(origin,direction,0,1.5).intersectObjects(group.children,true)[0];assert(visible&&Math.abs(visible.distance-1)<.002);
 await RAPIER.init();const world=new RAPIER.World({x:0,y:0,z:0});try{const m=district.obstacles.at(-1);world.createCollider(RAPIER.ColliderDesc.trimesh(m.vertices,m.indices));world.step();const hit=world.castRay(new RAPIER.Ray(origin,direction),1.5,true);assert(hit&&Math.abs(hit.timeOfImpact-visible.distance)<.002);console.log('actual courtyard matching visible/physical ray',visible.distance,hit.timeOfImpact);}finally{world.free();group.traverse(o=>o.geometry?.dispose());}
 console.log('actual courtyard previous gap',gap,'closure segments',match.length,'max remaining bottom gap',maxGap);
});
