import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildAtlantaPavements,sampleDistrictGround} from '../src/atlanta-pavement.js';
import {elevationSampler} from '../src/atlanta-terrain.js';
import {siteAdjustedElevation} from '../src/atlanta-site-grades.js';
import {meshHeightNear,prepareGroundIndex} from '../src/atlanta-physical-region.js';
import {mergeSurfaceTriangles} from '../src/atlanta-road-network.js';
const read=async path=>JSON.parse(await readFile(new URL(path,import.meta.url)));
const asMesh=v=>prepareGroundIndex({vertices:new Float32Array(v),indices:Uint32Array.from({length:v.length/3},(_,i)=>i)});

test('actual Angier Avenue mapped sidewalk follows rendered ground without moving the road or curb',async()=>{
 const f=await read('./fixtures/atlanta-angier-walks.json'),terrain=await read('../public/atlanta-data/terrain.json'),{x,z,r}=f.district;
 const e=siteAdjustedElevation(elevationSampler(terrain,300)),ground=sampleDistrictGround(e,x,z,r),road=prepareGroundIndex(mergeSurfaceTriangles(f.pieces));
 const oldRoad=JSON.stringify(f.pieces);
 const p=buildAtlantaPavements(f.pieces,f.paths,e,{groundAt:ground}),sidewalk=asMesh(p.sidewalk);
 assert.equal(JSON.stringify(f.pieces),oldRoad,'authoritative road geometry unchanged');
 let checked=0,buried=0,maxBurial=0;
 for(let i=0;i<p.sidewalk.length;i+=9)for(const [a,b,c] of [[.333,.333,.334],[.7,.15,.15],[.15,.7,.15],[.15,.15,.7]]){
  const xx=p.sidewalk[i]*a+p.sidewalk[i+3]*b+p.sidewalk[i+6]*c,yy=p.sidewalk[i+1]*a+p.sidewalk[i+4]*b+p.sidewalk[i+7]*c,zz=p.sidewalk[i+2]*a+p.sidewalk[i+5]*b+p.sidewalk[i+8]*c;
  if(Math.hypot(xx-f.witness.x,zz-f.witness.z)>20)continue;checked++;
  const delta=ground(xx,zz)-yy;if(delta>.01)buried++;maxBurial=Math.max(maxBurial,delta);
 }
 assert.ok(checked>100);assert.equal(buried,0,JSON.stringify({checked,buried,maxBurial}));
 // The original offending spot is still paved (not just deleted to hide it).
 const {x:xx,z:zz}=f.witness,h=meshHeightNear([sidewalk],xx,zz,ground(xx,zz),2);
 assert.ok(h!=null&&h>=ground(xx,zz)-.01,JSON.stringify({h,ground:ground(xx,zz)}));
 // No new raised pavement on the original road's interior.
 for(const piece of f.pieces)for(let i=0;i<piece.vertices.length;i+=9){
  const v=piece.vertices,xx=(v[i]+v[i+3]+v[i+6])/3,zz=(v[i+2]+v[i+5]+v[i+8])/3,yy=(v[i+1]+v[i+4]+v[i+7])/3;
  assert.ok(meshHeightNear([road],xx,zz,yy,.1)!=null);assert.equal(meshHeightNear([sidewalk],xx,zz,yy,2),null);
 }
 console.log('Angier actual sidewalk sample count',checked,'max burial',maxBurial,'m; original road unchanged');
});
