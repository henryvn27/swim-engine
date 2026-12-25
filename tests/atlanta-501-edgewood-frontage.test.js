import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildRoadSurfaces,buildGradeProfiles,mergeSurfaceTriangles} from '../src/atlanta-road-network.js';
import {elevationSampler} from '../src/atlanta-terrain.js';
import {siteAdjustedElevation} from '../src/atlanta-site-grades.js';
import {createAdaptiveGround,adaptiveGroundMesh} from '../src/atlanta-site-ground.js';
import {prepareGroundIndex,meshHeightNear} from '../src/atlanta-physical-region.js';
import {buildAtlantaPavements,createPavementTerrainClipper} from '../src/atlanta-pavement.js';
import {CAFE_SITE_GROUND,CAFE_FRONTAGE_DATUM,CAFE_FRONTAGE_CORNERS,cafeFrontageGrade} from '../src/atlanta-edgewood-cafe-frontage.js';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const {roads,paths,controls}=read('./fixtures/atlanta-501-edgewood-frontage.json');
const e=siteAdjustedElevation(elevationSampler(read('../public/atlanta-data/terrain.json'),300)),profiles=buildGradeProfiles(roads,{elevation:e,paths});
const pieces=buildRoadSurfaces(roads,e,{profiles,step:5,paths,controls}).nearby(1550,-611,100),road=prepareGroundIndex(mergeSurfaceTriangles(pieces));
const mesh=vertices=>prepareGroundIndex({vertices,indices:Uint32Array.from({length:vertices.length/3},(_,i)=>i)});
const H=(m,x,z)=>meshHeightNear([m],x,z,e(x,z),4);
test('501 plaza measured approach and threshold; land patch cannot affect west 489 or outside crop',()=>{
 const a=read('../docs/atlanta-501-edgewood-approach-metrics.json');
 assert.ok(a.sourcePointCount>900&&a.coverage>.8);
 assert.equal(cafeFrontageGrade(1538,-608),null);
 assert.ok(Number.isFinite(cafeFrontageGrade(1545.999,-608)));
 assert.equal(cafeFrontageGrade(1558,-608),null);
 assert.equal(CAFE_SITE_GROUND.fineGroundAt(()=>-10,1535.99,-611),-10);
 assert.equal(CAFE_SITE_GROUND.containsPoint(1537,-611),false);
 assert.equal(CAFE_SITE_GROUND.containsPoint(1544,-611),true);
 assert.equal(CAFE_SITE_GROUND.fineGroundAt(()=>-10,1560.01,-611),-10);
 for(const x of [1548,1550,1552,1554]){
  const z=-600.88+(-603.59+600.88)*(x-1545.57)/9.61;
  assert.ok(Math.abs(cafeFrontageGrade(x,z)-CAFE_FRONTAGE_DATUM)<1e-6);
 }
});
test('501 public forecourt actual rendered/collider paving stays contiguous and preserves mapped road geometry',()=>{
 const before=road.vertices.slice();
 for(const c of [{cx:1550,cz:-611,radius:100,spacing:10,offset:.85},{cx:1554,cz:-612,radius:108,spacing:12,offset:.75}]){
  const a=createAdaptiveGround({...c,baseGroundAt:(x,z)=>e(x,z)-c.offset,siteGrids:[CAFE_SITE_GROUND],roadSurfaceAt:(x,z,y)=>meshHeightNear([road],x,z,y,1.5)});
  const p=buildAtlantaPavements(pieces,paths,e,{groundAt:a.groundAt}),land=prepareGroundIndex(createPavementTerrainClipper(p)(adaptiveGroundMesh(a))),pav=prepareGroundIndex(p.physical),concrete=mesh(p.concreteWalkway);
  assert.ok(p.stats.cafeFrontageTriangles>300);
  let count=0,thresholdMax=0,maxSource=0,minCover=Infinity,maximumStep=0;
  for(let x=1547;x<1554.8;x+=.2){
   const wall=-600.88+(-603.59+600.88)*(x-1545.57)/9.61;
   const threshold=H(pav,x,wall-.02);
   assert.ok(Number.isFinite(threshold),JSON.stringify({x,wall,c}));
   thresholdMax=Math.max(thresholdMax,Math.abs(threshold-CAFE_FRONTAGE_DATUM));
   let last=null;
   for(let z=-619;z<wall-.04;z+=.10){
    const h=H(pav,x,z),g=H(land,x,z),s=cafeFrontageGrade(x,z);
    assert.ok(Number.isFinite(h),JSON.stringify({x,z,c}));
    if(g!=null){minCover=Math.min(minCover,h-g);assert.ok(h>=g-.018,JSON.stringify({x,z,h,g,c}));}
    if(z>-615&&s!=null&&x<1553.4)maxSource=Math.max(maxSource,Math.abs(h-s));
    if(last!=null)maximumStep=Math.max(maximumStep,Math.abs(h-last));
    last=h;count++;
   }
  }
  let lateralCount=0,lateralMaxStep=0;
  // Trace the actual public Daniel-side approach across the corrected
  // diagonal, not only the previous rectangular internal grid.
  for(let z=-617;z<-604;z+=.2){
   const [a,,c]=CAFE_FRONTAGE_CORNERS,left=a[0]+(c[0]-a[0])*(z-a[1])/(c[1]-a[1]);let last=null;
   for(let x=left+.05;x<1553.2;x+=.10){
    const h=H(pav,x,z)??H(road,x,z),g=H(land,x,z);
    assert.ok(Number.isFinite(h),JSON.stringify({x,z,c,reason:'west source pavement absent'}));
    if(g!=null)assert.ok(h>=g-.018,JSON.stringify({x,z,h,g}));
    if(last!=null)lateralMaxStep=Math.max(lateralMaxStep,Math.abs(h-last));
    last=h;lateralCount++;
   }
  }
  assert.ok(lateralCount>6000&&lateralMaxStep<.11,JSON.stringify({lateralCount,lateralMaxStep,c}));
  console.log('501 actual geometry',c.spacing,{count,thresholdMax,maxSource,minCover,maximumStep,lateralCount,lateralMaxStep,triangles:p.stats.cafeFrontageTriangles});
  assert.ok(count>5500&&thresholdMax<.14&&maxSource<.21&&maximumStep<.06);
  for(const [x,z] of [[1548,-613],[1550,-609],[1552,-605]])assert.ok(H(concrete,x,z)!=null);
 }
 assert.deepEqual(road.vertices,before);
 assert.deepEqual(roads,read('./fixtures/atlanta-501-edgewood-frontage.json').roads);
});

// The earlier v2 browser corner had sky-blue holes under the clipped
// apron. These are its exact 13 raster ray witnesses, ten empty before.
// Exercise the renderer's actual front-sided materials and emitted meshes,
// not a synthetic double-sided plane or an underside mask.
test('501 street-eye corner has physical front-face coverage at every actual sky-gap witness',async()=>{
 const THREE=await import('three'),{createAtlantaSceneBuilder}=await import('../src/atlanta-world-renderer.js');
 const terrain=read('../public/atlanta-data/terrain.json'),raw=elevationSampler(terrain,300),builder=createAtlantaSceneBuilder(e,color=>new THREE.MeshBasicMaterial({color,side:THREE.FrontSide}),raw,{siteGrid:terrain.hillGrid});
 const g=new THREE.Group(),cx=1556,cz=-592;
 builder.surfaceAndPaint({roads,paths,controls},g,cx,cz);g.add(builder.land(cx,cz));g.updateMatrixWorld(true);
 const camera=new THREE.PerspectiveCamera(55,1280/800,.1,5000);camera.position.set(1530,e(1530,-613)+1.7,-613);camera.lookAt(1556,e(1556,-592)+2.4,-592);camera.updateMatrixWorld(true);
 const ray=new THREE.Raycaster(),pixels=[[85,530],[180,516],[210,520],[260,510],[300,502],[350,497],[385,495],[420,491],[460,491],[500,491],[525,489],[330,505],[220,505]];
 let hits=0;try{
  for(const [x,y] of pixels){
   ray.setFromCamera(new THREE.Vector2(x/640-1,1-y/400),camera);
   const h=ray.intersectObject(g,true)[0];
   assert.ok(h&&h.distance<25&&h.point.x>=1542&&h.point.x<=1548&&h.point.z>=-613&&h.point.z<=-602&&h.point.y>=14.2&&h.point.y<=14.85,JSON.stringify({x,y,h:h?.point?.toArray()}));
   assert.ok(h.face.normal.y>.8,'real upstream-facing continuous paving surface');
   assert.equal(h.object.material.color.getHexString(),'c2bcaf');
   hits++;
  }
  // v3 opposite/front camera exposed a narrow green vertical trench
  // along the Daniel tie even after the earlier corner holes were fixed.
  camera.fov=45;camera.updateProjectionMatrix();camera.position.set(1549,e(1549,-619)+1.7,-619);camera.lookAt(1550,e(1550,-600)+2.1,-600);camera.updateMatrixWorld(true);
  for(const [x,y] of [[885,520],[895,525],[925,534],[950,538],[1000,546],[1030,554],[1060,560],[1080,564],[1100,570],[950,550],[930,522],[900,530]]){
   ray.setFromCamera(new THREE.Vector2(x/640-1,1-y/400),camera);
   const h=ray.intersectObject(g,true)[0];
   assert.ok(h&&h.distance<20&&h.point.x>=1543&&h.point.x<=1547&&h.point.z>=-607&&h.point.z<=-601&&h.face.normal.y>.8,JSON.stringify({x,y,h:h?.point?.toArray(),normal:h?.face?.normal?.toArray()}));
   assert.ok(['c2bcaf','b5b3a8'].includes(h.object.material.color.getHexString()),'source-supported concrete, not terrain closure wall');
   hits++;
  }
  // Exact alternate east street-eye witness. v4 clipped an entire
  // terrain triangle and four of these pixels escaped into sky even
  // with DoubleSide. All must hit the actual front-facing grade.
  camera.fov=55;camera.updateProjectionMatrix();camera.position.set(1561,e(1561,-625)+1.7,-625);camera.lookAt(1554,e(1554,-600)+2.1,-600);camera.updateMatrixWorld(true);
  for(const [x,y] of [[845,545],[846,546],[847,547],[848,548],[849,549],[850,550],[852,550],[846,550],[848,545],[850,545],[847,551],[842,548],[840,543],[800,511],[900,575],[700,480]]){
   ray.setFromCamera(new THREE.Vector2(x/640-1,1-y/400),camera);
   const h=ray.intersectObject(g,true)[0];
   assert.ok(h&&h.distance<25&&h.point.x>=1553&&h.point.x<=1556&&h.point.z>=-617&&h.point.z<=-605&&h.face.normal.y>.8,JSON.stringify({x,y,h:h?.point?.toArray(),normal:h?.face?.normal?.toArray()}));
   assert.ok(['869578','c2bcaf','b5b3a8'].includes(h.object.material.color.getHexString()),'ordinary measured terrain or concrete, not exposed vertical closure');
   hits++;
  }
 }finally{g.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});}
 assert.equal(hits,pixels.length+12+16);
});
test('a masked public site never shadows an independent overlapping site outside its actual source zone',()=>{
 const a={x0:0,z0:0,width:4,height:4,spacing:2,containsPoint:(x,z)=>x>=3,fineGroundAt:()=>3},b={x0:0,z0:0,width:4,height:4,spacing:2,fineGroundAt:()=>2};
 const one=createAdaptiveGround({baseGroundAt:()=>0,cx:3,cz:3,radius:6,siteGrids:[a]});
 const both=createAdaptiveGround({baseGroundAt:()=>0,cx:3,cz:3,radius:6,siteGrids:[a,b]});
 assert.equal(one.site(1,1),0);assert.equal(one.site(4,1),3);
 assert.equal(both.site(1,1),2);assert.equal(both.site(4,1),3);
});

test('café clipping preserves lower measured triangle region and removes only intersecting upper terrain',()=>{
 // Both actual planes cover the same projected area, with land rising
 // from y=14 to 15.4 across a 2m triangle and concrete fixed at 14.7.
 const land={vertices:new Float32Array([1553,14,-615,1555,15.4,-615,1553,14,-613]),indices:new Uint32Array([0,2,1])};
 const concreteWalkway=new Float32Array([1553,14.7,-615,1553,14.7,-613,1555,14.7,-615]);
 const cut=prepareGroundIndex(createPavementTerrainClipper({stats:{cafeFrontageTriangles:1},concreteWalkway})(land));
 const low=meshHeightNear([cut],1553.2,-614.8,14.2,2),high=meshHeightNear([cut],1554.5,-614.8,15,2);
 assert.ok(Math.abs(low-14.14)<.001,'actual lower land retained, not an invented underside');
 assert.equal(high,null,'only intersecting land removed from under paved surface');
});
