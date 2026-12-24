import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import * as THREE from 'three';
import {createAtlantaSceneBuilder} from '../src/atlanta-world-renderer.js';
import {elevationSampler} from '../src/atlanta-terrain.js';
import {siteAdjustedElevation} from '../src/atlanta-site-grades.js';
import {createPavementTerrainClipper} from '../src/atlanta-pavement.js';
const load=p=>readFile(new URL(p,import.meta.url),'utf8').then(JSON.parse);
const [d,terrain,siteGrid]=await Promise.all([load('./fixtures/atlanta-hill-public-site.json'),load('../public/atlanta-data/terrain.json'),load('../public/atlanta-data/hill-lidar-ground-v1.json')]);
const raw=elevationSampler(terrain,300),elev=siteAdjustedElevation(raw),mat=c=>new THREE.MeshBasicMaterial({color:c,side:THREE.DoubleSide});
function mesh(data){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(data.vertices,3));g.setIndex(new THREE.BufferAttribute(data.indices,1));return new THREE.Mesh(g,mat('#ffffff'));}
test('actual terrain clip boundary generates a physical interface down to the adjacent paved plane, not a color overlay',()=>{
 const terrain={vertices:Float32Array.from([-690,0,-2540,-686,0,-2540,-690,0,-2536,-686,0,-2536]),indices:Uint32Array.from([0,2,1,1,2,3])};
 const pavement={walkway:Float32Array.from([-688,-.35,-2540,-686,-.35,-2540,-688,-.35,-2536,-688,-.35,-2536,-686,-.35,-2540,-686,-.35,-2536])};
 const yes=createPavementTerrainClipper(pavement)(terrain),no=createPavementTerrainClipper(pavement,{closeEdges:false})(terrain);
 assert.ok(yes.terrainCuts>0);assert.ok(yes.terrainClosures>0);assert.equal(no.terrainClosures,0);
 const ray=new THREE.Raycaster(new THREE.Vector3(-689,-.18,-2538),new THREE.Vector3(1,0,0),0,4),a=ray.intersectObject(mesh(yes))[0],b=ray.intersectObject(mesh(no))[0];assert.ok(a);assert.ok(Math.abs(a.point.x+688)<.001);assert.equal(b,undefined);
});
test('all 36 exact sky-hole pixels from the real ff3cb86 neighborhood captures now have local physical surface intersections',()=>{
 const cx=-685.06,cz=-2587.16,builder=createAtlantaSceneBuilder(elev,mat,raw,{siteGrid}),group=new THREE.Group();
 builder.surfaceAndPaint(d,group,cx,cz);group.add(builder.land(cx,cz));group.updateMatrixWorld(true);
 const p=builder.pavementMeshes();assert.ok(p.stairCheekTop.length>0&&p.stairCheekWalls.length>0);assert.ok(p.siteInterfaces.length>0);
 const views={street:[-655,-2488,2.2,-685,-2560,4],opposite:[-621,-2499,12,-682,-2555,5],tower:[-684,-2530,2.1,-684,-2590,16]};
 // Actual positions sampled from visible blue components in 1440x900
 // browser captures /tmp/swim-atlanta-1504-{street,opposite,tower}.png.
 // Same renderer, source Hill geometry, FOV, and orbit polar clamp; CPU ray test.
 const points={tower:[[739,831],[566,826],[705,844],[610,841],[524,844],[600,837]],street:[[630,510],[633,571],[559,573],[550,597],[562,570],[645,556],[640,520],[623,519],[649,550],[572,561],[568,563],[629,576],[589,530],[555,580],[549,587],[627,580],[564,565],[553,585],[641,498],[637,495],[620,588],[604,523],[587,535],[586,545]],opposite:[[1288,670],[1198,672],[1187,674],[1180,675],[1175,676],[1299,745]]};
 let count=0;
 for(const [name,v] of Object.entries(views)){const [x,z,h,tx,tz,th]=v,target=new THREE.Vector3(tx,elev(tx,tz)+th,tz),camera=new THREE.PerspectiveCamera(50,1440/900,2,9000);
  const s=new THREE.Spherical().setFromVector3(new THREE.Vector3(x,elev(x,z)+h,z).sub(target));s.phi=Math.min(s.phi,Math.PI*.475);camera.position.copy(new THREE.Vector3().setFromSpherical(s).add(target));camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  for(const [px,py] of points[name]){const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((px+.5)/1440*2-1,1-(py+.5)/900*2),camera);const a=ray.intersectObjects(group.children,false)[0];assert.ok(a&&a.distance<85,JSON.stringify({name,px,py,distance:a?.distance}));count++;}
 }
 assert.equal(count,36);console.log('36/36 specific prior screenshot hole rays hit local real surface, CPU-only');
 group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
});
