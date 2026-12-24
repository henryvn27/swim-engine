import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {buildAtlantaDistrict} from '../src/atlanta-district.js';import {meshHeightNear} from '../src/atlanta-physical-region.js';import {hillServiceHeight} from '../src/atlanta-hill-service.js';
const load=p=>readFile(new URL(p,import.meta.url),'utf8').then(JSON.parse);
const [d,terrain,grid]=await Promise.all([load('./fixtures/atlanta-hill-public-site.json'),load('../public/atlanta-data/terrain.json'),load('../public/atlanta-data/hill-lidar-ground-v1.json')]);terrain.hillGrid=grid;
test('Power Plant Drive follows measured anchors, not the coarse dip or sparse-grid utility excavation; no terrain covers it',()=>{
 const q=buildAtlantaDistrict({...d,terrain,cx:-690,cz:-2710,radius:180});
 const pieces=q.pieces.filter(p=>p.hillMeasuredService);assert.ok(pieces.length>25);assert.ok(pieces.every(p=>p.way==='70866271'));assert.ok(q.hillService.maxCorrection>2);
 let count=0,max=0,above=0;for(const p of pieces){if(p.station<15||p.station+p.length>174)continue;
 for(let t=0.1;t<=.9;t+=.1){const v=p.vertices,mid=(a,b)=>[(v[a]+v[b])/2,(v[a+1]+v[b+1])/2,(v[a+2]+v[b+2])/2],a=mid(0,3),b=mid(6,15),[x,y,z]=a.map((n,i)=>n+(b[i]-n)*t);
  const expected=hillServiceHeight(p.station+t*p.length),h=meshHeightNear([q.roadGround],x,z,y,1),land=meshHeightNear([q.land],x,z,y,20);
  assert.notEqual(h,null);max=Math.max(max,Math.abs(h-expected));if(land!==null&&land>h+.005)above++;count++;
 }}
 assert.ok(max<.10,max);assert.equal(above,0);assert.ok(count>200);assert.ok(hillServiceHeight(140)>-3.2);
 console.log(count,'actual pavement center samples; max error',max.toFixed(3),'m; no terrain overlay.');
});
