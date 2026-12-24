import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {treeExclusions,treeSpacing} from './atlanta-tree-placement.js';
import {parkingPolygonGeometry,isSurfaceParking} from './atlanta-parking-surface.js';
import {mappedParkingGrade} from './atlanta-parking-connections.js';
import {varsityGroundPaint,varsityParkingGrade,isVarsityParkingLot} from './atlanta-varsity-site.js';
export function pointInRing(x,z,ring){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside}return inside}
const inside=(p,x,z)=>pointInRing(x,z,p.outer)&&!(p.holes??[]).some(h=>pointInRing(x,z,h));
function centroid(r){return r.reduce((s,p)=>[s[0]+p[0]/r.length,s[1]+p[1]/r.length],[0,0])}
const rand=n=>{let x=Math.sin(n*127.1+311.7)*43758.5453123;return x-Math.floor(x)};
function shape(p){const s=new THREE.Shape(p.outer.map(([x,z])=>new THREE.Vector2(x,-z)));for(const h of p.holes??[])s.holes.push(new THREE.Path(h.map(([x,z])=>new THREE.Vector2(x,-z))));return s}
export function addScenery(data,group,elev,mat,cx,cz,radius=760,{world={},canopy=[],roadPieces=[]}={}){
 const batches=new Map(),trees=[];
 const nearby=(x,z)=>Math.hypot(x-cx,z-cz)<radius;
 const siteGrade=varsityParkingGrade(roadPieces,elev),genericGrade=mappedParkingGrade(roadPieces,elev);
 const blocked=treeExclusions({...world,parking:data.parking});
 // Keep explicit tree nodes; canopy is satellite-classified cover, not a trunk survey.
 for(const f of data.vegetation??[])if(f.geometryType==='point'&&f.tags.natural==='tree'&&nearby(...f.point)){const [x,z]=f.point,h=Number(f.tags.height);trees.push({x,z,h:Number.isFinite(h)&&h>2&&h<40?h:6+rand(x+z)*5,mapped:true})}
 const spacing=treeSpacing(trees);
 const addEstimated=(t)=>{if(trees.length>=4200||blocked(t.x,t.z)||spacing.near(t.x,t.z))return false;trees.push(t);spacing.add(t);return true};
 for(const c of [...canopy].sort((a,b)=>Math.hypot(a.x-cx,a.z-cz)-Math.hypot(b.x-cx,b.z-cz))){if(!nearby(c.x,c.z))continue;const n=c.x*31+c.z*17,dist=Math.hypot(c.x-cx,c.z-cz);
  if(dist>250&&rand(n+6)>.23)continue;
  addEstimated({x:c.x,z:c.z,h:6+c.fraction*7+rand(n)*3,mapped:false,canopy:true});
 }
 function polygon(p,c,dy){const g=new THREE.ShapeGeometry(shape(p));g.rotateX(-Math.PI/2);const a=g.attributes.position;for(let i=0;i<a.count;i++)a.setY(i,(elev(a.getX(i),a.getZ(i))??0)+dy);a.needsUpdate=true;g.computeVertexNormals();if(!batches.has(c))batches.set(c,[]);batches.get(c).push(g)}
 const landColors={grass:'#779463',meadow:'#799664',recreation_ground:'#789b62',park:'#75955d',forest:'#52774a',wood:'#507747',scrub:'#6d8455',residential:'#9ba18a',commercial:'#9a9a8c',retail:'#9b978a',industrial:'#8f9188',cemetery:'#82916b',pitch:'#537e43'};
 for(const f of data.landcover??[]){const t=f.tags,kind=t.natural??t.leisure??t.landuse,c=landColors[kind];if(!c)continue;
  for(const p of f.polygons??[]){if(!p.outer.some(([x,z])=>nearby(x,z)))continue;polygon(p,c,-.52);
   // Forest tree placement is a deterministic illustrative fill of mapped
   // wooded land, not claimed as individual surveyed trees.
   if(['forest','wood'].includes(kind)&&trees.length<2400){const xs=p.outer.map(v=>v[0]),zs=p.outer.map(v=>v[1]);let minX=Math.max(cx-radius,Math.min(...xs)),maxX=Math.min(cx+radius,Math.max(...xs)),minZ=Math.max(cz-radius,Math.min(...zs)),maxZ=Math.min(cz+radius,Math.max(...zs));for(let x=Math.floor(minX/11)*11;x<maxX;x+=11)for(let z=Math.floor(minZ/11)*11;z<maxZ&&trees.length<2400;z+=11){const n=x*31+z*17,u=x+(rand(n)-.5)*7,v=z+(rand(n+1)-.5)*7;if(nearby(u,v)&&inside(p,u,v))addEstimated({x:u,z:v,h:5+rand(n+2)*7,mapped:false})}}
  }
 }
 for(const f of data.water??[])for(const p of f.polygons??[])if(p.outer.some(([x,z])=>nearby(x,z)))polygon(p,'#6d9cab',-.26);
 for(const f of data.parking??[])if(isSurfaceParking(f))for(const p of f.polygons??[])if(p.outer.some(([x,z])=>nearby(x,z))){const c='#737570';if(!batches.has(c))batches.set(c,[]);batches.get(c).push(parkingPolygonGeometry(p,elev,{surfaceHeight:isVarsityParkingLot(f.id)?siteGrade:genericGrade}));}

 if(Math.hypot(cx+190,cz+2517)<radius&&data.parking?.some(f=>f.id==='w234941901')){const values=varsityGroundPaint(elev,siteGrade),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(values,3));g.computeVertexNormals();group.add(new THREE.Mesh(g,mat('#cbb658')));}
 for(const [c,geos] of batches){const g=mergeGeometries(geos,false);if(g)group.add(new THREE.Mesh(g,mat(c)));geos.forEach(x=>x.dispose())}
 if(trees.length){const trunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.12,.22,1,6),mat('#796044'),trees.length),leaves=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),mat('#ffffff'),trees.length),o=new THREE.Object3D();for(let i=0;i<trees.length;i++){const {x,z,h}=trees[i],y=elev(x,z)??0;o.position.set(x,y+h*.22,z);o.scale.set(Math.max(.8,h*.13),h*.44,Math.max(.8,h*.13));o.updateMatrix();trunks.setMatrixAt(i,o.matrix);o.position.set(x,y+h*.68,z);o.scale.set(h*.32,h*.41,h*.32);o.rotation.y=rand(x+z)*Math.PI;o.updateMatrix();leaves.setMatrixAt(i,o.matrix);leaves.setColorAt(i,new THREE.Color(['#557a43','#658c48','#3e6741','#789752'][Math.floor(rand(x*19+z*31)*4)]))}group.add(trunks,leaves)}
 const lamps=(data.streetFurniture??[]).filter(f=>f.geometryType==='point'&&f.tags.highway==='street_lamp'&&nearby(...f.point));
 if(lamps.length){const poles=new THREE.InstancedMesh(new THREE.CylinderGeometry(.065,.1,6,6),mat('#77817d'),lamps.length),heads=new THREE.InstancedMesh(new THREE.BoxGeometry(.65,.15,.26),mat('#deddd1'),lamps.length),o=new THREE.Object3D();for(let i=0;i<lamps.length;i++){const [x,z]=lamps[i].point,y=elev(x,z)??0;o.position.set(x,y+3,z);o.updateMatrix();poles.setMatrixAt(i,o.matrix);o.position.set(x,y+6,z);o.updateMatrix();heads.setMatrixAt(i,o.matrix)}group.add(poles,heads)}
 return {trees:trees.length,mappedTrees:trees.filter(t=>t.mapped).length,canopyTrees:trees.filter(t=>t.canopy).length,lamps:lamps.length,areaLayers:batches.size};
}
export function removeCoveredLandmarkParts(buildings,landmarkIds){
 const models=buildings.filter(b=>landmarkIds.has(String(b.id)));
 return buildings.filter(b=>{if(!b.tags['building:part'])return true;const p=centroid(b.ring);return !models.some(m=>pointInRing(...p,m.ring)&&b.ring.every(([x,z])=>pointInRing(x,z,m.ring)||Math.hypot(x-p[0],z-p[1])<2))});
}
