import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {laneSpec,grade,buildingHeight,ribbon} from './atlanta-world-geometry.js';
import {createAtlantaLandmark} from './atlanta-landmarks.js';
import {elevationSampler} from './atlanta-terrain.js';
const [roads,buildings,manifest,terrain] = await Promise.all(['roads','buildings','manifest','terrain'].map(name=>fetch('./atlanta-data/'+name+'.json').then(r=>{if(!r.ok)throw Error(name);return r.json()})));
const root = new THREE.Scene();root.background=new THREE.Color('#a9bed0');
const renderer = new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));document.body.append(renderer.domElement);
const camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,2,100000);
const controls=new OrbitControls(camera,renderer.domElement);controls.maxDistance=65000;controls.minDistance=80;
root.add(new THREE.HemisphereLight('#e6f2ff','#727a6f',2.2));
const sun=new THREE.DirectionalLight('#fff5db',2.1);sun.position.set(-2500,6000,-1500);root.add(sun);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(65000,65000),new THREE.MeshLambertMaterial({color:'#82947f'}));ground.rotation.x=-Math.PI/2;ground.position.y=-160;root.add(ground);
const elevation=elevationSampler(terrain,300), groundMaterial=new THREE.MeshLambertMaterial({color:'#82947f',side:THREE.DoubleSide});
function terrainMesh(grid){
 const v=[],indices=[];
 for(let z=0;z<grid.height;z++)for(let x=0;x<grid.width;x++){
 const h=grid.elevations[z][x];v.push(grid.x0+x*grid.spacing,h===grid.nodata?-160:h-300,grid.z0+z*grid.spacing);
 if(x>0&&z>0&&h!==grid.nodata&&grid.elevations[z-1][x]!==grid.nodata&&grid.elevations[z][x-1]!==grid.nodata&&grid.elevations[z-1][x-1]!==grid.nodata){const i=z*grid.width+x;indices.push(i-grid.width-1,i-grid.width,i-1,i-1,i-grid.width,i);}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setIndex(indices);g.computeVertexNormals();return new THREE.Mesh(g,groundMaterial);
}
const largeTerrain=terrainMesh(terrain.grids.find(g=>g.name==='region')),localTerrain=terrainMesh(terrain.grids.find(g=>g.name==='downtown'));root.add(largeTerrain,localTerrain);
const city=new THREE.Group(), overview=new THREE.Group();root.add(city,overview);
const tile=512,batches=new Map();
function batch(group,key,points,color,vertices){if(!vertices.length)return;const mid=points[Math.floor(points.length/2)], k=[group,key,Math.floor(mid[0]/tile),Math.floor(mid[1]/tile)].join('|');if(!batches.has(k))batches.set(k,{group,color,verts:[]});let a=batches.get(k).verts;for(let i=0;i<vertices.length;i+=3){const x=vertices[i], z=vertices[i+2], h=elevation(x,z)??0;a.push(x,vertices[i+1]+h+0.8,z);}}
const major=t=>/^(motorway|trunk)/.test(t.highway);
function withinCity(r){return r.points.some(([x,z])=>Math.abs(x)<3300&&z>-7000&&z<5200)}
for(const r of roads){
 const t=r.tags, s=laneSpec(t), g=grade(t), y=Math.max(.05,g.deckOffset+.08);
 if(g.layer<0)continue; // no invented tunnel skylights
 if(major(t))batch('overview',t.ref?.includes('I 285')?'perimeter':'arterial',r.points,t.ref?.includes('I 285')?'#f8d59b':'#3f4a56',ribbon(r.points,Math.max(28,s.width*2.5),0,y));
 if(!withinCity(r))continue;
 const asphalt=major(t)?'#454b50':t.highway==='service'?'#777d7c':'#62686a';
 batch('city','road-'+asphalt,r.points,asphalt,ribbon(r.points,s.width,0,y));
 if(s.lanes>1&&t.highway!=='service'){
 for(let n=1;n<s.lanes;n++){
 const centre=(n/s.lanes-.5)*s.width;
 // actual lane count, illustrative line style: paint is not surveyed.
 batch('city','mark',r.points,'#d8d6c9',ribbon(r.points,.13,centre,y+.035));
 }
 }
}
for(const {group,color,verts} of batches.values()){
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geometry.computeVertexNormals();
 const mat=new THREE.MeshLambertMaterial({color,side:THREE.DoubleSide});(group==='city'?city:overview).add(new THREE.Mesh(geometry,mat));
}
// Real footprint polygons, grouped by tile and coarse palette for few draw calls.
const buildingTiles=new Map();
for(const b of buildings){
 const landmark=createAtlantaLandmark(b,elevation);if(landmark){city.add(landmark);continue;}
 const shape=new THREE.Shape(b.ring.map(([x,z])=>new THREE.Vector2(x,-z))), h=buildingHeight(b.tags);
 if(!Number.isFinite(h.height)||h.height>600)continue;
 const g=new THREE.ExtrudeGeometry(shape,{depth:h.height,bevelEnabled:false,steps:1});g.rotateX(-Math.PI/2);
 const c=b.ring.reduce((a,p)=>[a[0]+p[0]/b.ring.length,a[1]+p[1]/b.ring.length],[0,0]);g.translate(0,elevation(...c)??0,0);
 const [x,z]=b.ring[0], color=h.source==='osm height'?'#b6b8ba':h.height>35?'#b1b6bb':'#cbccc2',key=[Math.floor(x/tile),Math.floor(z/tile),color].join('|');
 if(!buildingTiles.has(key))buildingTiles.set(key,{color,geometries:[]});buildingTiles.get(key).geometries.push(g);
}
for(const {color,geometries} of buildingTiles.values()){
 const g=mergeGeometries(geometries,false);if(g)city.add(new THREE.Mesh(g,new THREE.MeshLambertMaterial({color})));geometries.forEach(g=>g.dispose());
}
function draw(){renderer.render(root,camera)}
function select(mode){
 const current=mode==='downtown';city.visible=current;overview.visible=!current;localTerrain.visible=current;largeTerrain.visible=!current;controls.target.set(0,0,current?0:-2000);
 camera.near=current?12:80;camera.far=current?30000:100000;camera.updateProjectionMatrix();
 camera.position.set(...(current?[2300,2600,3200]:[0,45000,-1500]));controls.update();
 for(const id of ['downtown','perimeter'])document.getElementById(id).setAttribute('aria-pressed',String(id===mode));
 draw();
}
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);draw()}
controls.addEventListener('change',draw);
addEventListener('resize',resize);resize();select('downtown');
document.getElementById('downtown').onclick=()=>select('downtown');document.getElementById('perimeter').onclick=()=>select('perimeter');
document.getElementById('status').textContent=manifest.stats.roads.toLocaleString()+' mapped road segments · '+manifest.stats.buildings.toLocaleString()+' building footprints';
window.atlantaPreview={scene:root,manifest,landmarks:city.children.filter(o=>o.userData.landmark).map(o=>({osmId:o.userData.osmId,name:o.name})),cityMeshes:city.children.length,overviewMeshes:overview.children.length,select};
