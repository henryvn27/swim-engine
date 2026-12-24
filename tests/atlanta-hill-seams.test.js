import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {buildAtlantaDistrict} from '../src/atlanta-district.js';import {meshHeightNear} from '../src/atlanta-physical-region.js';
import {atStation,hillPathEndpointJoins,HILL_LAWN_CENTER} from '../src/atlanta-hill-paving.js';
const load=p=>readFile(new URL(p,import.meta.url),'utf8').then(JSON.parse);
const [d,terrain,grid]=await Promise.all([load('./fixtures/atlanta-hill-public-site.json'),load('../public/atlanta-data/terrain.json'),load('../public/atlanta-data/hill-lidar-ground-v1.json')]);terrain.hillGrid=grid;
const q=buildAtlantaDistrict({...d,terrain,cx:d.x,cz:d.z,radius:200});
const row=(p,end)=>end?[p.vertices.slice(6,9),p.vertices.slice(15,18)]:[p.vertices.slice(0,3),p.vertices.slice(3,6)];
const edges=(a,b)=>assert.deepEqual(a.map(JSON.stringify).sort(),b.map(JSON.stringify).sort());
test('all actual promenade and parking-aisle bends share full physical edge sections',()=>{
 assert.equal(q.hillPromenade.joins,3);
 const first=id=>q.pieces.find(p=>p.way===id),last=id=>q.pieces.filter(p=>p.way===id).at(-1);
 for(const [a,b] of [['562662574','561765803'],['561765803','561765801'],['561765801','561765799']])edges(row(last(a),true),row(first(b),false));
});
test('actual NW lawn spur and promenade meet flush across both source ways (no spurious sidewalk step)',()=>{
 const path=d.paths.find(r=>r.id==='595330198'),radial=d.paths.find(r=>r.id==='552248717'),joins=hillPathEndpointJoins(d.paths);edges(joins.get(path.id+':end'),joins.get(radial.id+':end'));
 const len=r=>r.points.slice(1).reduce((s,p,i)=>s+Math.hypot(p[0]-r.points[i][0],p[1]-r.points[i][1]),0),L=len(path),R=len(radial);let last=null,max=0,count=0;
 for(let s=0;s<=L+3;s+=.05){const [x,z]=s<=L?atStation(path,s):atStation(radial,R-(s-L)),h=meshHeightNear([q.roadGround,q.sidewalks.physical],x,z,last??-4.6,1);assert.notEqual(h,null,{s,x,z});if(last!==null)max=Math.max(max,Math.abs(h-last));last=h;const land=meshHeightNear([q.land],x,z,h,1);assert.ok(land===null||land<=h+.004);count++}
 assert.ok(max<.025,max);console.log(count,'5cm NW spur center samples; max grade change',max.toFixed(3),'m');
});
test('Tech Tower level threshold landing matches all three stairs, Carnegie toe apron matches authored stair width and ground',()=>{
 for(const p of [[-687,-2570.2],[-685,-2569.9],[-689,-2569.9],[-686.8,-2568.5]]){const h=meshHeightNear([q.sidewalks.physical],...p,1.95,.25);assert.notEqual(h,null,p);assert.ok(Math.abs(h-1.95)<.015,{p,h})}
 for(const p of [[-650.5,-2575.6],[-647.57,-2575.68],[-644.6,-2575.65]]){const h=meshHeightNear([q.sidewalks.physical],...p,-1.22,.25);assert.notEqual(h,null,p);assert.ok(Math.abs(h+1.22)<.025,{p,h})}
 const h=meshHeightNear([q.sidewalks.physical],-647.4,-2572,-1.42,.25);assert.ok(Math.abs(h+1.42)<.025,h);
});
test('audited paving edge ramps have actual finite physical geometry and no missing surface along site edge transects',()=>{
 assert.ok(q.sidewalks.siteSeam.length>5000);assert.ok(q.sidewalks.siteSeam.every(Number.isFinite));assert.ok(q.sidewalks.stats.hillSeams>1000);
 // Exposed curved terrace and lawn-planter edges, sampled across paving,
 // graded physical bank and adjacent measured terrain. No background holes.
 const [cx,cz]=HILL_LAWN_CENTER,queries=[[-694.4,-2560.3,-696.9,-2560.3],[cx+5.25,cz,cx+10.4,cz],[-689.0,-2545.3,-691.0,-2545.3]];
 for(const [ax,az,bx,bz] of queries){let last=null,max=0,count=0;for(let i=0,n=Math.ceil(Math.hypot(bx-ax,bz-az)/.05);i<=n;i++){const x=ax+(bx-ax)*i/n,z=az+(bz-az)*i/n,vals=[q.sidewalks.physical,q.land,q.roadGround].map(m=>meshHeightNear([m],x,z,last??q.terrainAt(x,z),5)).filter(v=>v!==null);assert.ok(vals.length,{x,z});const h=Math.max(...vals);if(last!==null)max=Math.max(max,Math.abs(h-last));last=h;count++}const formalStoneCheek=az===-2545.3;assert.ok(max<(formalStoneCheek?.21:.14),JSON.stringify({ax,az,bx,bz,max}));console.log('Edge transect',count,'samples; max grade step',max.toFixed(3),'m');}
});
