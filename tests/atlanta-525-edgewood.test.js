import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {createAtlantaLandmark} from '../src/atlanta-landmarks.js';
import {EDGEWOOD_525_DATUM,EDGEWOOD_525_ROOF,EDGEWOOD_525_PARAPET,EDGEWOOD_525_REAR_ROOF,EDGEWOOD_525_REAR_TOP} from '../src/atlanta-edgewood-525-exterior.js';
import {EDGEWOOD_525_SITE_GROUND,EDGEWOOD_525_FORECOURT_CORNERS,edgewood525Grade,edgewood525WalkTarget} from '../src/atlanta-edgewood-525-frontage.js';
import {buildRoadSurfaces,buildGradeProfiles,mergeSurfaceTriangles} from '../src/atlanta-road-network.js';
import {elevationSampler} from '../src/atlanta-terrain.js';
import {siteAdjustedElevation} from '../src/atlanta-site-grades.js';
import {createAdaptiveGround,adaptiveGroundMesh} from '../src/atlanta-site-ground.js';
import {prepareGroundIndex,meshHeightNear} from '../src/atlanta-physical-region.js';
import {buildAtlantaPavements,createPavementTerrainClipper} from '../src/atlanta-pavement.js';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const [main,rear]=read('./fixtures/atlanta-525-edgewood-footprints.json'),source=read('../docs/atlanta-525-edgewood-roof-metrics.json');
const down=(m,x,z)=>new THREE.Raycaster(new THREE.Vector3(x,40,z),new THREE.Vector3(0,-1,0)).intersectObject(m,true)[0];
const front=(m,t,y)=>{const [a,b]=[main.ring[5],main.ring[0]],x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;return new THREE.Raycaster(new THREE.Vector3(x,y,z-3),new THREE.Vector3(0,0,1)).intersectObject(m,true)[0];};
const shape=m=>{let tris=0,calls=0;m.traverse(o=>{if(o.isMesh){tris+=o.geometry.attributes.position.count/3;calls++;assert.equal(o.material.map,null);}});return {tris,calls,box:new THREE.Box3().setFromObject(m,true)};};
test('525 Edgewood original contemporary cobalt public exterior and measured stepped roof; rear stays lower',()=>{
 assert.equal(source.results[main.id].roofCore['0.4'].p50p90p95p99p995p999max[0],322.29);
 assert.equal(source.results[rear.id].roofCore['0.4'].p50p90p95p99p995p999max[0],321.09);
 for(const detail of ['near','far']){
  const m=createAtlantaLandmark(main,()=>99,{detail}),r=createAtlantaLandmark(rear,()=>99,{detail});m.updateMatrixWorld(true);r.updateMatrixWorld(true);
  const M=shape(m),R=shape(r);assert.ok(Math.abs(M.box.max.y-EDGEWOOD_525_PARAPET)<.001);assert.ok(Math.abs(R.box.max.y-EDGEWOOD_525_REAR_TOP)<.001);assert.ok(M.tris<1500&&M.calls<10&&R.tris<400&&R.calls<5,JSON.stringify({M,R}));
  for(const [x,z] of [[1620,-603],[1628,-601]])assert.ok(Math.abs(down(m,x,z).point.y-EDGEWOOD_525_ROOF)<.001);
  assert.ok(Math.abs(down(r,1621,-588).point.y-EDGEWOOD_525_REAR_ROOF)<.001);
  for(const t of [.055,.42,.70,.96])assert.equal(front(m,t,EDGEWOOD_525_DATUM+4.8).object.material.color.getHex(),0x205d95);
  for(const t of [.135,.49,.82])assert.ok([0x4e626a,0x303236].includes(front(m,t,EDGEWOOD_525_DATUM+1.32)?.object.material.color.getHex()));
  // Entry canopy physically projects from the west/right bay, matching
  // current public photos (camera on north side facing south).
  const west=front(m,.84,EDGEWOOD_525_DATUM+2.94),east=front(m,.16,EDGEWOOD_525_DATUM+2.94);
  assert.ok(west?.point.z<east?.point.z-.30,'actual facade canopy not mirrored');
 }
});
const {roads,paths,controls}=read('./fixtures/atlanta-525-edgewood-frontage.json');
const terrain=read('../public/atlanta-data/terrain.json'),e=siteAdjustedElevation(elevationSampler(terrain,300)),profiles=buildGradeProfiles(roads,{elevation:e,paths});
const pieces=buildRoadSurfaces(roads,e,{profiles,step:5,paths,controls}).nearby(1624,-614,100),road=prepareGroundIndex(mergeSurfaceTriangles(pieces));
const mesh=vertices=>prepareGroundIndex({vertices,indices:Uint32Array.from({length:vertices.length/3},(_,i)=>i)}),H=(m,x,z)=>meshHeightNear([m],x,z,e(x,z),4);
test('525 source-backed public paving physically joins actual threshold and mapped walk, lower 537 boundary preserved',()=>{
 const before=road.vertices.slice(),sourceGrid=read('../docs/atlanta-525-edgewood-approach-metrics.json');
 const i=(1632-sourceGrid.x0)/2,j=(-611-sourceGrid.z0)/2;
 assert.equal(sourceGrid.elevations[j][i],317.68);
 assert.ok(EDGEWOOD_525_SITE_GROUND.containsPoint(1628,-613));
 assert.equal(EDGEWOOD_525_SITE_GROUND.containsPoint(1632,-613),false);
 assert.equal(edgewood525Grade(1632,-613),null);
 assert.equal(EDGEWOOD_525_SITE_GROUND.fineGroundAt(()=>-10,1632,-613),-10);
 for(const c of [{cx:1624,cz:-614,radius:100,spacing:10,offset:.85},{cx:1627,cz:-614,radius:108,spacing:12,offset:.75}]){
  const a=createAdaptiveGround({...c,baseGroundAt:(x,z)=>e(x,z)-c.offset,siteGrids:[EDGEWOOD_525_SITE_GROUND],roadSurfaceAt:(x,z,y)=>meshHeightNear([road],x,z,y,1.5)});
  const p=buildAtlantaPavements(pieces,paths,e,{groundAt:a.groundAt}),land=prepareGroundIndex(createPavementTerrainClipper(p)(adaptiveGroundMesh(a))),pav=prepareGroundIndex(p.physical),concrete=mesh(p.concreteWalkway);
  assert.ok(p.stats.edgewood525FrontageTriangles>200);
  let count=0,thresholdMax=0,maxSource=0,minCover=Infinity,maxStep=0;
  for(let x=1617;x<1631.25;x+=.2){
   const wall=-611.01+(-611.15+611.01)*(x-1616.41)/(1631.5-1616.41),threshold=H(pav,x,wall-.03);
   assert.ok(Number.isFinite(threshold),JSON.stringify({x,wall,c}));
   thresholdMax=Math.max(thresholdMax,Math.abs(threshold-EDGEWOOD_525_DATUM));
   let last=null;
   for(let z=-619.5;z<wall-.04;z+=.1){
    const h=H(pav,x,z),g=H(land,x,z),s=edgewood525Grade(x,z);
    assert.ok(Number.isFinite(h),JSON.stringify({x,z,c}));
    if(g!=null){minCover=Math.min(minCover,h-g);assert.ok(h>=g-.018,JSON.stringify({x,z,h,g,c}));}
    if(z>-616&&s!=null)maxSource=Math.max(maxSource,Math.abs(h-s));
    if(last!=null)maxStep=Math.max(maxStep,Math.abs(h-last));last=h;count++;
   }
  }
  let lateral=0,maxLat=0;for(let z=-617.5;z<-612;z+=.15){let last=null;for(let x=1616.6;x<1631.2;x+=.1){const h=H(pav,x,z);assert.ok(Number.isFinite(h),JSON.stringify({x,z,c}));if(last!=null)maxLat=Math.max(maxLat,Math.abs(h-last));last=h;lateral++;}}
  console.log('525 public exterior physical',c.spacing,{count,lateral,thresholdMax,maxSource,minCover,maxStep,maxLat,triangles:p.stats.edgewood525FrontageTriangles});
  assert.ok(count>5500&&lateral>5000&&thresholdMax<.10&&maxSource<.20&&maxStep<.10&&maxLat<.10);
  for(const [x,z] of [[1619,-615],[1624,-614],[1629,-613]])assert.ok(H(concrete,x,z)!=null);
 }
 assert.deepEqual(road.vertices,before);
});

test('street-side shared walk uses bounded measured low grade, not raised neighbor terrace',()=>{
 for(const [x,z] of [[1632,-621],[1633,-621],[1634,-620]]){const q=edgewood525WalkTarget(x,z);assert.ok(q&&q.h>16.65&&q.h<17.05&&q.w>0);assert.ok(EDGEWOOD_525_SITE_GROUND.containsPoint(x,z));}
 for(const [x,z] of [[1636,-621],[1632,-618.9],[1634,-613],[1632,-611]]){assert.equal(edgewood525WalkTarget(x,z),null);assert.equal(EDGEWOOD_525_SITE_GROUND.containsPoint(x,z),false);}
 const q=edgewood525WalkTarget(1632,-621),g=EDGEWOOD_525_SITE_GROUND.fineGroundAt(()=>17.2,1632,-621);assert.ok(Math.abs(g-(17.2+(q.h-.055-17.2)*q.w))<1e-9);
});
