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
