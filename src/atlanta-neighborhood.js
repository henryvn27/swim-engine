import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {AtlantaTileStore,visualBuildings} from './atlanta-tile-store.js';
import {elevationSampler} from './atlanta-terrain.js';
import {buildRoadSurfaces} from './atlanta-road-network.js';
import {roadMarkings} from './atlanta-road-markings.js';
import {buildingStyle,facadeWindows} from './atlanta-building-style.js';
import {createAtlantaLandmark,ATLANTA_LANDMARKS} from './atlanta-landmarks.js';
import {addScenery,removeCoveredLandmarkParts} from './atlanta-scenery.js';
import {ribbon} from './atlanta-world-geometry.js';
const places={varsity:[-189.63,-2517.36],tech:[-685.06,-2587.16],techsquare:[-151.75,-3086.32],ey:[-300.81,-3740.27],google:[-34.68,-4010.56],downtown:[150,400],paideia:[4419.11,-2829.04],ponce:[1990,-2649],emory:[5668,-4513],decatur:[8420.32,-3083.92]};
const [store,sceneryStore,terrain]=await Promise.all([AtlantaTileStore.open('/atlanta-world-v2'),AtlantaTileStore.open('/atlanta-scenery-v1'),fetch('/atlanta-data/terrain.json').then(r=>r.json())]);
const elev=elevationSampler(terrain,300);
const scene=new THREE.Scene();scene.background=new THREE.Color('#a9bed0');
scene.fog=new THREE.FogExp2('#a9bed0',.00065);
scene.add(new THREE.HemisphereLight('#eaf2ff','#65755c',2.35));
const sun=new THREE.DirectionalLight('#fff2df',2.15);sun.position.set(-5000,7500,-2500);scene.add(sun);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));document.body.append(renderer.domElement);
const camera=new THREE.PerspectiveCamera(50,innerWidth/innerHeight,2,9000),orbit=new OrbitControls(camera,renderer.domElement);orbit.maxDistance=1600;orbit.minDistance=12;orbit.maxPolarAngle=Math.PI*.475;
const materialCache=new Map();
const mat=c=>{if(!materialCache.has(c))materialCache.set(c,new THREE.MeshLambertMaterial({color:c,side:THREE.DoubleSide}));return materialCache.get(c)};
let group=new THREE.Group(),generation=0,loadedCenter=null;scene.add(group);
const draw=()=>renderer.render(scene,camera);
orbit.addEventListener('change',draw);
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);draw()}
addEventListener('resize',resize);resize();
function dispose(g){g.traverse(o=>{o.geometry?.dispose();if(o.material&&!Array.isArray(o.material)&&![...materialCache.values()].includes(o.material))o.material.dispose()})}
function triangles(v,color){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeVertexNormals();return new THREE.Mesh(g,mat(color))}
function land(cx,cz,r=1000,spacing=12){
 const n=Math.ceil(2*r/spacing)+1,vs=[],idx=[];
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=cx-r+i*spacing,z=cz-r+j*spacing;vs.push(x,(elev(x,z)??0)-.75,z);if(i&&j){const a=j*n+i;idx.push(a-n-1,a-1,a-n,a-n,a-1,a)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vs,3));g.setIndex(idx);g.computeVertexNormals();return new THREE.Mesh(g,mat('#869578'));
}
function surfaceAndPaint(data,g,cx,cz){
 const radius=740,roads=data.roads.filter(r=>r.points.some(([x,z])=>Math.hypot(x-cx,z-cz)<radius+150));
 const n=buildRoadSurfaces(roads,elev,{step:6});const pieces=n.nearby(cx,cz,radius).filter(p=>!p.tunnel),batches=new Map();
 const add=(c,vertices,dy=0)=>{if(!batches.has(c))batches.set(c,[]);let a=batches.get(c);for(let i=0;i<vertices.length;i+=3)a.push(vertices[i],vertices[i+1]+dy,vertices[i+2])};
 for(const piece of pieces){const color=/^(motorway|trunk)/.test(piece.highway)?'#42474a':piece.highway==='service'?'#797a76':'#636664';add(color,piece.vertices,.05);for(const m of roadMarkings(piece))add(m.colour==='white'?'#edede1':'#dfbc51',m.vertices,.055)}
 for(const r of data.paths){if(!r.points.some(([x,z])=>Math.hypot(x-cx,z-cz)<radius))continue;const v=ribbon(r.points,r.tags.highway==='cycleway'?2.3:1.6);for(let i=0;i<v.length;i+=3)v[i+1]=(elev(v[i],v[i+2])??0)+.04;add('#aaa99e',v);}
 for(const [c,v] of batches)if(v.length)g.add(triangles(v,c));
 return pieces.length;
}
function shapeFor(b){const s=new THREE.Shape(b.ring.map(([x,z])=>new THREE.Vector2(x,-z)));for(const h of b.holes??[])s.holes.push(new THREE.Path(h.map(([x,z])=>new THREE.Vector2(x,-z))));return s}
function buildings(data,g,cx,cz){
 const batches=new Map(),windows=new Map(),visual=removeCoveredLandmarkParts(visualBuildings(data.buildings),new Set(Object.keys(ATLANTA_LANDMARKS))).filter(b=>b.ring.some(([x,z])=>Math.hypot(x-cx,z-cz)<760));
 let landmarks=0;
 for(const b of visual){const p=b.ring[0],distance=Math.hypot(p[0]-cx,p[1]-cz),s=buildingStyle(b),landmark=createAtlantaLandmark(b,elev,{detail:distance<300?'near':'far'});
  if(landmark){g.add(landmark);landmarks++;continue;}
  const base=elev(...p)??0,geo=new THREE.ExtrudeGeometry(shapeFor(b),{depth:s.height,bevelEnabled:false,steps:1});geo.rotateX(-Math.PI/2);geo.translate(0,base,0);
  if(!batches.has(s.wallColor))batches.set(s.wallColor,[]);batches.get(s.wallColor).push(geo);
  for(const w of facadeWindows(b,{distance,limit:450})){if(!windows.has(w.color))windows.set(w.color,[]);if(windows.get(w.color).length<10000)windows.get(w.color).push({...w,y:w.y+base})}
 }
 for(const [c,a] of batches){const geometry=mergeGeometries(a,false);if(geometry)g.add(new THREE.Mesh(geometry,mat(c)));a.forEach(x=>x.dispose())}
 for(const [c,a] of windows){const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),mat(c),a.length),obj=new THREE.Object3D();for(let i=0;i<a.length;i++){const w=a[i];obj.position.set(w.x,w.y,w.z);obj.rotation.set(0,w.yaw,0);obj.scale.set(w.width,w.height,1);obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix)}g.add(mesh)}
 return {count:visual.length,landmarks};
}
function signals(data,g,cx,cz){
 const list=data.controls.filter(c=>c.tags.highway==='traffic_signals'&&Math.hypot(c.point[0]-cx,c.point[1]-cz)<560),obj=new THREE.Object3D();
 const poles=new THREE.InstancedMesh(new THREE.CylinderGeometry(.065,.09,4,6),mat('#60665e'),list.length);
 const heads=new THREE.InstancedMesh(new THREE.BoxGeometry(.32,.85,.25),mat('#242a27'),list.length);
 for(let i=0;i<list.length;i++){let [x,z]=list[i].point,y=elev(x,z)??0;obj.position.set(x,y+2,z);obj.updateMatrix();poles.setMatrixAt(i,obj.matrix);obj.position.y=y+4;obj.updateMatrix();heads.setMatrixAt(i,obj.matrix)}
 g.add(poles,heads);
}
async function loadAt(cx,cz,resetCamera=true){
 const id=++generation;document.querySelector('#status').textContent='Loading nearby 512 m tiles…';
 const [data,scenery]=await Promise.all([store.around(cx,cz,780),sceneryStore.around(cx,cz,780)]);if(id!==generation)return;
 const style=new Map((scenery.buildingStyle??[]).map(x=>[x.id,x.tags]));for(const b of data.buildings)if(style.has(b.id))b.tags={...b.tags,...style.get(b.id)};
 const next=new THREE.Group();next.add(land(cx,cz));const sceneryStats=addScenery(scenery,next,elev,mat,cx,cz);const pieces=surfaceAndPaint(data,next,cx,cz),v=buildings(data,next,cx,cz);signals(data,next,cx,cz);
 scene.remove(group);dispose(group);group=next;scene.add(group);loadedCenter=[cx,cz];
 if(resetCamera){const y=elev(cx,cz)??0;orbit.target.set(cx,y+18,cz);const special=place.value==='varsity'?[-100,80,110]:place.value==='google'?[100,130,180]:[190,185,250];camera.position.set(cx+special[0],y+special[1],cz+special[2]);orbit.update();}
 document.querySelector('#status').textContent=v.count.toLocaleString()+' buildings · '+v.landmarks+' custom landmarks · '+data.roads.length.toLocaleString()+' mapped road ways · '+sceneryStats.trees.toLocaleString()+' trees nearby';
 window.atlantaNeighborhood={place:[cx,cz],count:v.count,landmarks:v.landmarks,pieces,sceneryStats,dataCounts:{roads:data.roads.length,paths:data.paths.length,controls:data.controls.length}};draw();
}
const place=document.querySelector('#place');place.addEventListener('change',()=>loadAt(...places[place.value]));orbit.addEventListener('end',()=>{if(loadedCenter&&Math.hypot(orbit.target.x-loadedCenter[0],orbit.target.z-loadedCenter[1])>360)loadAt(orbit.target.x,orbit.target.z,false)});
await loadAt(...places[place.value]);
