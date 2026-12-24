import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {visualBuildings} from './atlanta-tile-store.js';
import {buildRoadSurfaces} from './atlanta-road-network.js';
import {roadMarkings} from './atlanta-road-markings.js';
import {buildingStyle,facadeWindows} from './atlanta-building-style.js';
import {roofProfile} from './atlanta-building-roof.js';
import {createAtlantaLandmark,ATLANTA_LANDMARKS} from './atlanta-landmarks.js';
import {removeCoveredLandmarkParts} from './atlanta-scenery.js';
import {buildBridgeGeometry,bridgeSurfaceHeight} from './atlanta-bridge-geometry.js';
import {junctionSurfaceHeight} from './atlanta-road-junctions.js';
import {ribbon,grade} from './atlanta-world-geometry.js';
import {foundationVertices,varsityRetainingWall} from './atlanta-site-grades.js';
import {roadFoundationVertices} from './atlanta-road-foundations.js';
import {varsityFrontage,varsityFrontageContains,isVarsityServiceWay} from './atlanta-varsity-site.js';
export function createAtlantaSceneBuilder(elev,mat,rawElev=elev){
let latestPieces=[];
function triangles(v,color){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));const uv=new Float32Array(v.length/3*2);for(let i=0;i<v.length;i+=3){uv[i/3*2]=v[i]/6;uv[i/3*2+1]=v[i+2]/6}g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.computeVertexNormals();const mesh=new THREE.Mesh(g,mat(color));mesh.receiveShadow=true;return mesh}
function land(cx,cz,r=1000,spacing=12){
 const n=Math.ceil(2*r/spacing)+1,vs=[],idx=[];
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=cx-r+i*spacing,z=cz-r+j*spacing;vs.push(x,(elev(x,z)??0)-.75,z);if(i&&j){const a=j*n+i;idx.push(a-n-1,a-1,a-n,a-n,a-1,a)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vs,3));const uv=new Float32Array(vs.length/3*2);for(let i=0;i<vs.length;i+=3){uv[i/3*2]=vs[i]/5;uv[i/3*2+1]=vs[i+2]/5}g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return new THREE.Mesh(g,mat('#869578'));
}
function surfaceAndPaint(data,g,cx,cz,prebuilt=null){
 const radius=740,roads=data.roads.filter(r=>r.points.some(([x,z])=>Math.hypot(x-cx,z-cz)<radius+150));
 const pieces=prebuilt??buildRoadSurfaces(roads,elev,{step:6,paths:data.paths,controls:data.controls}).nearby(cx,cz,radius),batches=new Map();
 latestPieces=pieces;
 const add=(c,vertices,dy=0)=>{if(!batches.has(c))batches.set(c,[]);let a=batches.get(c);for(let i=0;i<vertices.length;i+=3)a.push(vertices[i],vertices[i+1]+dy,vertices[i+2])};
 for(const piece of pieces){const color=(piece.highway.startsWith('motorway')||piece.highway.startsWith('trunk')&&piece.spec?.oneWay!==0)?'#42474a':piece.highway==='service'?(isVarsityServiceWay(piece.way)?'#737570':'#797a76'):'#636664';add(color,piece.vertices,0);add('#777871',roadFoundationVertices(piece,elev));for(const m of roadMarkings(piece))add(m.colour==='white'?'#edede1':'#dfbc51',m.vertices,0)}
 const junctions=pieces.filter(p=>p.junction),structures=pieces.filter(p=>p.structure),bridges=buildBridgeGeometry(pieces,elev),frontage=varsityFrontage(pieces,elev);
 add('#b5b3a8',frontage.sidewalk);add('#737570',frontage.driveway);add('#bdbab0',frontage.curb);
 for(const structure of bridges.visual)add(structure.color,structure.vertices);
 if(rawElev!==elev&&Math.hypot(cx+190,cz+2517)<radius)add('#a4a29a',varsityRetainingWall(rawElev,elev));
 for(const r of data.paths){if(!r.points.some(([x,z])=>Math.hypot(x-cx,z-cz)<radius))continue;const pathPoints=[r.points[0]];
 for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/4));for(let j=1;j<=n;j++)pathPoints.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n])}
 const v=ribbon(pathPoints,r.tags.highway==='cycleway'?2.3:1.6);for(let i=0;i<v.length;i+=3)v[i+1]=(bridgeSurfaceHeight(structures,v[i],v[i+2],r.tags)??elev(v[i],v[i+2])??0)+.04;const kept=[];for(let i=0;i<v.length;i+=9){const x=(v[i]+v[i+3]+v[i+6])/3,z=(v[i+2]+v[i+5]+v[i+8])/3;if(!varsityFrontageContains(x,z)&&!(grade(r.tags).layer===0&&junctions.some(j=>Math.hypot(x-j.centre[0],z-j.centre[1])<j.width&&junctionSurfaceHeight(j,x,z)!=null)))kept.push(...v.slice(i,i+9));}add('#aaa99e',kept);}
 for(const [c,v] of batches)if(v.length)g.add(triangles(v,c));
 return pieces.length;
}
function shapeFor(b){const s=new THREE.Shape(b.ring.map(([x,z])=>new THREE.Vector2(x,-z)));for(const h of b.holes??[])s.holes.push(new THREE.Path(h.map(([x,z])=>new THREE.Vector2(x,-z))));return s}
function buildings(data,g,cx,cz){
 const batches=new Map(),windows=new Map(),visual=removeCoveredLandmarkParts(visualBuildings(data.buildings),new Set(Object.keys(ATLANTA_LANDMARKS))).filter(b=>b.ring.some(([x,z])=>Math.hypot(x-cx,z-cz)<760));
 let landmarks=0;
 for(const b of visual){const p=b.ring[0],distance=Math.hypot(p[0]-cx,p[1]-cz),s=buildingStyle(b),landmark=createAtlantaLandmark(b,elev,{detail:distance<300?'near':'far'});
  if(landmark){
   if(!['234941899','234941900'].includes(String(b.id))){const v=foundationVertices(b.ring,landmark.position.y,elev);if(v.length)g.add(triangles(v,'#918b83'));}
   g.add(landmark);landmarks++;continue;
  }
  const heights=b.ring.map(v=>elev(...v)??0).sort((a,b)=>a-b),base=heights[Math.floor(heights.length/2)],roof=roofProfile(b,s),shape=shapeFor(b),geo=new THREE.ExtrudeGeometry(shape,{depth:roof.eave,bevelEnabled:false,steps:1});geo.rotateX(-Math.PI/2);geo.translate(0,base,0);
  const enqueue=(color,geometry)=>{if(!batches.has(color))batches.set(color,[]);batches.get(color).push(geometry)};
  const triangleGeo=values=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(values,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(values.length/3*2),2));g.computeVertexNormals();g.translate(0,base,0);return g};
  enqueue(s.wallColor,geo);
  const foundation=foundationVertices(b.ring,base,elev);if(foundation.length){const g=triangleGeo(foundation);g.translate(0,-base,0);enqueue('#918b83',g);}
  if(roof.vertices.length){enqueue(s.roofColor,triangleGeo(roof.vertices));if(roof.gableWalls.length)enqueue(s.wallColor,triangleGeo(roof.gableWalls));}
  else {const face=new THREE.ShapeGeometry(shape).toNonIndexed();face.rotateX(-Math.PI/2);face.translate(0,base+s.height+.015,0);enqueue(s.roofColor,face)}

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
return {land,surfaceAndPaint,buildings,signals,roadPieces:()=>latestPieces};
}
