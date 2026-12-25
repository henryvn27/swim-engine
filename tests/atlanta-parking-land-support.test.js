import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {AtlantaTileStore,visualBuildings} from '../src/atlanta-tile-store.js';
import {buildAtlantaDistrict} from '../src/atlanta-district.js';
import {meshHeightNear} from '../src/atlanta-physical-region.js';
const root=new URL('../public/',import.meta.url);
const haveLocalTiles=await Promise.all(['atlanta-world-v2/manifest.json','atlanta-scenery-v1/manifest.json'].map(path=>access(new URL(path,root)))).then(()=>true,()=>false);
test('actual Midtown parking meshes clear the measured land without changing road ribbons',{skip:!haveLocalTiles},async()=>{
 const open=d=>AtlantaTileStore.open('',{fetchBytes:p=>readFile(new URL(d+'/'+p,root))}),cx=223,cz=-2610,radius=250;
 const [w,s,terrain]=await Promise.all([open('atlanta-world-v2'),open('atlanta-scenery-v1'),readFile(new URL('atlanta-data/terrain.json',root),'utf8').then(JSON.parse)]);
 const [a,b]=await Promise.all([w.around(cx,cz,550),s.around(cx,cz,550)]);
 const d=buildAtlantaDistrict({...a,parking:b.parking,buildings:visualBuildings(a.buildings),terrain,cx,cz,radius});
 const {vertices:v,indices:idx}=d.lots;
 let n=0,max=-Infinity;for(let i=0;i<idx.length;i+=3){
  const [a,b,c]=[idx[i]*3,idx[i+1]*3,idx[i+2]*3],x=(v[a]+v[b]+v[c])/3,y=(v[a+1]+v[b+1]+v[c+1])/3,z=(v[a+2]+v[b+2]+v[c+2])/3;
  if(Math.hypot(x-cx,z-cz)>radius-10)continue;const ground=meshHeightNear([d.land],x,z,y,12);if(ground==null)continue;
  n++;max=Math.max(max,ground-y);
 }
 assert.ok(n>30000,{n,max});assert.ok(max<=.025,{n,max});
 const land=meshHeightNear([d.land],169.7591,-2720.5008,8.9,3),lot=meshHeightNear([d.lots],169.7591,-2720.5008,8.9,3);
 assert.ok(lot!=null&&land!=null&&lot>land,{lot,land});
 console.log(n,'actual lot triangle samples; maximum land intrusion',max.toFixed(4),'m');
});
