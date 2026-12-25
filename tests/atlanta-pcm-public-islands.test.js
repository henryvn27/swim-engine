import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PCM_PLANTED_BEDS,insetPcmBed} from '../src/atlanta-pcm-public-islands.js';
import {buildAtlantaDistrict} from '../src/atlanta-district.js';
import {prepareGroundIndex,meshHeightNear} from '../src/atlanta-physical-region.js';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const inside=(x,z,r)=>r.reduce((p,a,i)=>{const b=r[(i+1)%r.length];return ((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])?!p:p;},false);
const mesh=a=>prepareGroundIndex({vertices:a,indices:Uint32Array.from({length:a.length/3},(_,i)=>i)});
test('three source-aligned narrow planting beds retain shape and mitered curb inset',()=>{
 assert.equal(PCM_PLANTED_BEDS.length,3);
 for(const r of PCM_PLANTED_BEDS){
  const inner=insetPcmBed(r);
  const w=Math.max(...r.map(p=>p[0]))-Math.min(...r.map(p=>p[0])),l=Math.max(...r.map(p=>p[1]))-Math.min(...r.map(p=>p[1]));
  assert.ok(w>3&&w<5.1&&l>25&&l<29);
  assert.ok(inner.every(p=>inside(...p,r)));
 }
});
test('actual PCM source island mesh is draped, preserves road and mapped paths, and has bounded geometry',()=>{
 const fixture=read('./fixtures/atlanta-pcm-site.json'),terrain=read('../public/atlanta-data/terrain.json');
 const d=buildAtlantaDistrict({...fixture,terrain,cx:1995.3,cz:-2518.38,radius:220});
 const p=mesh(d.sidewalks.pcmPlant),c=mesh(d.sidewalks.pcmBedCurb),r=d.roadGround,l=d.lots;
 assert.ok(p.indices.length>900&&c.indices.length>180);
 assert.ok((p.indices.length+c.indices.length)/3<6000);
 const h=(m,x,z,y)=>meshHeightNear([m],x,z,y,5),stats=[];
 for(const ring of PCM_PLANTED_BEDS){
  let count=0,covered=0,roadOverlap=0,lotOverlap=0,maxRaise=-Infinity;
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
  for(let x=Math.min(...xs)+.026;x<Math.max(...xs);x+=.10)for(let z=Math.min(...zs)+.026;z<Math.max(...zs);z+=.10){
   if(!inside(x,z,ring))continue;
   count++;const y=d.terrainAt(x,z),v=Math.max(h(p,x,z,y)??-100,h(c,x,z,y)??-100);
   if(v===-100)continue;covered++;
   const g=h(d.land,x,z,y);assert.ok(Number.isFinite(g));assert.ok(v>=g-.005);maxRaise=Math.max(maxRaise,v-g);
   if(h(r,x,z,y)!=null&&[[.002,0],[-.002,0],[0,.002],[0,-.002]].every(([dx,dz])=>h(r,x+dx,z+dz,y)!=null))roadOverlap++;
   if(h(l,x,z,y)!=null&&[[.002,0],[-.002,0],[0,.002],[0,-.002]].every(([dx,dz])=>h(l,x+dx,z+dz,y)!=null))lotOverlap++;
  }
  assert.ok(covered/count>.84,JSON.stringify({covered,count}));assert.ok(maxRaise<.36,JSON.stringify({maxRaise}));assert.equal(roadOverlap,0);assert.equal(lotOverlap,0);stats.push({count,covered,maxRaise,roadOverlap,lotOverlap});
 }
 console.log('source-matched PCM planting',stats);
 assert.deepEqual(fixture.roads,read('./fixtures/atlanta-pcm-site.json').roads);
 const other=buildAtlantaDistrict({...fixture,terrain,cx:1790,cz:-2660,radius:50});
 assert.equal(other.sidewalks.pcmPlant.length,0);
});

test('source tip connections fill missing paving without overlapping roads or mapped lots',async()=>{
 const {PCM_BED_TIP_PAVING}=await import('../src/atlanta-pcm-public-islands.js');
 const fixture=read('./fixtures/atlanta-pcm-site.json'),d=buildAtlantaDistrict({...fixture,terrain:read('../public/atlanta-data/terrain.json'),cx:1995.3,cz:-2518.38,radius:220});
 const h=(m,x,z,y)=>meshHeightNear([m],x,z,y,5),all=prepareGroundIndex(d.sidewalks.physical);
 const tips=[mesh(d.sidewalks.pcmTipAsphalt),mesh(d.sidewalks.pcmTipConcrete)];
 for(const [i,{ring}] of PCM_BED_TIP_PAVING.entries()){
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);let n=0,filled=0,missing=0,overlap=0,hidden=0,edge=0,maxEdge=0;
  for(let x=Math.min(...xs)+.026;x<Math.max(...xs);x+=.10)for(let z=Math.min(...zs)+.026;z<Math.max(...zs);z+=.10){
   if(!inside(x,z,ring))continue;n++;const y=d.terrainAt(x,z),p=h(tips[i],x,z,y),r=h(d.roadGround,x,z,y),l=h(d.lots,x,z,y);
   if(p==null){if(r==null&&l==null&&h(all,x,z,y)==null)missing++;continue;}filled++;
   if(r!=null||l!=null)overlap++;if(h(d.land,x,z,y)>p+.01)hidden++;
   for(const [dx,dz] of [[.025,0],[-.025,0],[0,.025],[0,-.025]]){const rr=h(d.roadGround,x+dx,z+dz,y);if(rr!=null){edge++;maxEdge=Math.max(maxEdge,Math.abs(p-rr));}}
  }
  assert.ok(filled>4000,JSON.stringify({filled}));assert.equal(missing,0);assert.equal(overlap,0);assert.equal(hidden,0);assert.ok(edge>0&&maxEdge<.015,JSON.stringify({edge,maxEdge}));
  console.log('PCM source tip',i,{n,filled,missing,overlap,hidden,edge,maxEdge});
 }
});

test('actual oval lot raised island geometry preserves original lot and road support, clips the eastern travel overlap, and supports observed shrubs',async()=>{
 const {PCM_OVAL_BEDS}=await import('../src/atlanta-pcm-public-islands.js'),{buildPcmOvalLandscape,planPcmShrubs}=await import('../src/atlanta-pcm-oval-landscape.js');
 const fixture=read('./fixtures/atlanta-pcm-site.json'),d=buildAtlantaDistrict({...fixture,terrain:read('../public/atlanta-data/terrain.json'),cx:1995.3,cz:-2518.38,radius:220});
 const base=d.lots.vertices.slice(),road=d.roadGround.vertices.slice(),oval=d.sidewalks.pcmOvalLandscape;
 const p=prepareGroundIndex(oval.plant),c=prepareGroundIndex(oval.curb),h=(m,x,z,y)=>meshHeightNear([m],x,z,y,5);
 assert.ok(d.ground.includes(oval.plant)&&d.ground.includes(oval.curb));assert.ok((p.indices.length+c.indices.length)/3<5000);
 for(const [i,ring] of PCM_OVAL_BEDS.entries()){
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);let n=0,covered=0,blocked=0,maxRaise=0;
  for(let x=Math.min(...xs)+.026;x<Math.max(...xs);x+=.1)for(let z=Math.min(...zs)+.026;z<Math.max(...zs);z+=.1){
   if(!inside(x,z,ring))continue;n++;const y=d.terrainAt(x,z),r=h(d.roadGround,x,z,y),l=h(d.lots,x,z,y),v=Math.max(h(p,x,z,y)??-100,h(c,x,z,y)??-100);assert.ok(Number.isFinite(l));
   if(r!=null){blocked++;assert.equal(v,-100);continue;}assert.ok(v>-100);covered++;assert.ok(v>=l-.002);assert.ok(v>=h(d.land,x,z,y)-.005);maxRaise=Math.max(maxRaise,v-l);
  }
  assert.equal(covered+blocked,n);if(i===0)assert.equal(blocked,0);else assert.ok(blocked>150);assert.ok(maxRaise<.16);
  console.log('PCM oval source',i,{n,covered,blocked,maxRaise});
 }
 const repeat=buildPcmOvalLandscape(d.lots,d.pieces,d.terrainAt,d.cx,d.cz,d.radius);
 assert.deepEqual(repeat.plant.vertices,oval.plant.vertices);assert.deepEqual(repeat.curb.vertices,oval.curb.vertices);assert.deepEqual(d.lots.vertices,base);assert.deepEqual(d.roadGround.vertices,road);
 const shrubs=planPcmShrubs(d.sidewalks.pcmPlant,oval,d.terrainAt);assert.equal(shrubs.length,25);assert.deepEqual(shrubs,planPcmShrubs(d.sidewalks.pcmPlant,oval,d.terrainAt));assert.ok(shrubs.every(q=>q.height<1&&q.radius>0));
});

test('west terrace and source mouth ties use continuous measured ground, keep lower service road/lot intact',async()=>{
 const {PCM_WEST_TERRACE_BANDS,PCM_MOUTH_TIES}=await import('../src/atlanta-pcm-public-islands.js'),{pcmWestTerraceGround}=await import('../src/atlanta-pcm-site.js');
 const fixture=read('./fixtures/atlanta-pcm-site.json'),d=buildAtlantaDistrict({...fixture,terrain:read('../public/atlanta-data/terrain.json'),cx:1995.3,cz:-2518.38,radius:220});
 const h=(m,x,z,y)=>meshHeightNear([m],x,z,y,5),all=prepareGroundIndex(d.sidewalks.physical),terr=[mesh(d.sidewalks.pcmTerraceLawn),mesh(d.sidewalks.pcmTerraceConcrete)],mouth=mesh(d.sidewalks.pcmMouthConcrete);
 assert.ok(pcmWestTerraceGround(1962,-2540)?.w>0);assert.equal(pcmWestTerraceGround(1962,-2528),null);
 assert.equal(PCM_WEST_TERRACE_BANDS.filter(q=>q.material==='lawn').length,3);
 const f=d.sidewalks.pcmTerraceFaces;assert.ok(f.length>500&&f.length<15000);
 for(let p=0;p<f.length;p+=18){assert.ok(Math.abs(f[p+1]-f[p+7]-.10)<.00001);assert.ok(Math.abs(f[p+4]-f[p+16]-.10)<.00001);}

 let total=0,filled=0,maxDelta=0;
 for(const [i,{material,ring}] of [...PCM_WEST_TERRACE_BANDS,...PCM_MOUTH_TIES].entries()){
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]),m=i<7?terr[material==='lawn'?0:1]:mouth;
  for(let x=Math.min(...xs)+.026;x<Math.max(...xs);x+=.10)for(let z=Math.min(...zs)+.026;z<Math.max(...zs);z+=.10){
   if(!inside(x,z,ring))continue;total++;const y=d.terrainAt(x,z),g=h(d.land,x,z,y),r=h(d.roadGround,x,z,y),l=h(d.lots,x,z,y),p=h(m,x,z,y);
   if(p==null){assert.ok(r!=null||l!=null||h(all,x,z,y)!=null);continue;}filled++;
   assert.equal(r,null);assert.equal(l,null);assert.ok(p>=g-.01);maxDelta=Math.max(maxDelta,Math.abs(p-g));
  }
 }
 assert.ok(total>39000&&filled>25000);assert.ok(maxDelta<.17,JSON.stringify({maxDelta}));
 // Adjacent lawn/concrete surfaces maintain nominal bounded curb faces only.
 let seams=0,maxSeam=0;
 for(let i=0;i<PCM_WEST_TERRACE_BANDS.length-1;i++){
  const a=PCM_WEST_TERRACE_BANDS[i].ring[3],b=PCM_WEST_TERRACE_BANDS[i].ring[2];
  for(let j=1;j<50;j++){const t=j/50,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t,y=d.terrainAt(x,z),u=h(terr[0],x,z-.025,y)??h(terr[1],x,z-.025,y),v=h(terr[0],x,z+.025,y)??h(terr[1],x,z+.025,y);if(u==null||v==null)continue;seams++;maxSeam=Math.max(maxSeam,Math.abs(u-v));}
 }
 assert.ok(seams>180&&maxSeam>.08&&maxSeam<.13,JSON.stringify({seams,maxSeam}));
 // The lower passage remains on actual road mesh and below the terrace.
 const U=[1964,-2540],L=[1964,-2527.8],upper=h(terr[0],...U,d.terrainAt(...U))??h(terr[1],...U,d.terrainAt(...U)),lower=h(d.roadGround,...L,d.terrainAt(...L));
 assert.ok(Number.isFinite(upper)&&Number.isFinite(lower)&&upper-lower>1.5,JSON.stringify({upper,lower}));
 console.log('west upper source terrace and mouth',{total,filled,maxDelta,seams,maxSeam,upper,lower});
});
test('visible oval line fragments are on the exact original lot, not raised islands or roadway',async()=>{
 const {pcmOvalParkingPaint}=await import('../src/atlanta-pcm-oval-paint.js'),fixture=read('./fixtures/atlanta-pcm-site.json'),d=buildAtlantaDistrict({...fixture,terrain:read('../public/atlanta-data/terrain.json'),cx:1995.3,cz:-2518.38,radius:220});
 const oval=d.sidewalks.pcmOvalLandscape,paint=pcmOvalParkingPaint(d.lots,oval,d.terrainAt,d.pieces);
 assert.equal(paint.fragmentsRendered,16);assert.ok(paint.skipped>0&&paint.vertices.length>6000);
 assert.deepEqual(paint,pcmOvalParkingPaint(d.lots,oval,d.terrainAt,d.pieces));
 const island=[oval.plant,oval.curb].map(m=>prepareGroundIndex(m,4));
 for(let i=0;i<paint.vertices.length;i+=3){const [x,y,z]=paint.vertices.slice(i,i+3),base=meshHeightNear([d.lots],x,z,y,2);
  assert.ok(Number.isFinite(base)&&Math.abs(y-base-.022)<1e-5);assert.equal(meshHeightNear(island,x,z,y,.22),null);assert.equal(meshHeightNear([d.roadGround],x,z,y,2),null);}
});
test('original foliage and soil texture are deterministic, bounded and contain detail rather than flat bubbles',async()=>{
 const {pcmSurfacePixels}=await import('../src/atlanta-pcm-material.js'),{treeCrownGeometry}=await import('../src/atlanta-tree-models.js');
 for(const kind of ['mulch','warm']){const a=pcmSurfacePixels(kind,64);assert.deepEqual(a,pcmSurfacePixels(kind,64));assert.equal(a.length,64*64*4);assert.ok(new Set(Array.from(a)).size>10);}
 const g=treeCrownGeometry('oak',true);assert.ok(g.attributes.uv.count===g.attributes.position.count&&g.attributes.position.count/3<600);
 g.dispose();
});

test('public terrace fore-edge stays on measured terrain, excludes road and lot, and supports visible hedge masses',async()=>{
 const {PCM_WEST_FORE_EDGE}=await import('../src/atlanta-pcm-public-islands.js'),{planPcmTerraceHedge}=await import('../src/atlanta-pcm-oval-landscape.js');
 const fixture=read('./fixtures/atlanta-pcm-site.json'),d=buildAtlantaDistrict({...fixture,terrain:read('../public/atlanta-data/terrain.json'),cx:1995.3,cz:-2518.38,radius:220});
 const h=(m,x,z,y)=>meshHeightNear([m],x,z,y,5),all=prepareGroundIndex(d.sidewalks.physical),surfaces=[mesh(d.sidewalks.pcmTerraceHedge),mesh(d.sidewalks.pcmTerraceLower)];
 for(const [i,{ring}] of PCM_WEST_FORE_EDGE.entries()){
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);let count=0,filled=0,maxDelta=0,roadPairs=0,maxRoadGap=0;
  for(let x=Math.min(...xs)+.026;x<Math.max(...xs);x+=.10)for(let z=Math.min(...zs)+.026;z<Math.max(...zs);z+=.10){
   if(!inside(x,z,ring))continue;count++;const y=d.terrainAt(x,z),g=h(d.land,x,z,y),r=h(d.roadGround,x,z,y),l=h(d.lots,x,z,y),p=h(surfaces[i],x,z,y);
   if(p==null){assert.ok(r!=null||l!=null||h(all,x,z,y)!=null);continue;}
   filled++;assert.ok(r==null||Math.abs(r-p)<.003,JSON.stringify({i,x,z,p,g,r,l}));assert.equal(l,null,JSON.stringify({i,x,z,p,g,r,l}));if(i===0){assert.ok(p>=g-.012,JSON.stringify({x,z,p,g}));maxDelta=Math.max(maxDelta,Math.abs(p-g));}else {assert.equal(g,null,JSON.stringify({x,z,p,g}));for(const [dx,dz] of [[.025,0],[-.025,0],[0,.025],[0,-.025]]){const q=h(d.roadGround,x+dx,z+dz,y);if(q!=null){roadPairs++;maxRoadGap=Math.max(maxRoadGap,Math.abs(p-q));}}}
  }
  assert.ok(count>3000&&filled>2000);assert.ok(maxDelta<(i===0?.14:.75),JSON.stringify({i,maxDelta}));
  if(i===1)assert.ok(roadPairs>=40&&maxRoadGap<.012,JSON.stringify({roadPairs,maxRoadGap}));
  console.log('terrace fore-edge',{i,count,filled,maxDelta,roadPairs,maxRoadGap});
 }
 const shrubs=planPcmTerraceHedge(d.sidewalks.pcmTerraceHedge,d.terrainAt);
 assert.ok(shrubs.length>=12&&shrubs.length<=24,JSON.stringify(shrubs));assert.deepEqual(shrubs,planPcmTerraceHedge(d.sidewalks.pcmTerraceHedge,d.terrainAt));
 for(const {x,y,z,radius} of shrubs)for(let i=0;i<8;i++){const t=i*Math.PI/4,a=x+radius*Math.cos(t),b=z+radius*Math.sin(t);assert.ok(meshHeightNear([surfaces[0]],a,b,y,.7)!=null);assert.equal(h(d.roadGround,a,b,y),null);assert.equal(h(d.lots,a,b,y),null);}
 console.log('source hedge mass segments',shrubs.length);
});

test('lower apron shares a single measured-cross-grade plane and actual continuous lower roadway',async()=>{
 const {pcmLowerApronGrade,PCM_LOWER_APRON_CROSS_SLOPE,PCM_LOWER_APRON_SOURCE_ROWS}=await import('../src/atlanta-pcm-apron-grade.js');
 const fixture=read('./fixtures/atlanta-pcm-site.json'),d=buildAtlantaDistrict({...fixture,terrain:read('../public/atlanta-data/terrain.json'),cx:1995.3,cz:-2518.38,radius:220});
 const grade=pcmLowerApronGrade(d.pieces),v=d.sidewalks.pcmTerraceLower;assert.ok(grade&&v.length>1000);
 assert.equal(PCM_LOWER_APRON_SOURCE_ROWS.length,20);assert.ok(Math.abs(PCM_LOWER_APRON_CROSS_SLOPE-.0025)<1e-8);
 let maxVertexResidual=0,maxSlope=0,minSlope=Infinity,maxLong=-Infinity,minLong=Infinity,maxCross=-Infinity,minCross=Infinity,n=0;
 for(let i=0;i<v.length;i+=9){
  const [ax,ay,az,bx,by,bz,cx,cy,cz]=v.slice(i,i+9),dx=bx-ax,dz=bz-az,ex=cx-ax,ez=cz-az,det=dx*ez-dz*ex;
  maxVertexResidual=Math.max(maxVertexResidual,...[[ax,ay,az],[bx,by,bz],[cx,cy,cz]].map(([x,y,z])=>Math.abs(y-grade(x,z))));
  if(Math.abs(det)<.02)continue;
  const gx=((by-ay)*ez-(cy-ay)*dz)/det,gz=(dx*(cy-ay)-ex*(by-ay))/det,slope=Math.hypot(gx,gz);
  n++;maxSlope=Math.max(maxSlope,slope);minSlope=Math.min(minSlope,slope);
  maxLong=Math.max(maxLong,gx);minLong=Math.min(minLong,gx);maxCross=Math.max(maxCross,gz);minCross=Math.min(minCross,gz);
 }
 const residuals=PCM_LOWER_APRON_SOURCE_ROWS.map(([x,z,y])=>Math.abs(grade(x,z)-(y-300))).filter(Number.isFinite);
 assert.ok(n>900&&maxVertexResidual<.0001&&maxSlope<.10&&maxSlope-minSlope<.003,JSON.stringify({n,maxVertexResidual,maxSlope,minSlope}));
 assert.ok(maxLong-minLong<.003&&maxCross-minCross<.003,JSON.stringify({minLong,maxLong,minCross,maxCross}));
 assert.ok(Math.max(...residuals)<.55,JSON.stringify(residuals));
 console.log('exact lower apron whole-plane slope',{n,maxVertexResidual,minSlope,maxSlope,minLong,maxLong,minCross,maxCross,sourceCount:residuals.length,sourceMean:residuals.reduce((a,b)=>a+b,0)/residuals.length,sourceMax:Math.max(...residuals)});
});

test('actual clipped apron terrain wall faces the exposed lower side without sky holes',async()=>{
 const THREE=await import('three'),{pcmLowerApronGrade}=await import('../src/atlanta-pcm-apron-grade.js'),{PCM_WEST_FORE_EDGE}=await import('../src/atlanta-pcm-public-islands.js');
 const fixture=read('./fixtures/atlanta-pcm-site.json'),d=buildAtlantaDistrict({...fixture,terrain:read('../public/atlanta-data/terrain.json'),cx:1995.3,cz:-2518.38,radius:220}),grade=pcmLowerApronGrade(d.pieces);
 const {integratePcmTurfVisual}=await import('../src/atlanta-pcm-turf-mesh.js'),{createAdaptiveGround,adaptiveGroundMesh}=await import('../src/atlanta-site-ground.js'),{PCM_SITE_GROUND}=await import('../src/atlanta-pcm-site.js'),{integratePcmTerraceLowerGround}=await import('../src/atlanta-pavement.js');
 // Re-create the actual former coarse grade, excluding only the newly
 // modeled slope so this regression still exercises the original hole.
 const raw=adaptiveGroundMesh(createAdaptiveGround({baseGroundAt:(x,z)=>(d.terrainAt(x,z)??-20)-.85,cx:d.cx,cz:d.cz,radius:d.radius,spacing:10,siteGrids:[PCM_SITE_GROUND],roadSurfaceAt:(x,z,y)=>meshHeightNear([d.roadGround],x,z,y,1.5)}));
 const pavement={...d.sidewalks,pcmTerraceSlope:[]},oldLand=integratePcmTerraceLowerGround(raw,pavement);
 const [a,b]=PCM_WEST_FORE_EDGE[1].ring,z=a[1],land=prepareGroundIndex(oldLand),visual=integratePcmTurfVisual(oldLand,pavement),g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.BufferAttribute(visual.vertices,3));g.setIndex(new THREE.BufferAttribute(visual.indices,1));g.computeVertexNormals();
 const front=new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.FrontSide})),both=new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));front.updateMatrixWorld();both.updateMatrixWorld();
 const stats={higherTerrain:0,higherApron:0,frontHits:0,doubleHits:0};
 for(let x=a[0]+.1;x<b[0]-.1;x+=.15){
  const y=grade(x,z),outside=meshHeightNear([land],x,z-.05,y,5);if(outside==null||Math.abs(outside-y)<.03)continue;
  const lower=outside>y?1:-1,center=y+(outside-y)*.5,r=new THREE.Raycaster(new THREE.Vector3(x,center,z+lower*.10),new THREE.Vector3(0,0,-lower),0,.20);
  stats[lower>0?'higherTerrain':'higherApron']++;if(r.intersectObject(front,false).length)stats.frontHits++;if(r.intersectObject(both,false).length)stats.doubleHits++;
 }
 const n=stats.higherTerrain+stats.higherApron;assert.ok(stats.higherTerrain>=60&&stats.higherApron>=20,JSON.stringify(stats));
 assert.equal(stats.doubleHits,n,JSON.stringify(stats));assert.equal(stats.frontHits,n,JSON.stringify(stats));
 g.dispose();front.material.dispose();both.material.dispose();console.log('actual visible grade-interface rays',stats);
});


test('observed fore-edge grass grade joins the physical hedge and paved apron without a cliff or buried turf',async()=>{
 const {PCM_WEST_SLOPE_RING}=await import('../src/atlanta-pcm-public-islands.js'),{integratePcmTurfVisual}=await import('../src/atlanta-pcm-turf-mesh.js');
 const fixture=read('./fixtures/atlanta-pcm-site.json'),d=buildAtlantaDistrict({...fixture,terrain:read('../public/atlanta-data/terrain.json'),cx:1995.3,cz:-2518.38,radius:220});
 const h=(m,x,z,y)=>meshHeightNear([m],x,z,y,5),land=prepareGroundIndex(d.land),slope=mesh(d.sidewalks.pcmTerraceSlope),hedge=mesh(d.sidewalks.pcmTerraceHedge),lower=mesh(d.sidewalks.pcmTerraceLower),visual=prepareGroundIndex(integratePcmTurfVisual(d.land,d.sidewalks)),ring=PCM_WEST_SLOPE_RING;
 const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);let count=0,maxVisual=0,gap=0,overlap=0;
 for(let x=Math.min(...xs)+.026;x<Math.max(...xs);x+=.10)for(let z=Math.min(...zs)+.026;z<Math.max(...zs);z+=.10){if(!inside(x,z,ring))continue;count++;const y=d.terrainAt(x,z),v=h(slope,x,z,y),r=h(d.roadGround,x,z,y),l=h(d.lots,x,z,y);if(v==null){gap++;continue;}if(r!=null||l!=null||h(land,x,z,v)!=null)overlap++;maxVisual=Math.max(maxVisual,Math.abs(h(visual,x,z,v)-v));}
 assert.ok(count>5200&&gap===0&&overlap===0&&maxVisual<.002,JSON.stringify({count,gap,overlap,maxVisual}));
 let lowerSeams=0,upperSeams=0,maxLower=0,maxUpper=0,maxStep=0,maxRise=0,badMonotone=0;
 const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
 for(let i=1;i<64;i++){const u=i/64,a=mix(ring[0],ring[1],u),b=mix(ring[3],ring[2],u),y=d.terrainAt(...a),lo=h(lower,b[0],b[1]+.025,y),slo=h(slope,b[0],b[1]-.025,y),hi=h(hedge,a[0],a[1]-.025,y),shi=h(slope,a[0],a[1]+.025,y);
  if(lo!=null&&slo!=null){lowerSeams++;maxLower=Math.max(maxLower,Math.abs(lo-slo));}
  if(hi!=null&&shi!=null){upperSeams++;maxUpper=Math.max(maxUpper,Math.abs(hi-shi));}
  let prior=null;for(let j=1;j<100;j++){const q=mix(a,b,j/100),v=h(slope,...q,y);if(v==null)continue;if(prior!=null){maxStep=Math.max(maxStep,Math.abs(v-prior));maxRise=Math.max(maxRise,v-prior);if(u>.08&&u<.92&&hi>lo+.1&&v-prior>.012)badMonotone++;}prior=v;}
 }
 assert.ok(lowerSeams>=60&&upperSeams>=60&&maxLower<.02&&maxUpper<.045&&badMonotone===0,JSON.stringify({lowerSeams,upperSeams,maxLower,maxUpper,maxStep,maxRise,badMonotone}));
 console.log('continuous source grass slope',{count,gap,overlap,maxVisual,lowerSeams,upperSeams,maxLower,maxUpper,maxStep,maxRise,badMonotone});
});
