import test from 'node:test';import assert from 'node:assert/strict';
import {buildingClearanceIndex,fitTreeCrown} from '../src/atlanta-tree-clearance.js';
import {treeCrownGeometry,treeKind} from '../src/atlanta-tree-models.js';
const box={polygons:[{outer:[[0,0],[12,0],[12,12],[0,12],[0,0]]}]};
test('recorded trunk inside footprint rejected; near building crown asymmetrically trimmed',()=>{
 const clearance=buildingClearanceIndex([box]);assert.equal(fitTreeCrown({x:5,z:5,radius:4},clearance),null);
 const tree=fitTreeCrown({x:-1.8,z:6,radius:4,height:11},clearance);
 assert.ok(tree.trimmed);assert.equal(tree.x,-1.8);assert.equal(tree.z,6);assert.ok(tree.cx<tree.x);
 assert.ok(clearance(tree.cx,tree.cz).d>=tree.crownRadius+.44);
});
test('all normalized crown lobes remain inside fitted cylindrical radius',()=>{
 for(const kind of ['broadleaf','magnolia','conifer'])for(const near of [true,false]){
  const g=treeCrownGeometry(kind,near),a=g.attributes.position;
  for(let i=0;i<a.count;i++)assert.ok(Math.hypot(a.getX(i),a.getZ(i))<=1.00001&&Math.abs(a.getY(i))<=1.00001);
  assert.ok(a.count>80);g.dispose();
 }
 assert.equal(treeKind('Southern magnolia'),'magnolia');assert.equal(treeKind('Loblolly Pine'),'conifer');
});

test('local inventory names select nine distinct foliage/branch silhouettes rather than scaling one crown',async()=>{
 const {treeSpeciesProfile,TREE_PROFILES,treeDefaultRadius}=await import('../src/atlanta-tree-models.js');
 const expected={'Willow Oak':'oak','Red maple':'maple','Tulip tree':'tulip','Loblolly Pine':'pine','Baldcypress':'conifer','Southern magnolia':'magnolia','American elm':'elm','Flowering dogwood':'dogwood','Common crapemyrtle':'crape'};
 for(const [species,kind] of Object.entries(expected))assert.equal(treeSpeciesProfile({species}),kind);
 assert.equal(treeSpeciesProfile({genus:'Quercus'}),'oak');assert.equal(treeSpeciesProfile({species:'Pinus taeda'}),'pine');
 const signatures=new Set();for(const kind of Object.keys(TREE_PROFILES))for(const near of [true,false]){
  const g=treeCrownGeometry(kind,near),a=g.attributes.position,tiers=new Array(6).fill(0);let minY=Infinity,maxY=-Infinity;
  assert(a.count/3<=(near?624:90));
  for(let i=0;i<a.count;i++){assert(Math.hypot(a.getX(i),a.getZ(i))<=1.00001);minY=Math.min(minY,a.getY(i));maxY=Math.max(maxY,a.getY(i));const b=Math.max(0,Math.min(5,Math.floor((a.getY(i)+1)*3)));tiers[b]+=Math.hypot(a.getX(i),a.getZ(i));}
  assert(Math.abs(minY+1)<.00001&&Math.abs(maxY-1)<.00001);const id=tiers.map(x=>Math.round(x/a.count*1000)).join(',')+near;assert(!signatures.has(id),'duplicate silhouette '+kind);signatures.add(id);g.dispose();
 }
 const unknown=Array.from({length:160},(_,i)=>treeSpeciesProfile({x:i*59,z:i*17,height:8}));assert(new Set(unknown).size>=7);assert.deepEqual(unknown,Array.from({length:160},(_,i)=>treeSpeciesProfile({x:i*59,z:i*17,height:8})));
 assert(treeDefaultRadius({species:'Loblolly pine',height:10})<treeDefaultRadius({species:'Flowering dogwood',height:10}));
});

test('mixed species retain exactly one fitted crown and one trunk per tree in bounded instanced geometry',async()=>{
 const {addTreeMeshes,TREE_PROFILES}=await import('../src/atlanta-tree-models.js');const THREE=await import('three');
 const species=['Willow Oak','Red Maple','Tulip tree','Loblolly Pine','Baldcypress','Southern magnolia','American elm','Flowering dogwood','Crape Myrtle'];
 const trees=species.flatMap((name,i)=>[0,260].map(offset=>({x:offset+i*4,z:0,cx:offset+i*4,cz:0,height:9,crownRadius:2,trunkClearance:10,species:name,crownBase:3})));
 const g=new THREE.Group(),materials=new Map(),mat=color=>{if(!materials.has(color))materials.set(color,new THREE.MeshLambertMaterial({color}));return materials.get(color);};
 addTreeMeshes(trees,g,()=>4,mat,0,0);const crowns=g.children.filter(o=>o.name.startsWith('tree-crowns-')),trunks=g.children.filter(o=>o.name.startsWith('tree-trunks-'));
 assert.equal(crowns.reduce((a,o)=>a+o.count,0),trees.length);assert.equal(trunks.reduce((a,o)=>a+o.count,0),trees.length);
 assert.equal(new Set(crowns.map(o=>o.userData.treeProfile)).size,Object.keys(TREE_PROFILES).length);
 assert(g.children.length<=28);assert(crowns.every(o=>o.isInstancedMesh&&o.geometry.attributes.position.count/3<=624));
 for(const o of crowns){const m=new THREE.Matrix4();o.getMatrixAt(0,m);const p=new THREE.Vector3(),q=new THREE.Quaternion(),s=new THREE.Vector3();m.decompose(p,q,s);assert(Math.abs(p.y-10)<.001&&Math.abs(s.y-3)<.001&&Math.abs(s.x-2)<.001&&Math.abs(s.z-2)<.001);}
 g.traverse(o=>o.geometry?.dispose());
});

test('trimmed near tree uses a connected leader and bounded trunk-to-crown stem; staging yields without losing objects',async()=>{
 const {treeMeshWork}=await import('../src/atlanta-tree-models.js'),THREE=await import('three');
 const t={x:0,z:0,cx:1.2,cz:0,height:10,crownRadius:2,trunkClearance:4,crownBase:4,species:'Loblolly pine'};
 const rows=Array.from({length:300},(_,i)=>({...t,x:i*.03,z:i*.02,cx:t.cx+i*.03,cz:i*.02}));const g=new THREE.Group(),mats=new Map(),mat=c=>{if(!mats.has(c))mats.set(c,new THREE.MeshLambertMaterial({color:c}));return mats.get(c);};
 let yields=0;const it=treeMeshWork(rows,g,()=>0,mat,0,0);for(const _ of it)yields++;assert(yields>=6);
 const connector=g.children.find(o=>o.name==='tree-branches-connector');assert(connector&&connector.count===rows.length);const m=new THREE.Matrix4();connector.getMatrixAt(0,m);
 const low=new THREE.Vector3(0,-.5,0).applyMatrix4(m),high=new THREE.Vector3(0,.5,0).applyMatrix4(m);
 assert(low.distanceTo(new THREE.Vector3(0,3.76,0))<.001);assert(high.distanceTo(new THREE.Vector3(1.2,4.96,0))<.001);
 const branch=g.children.find(o=>o.name==='tree-branches-whorl');assert(branch);const p=branch.geometry.attributes.position;let centreLow=Infinity,centreHigh=-Infinity;for(let i=0;i<p.count;i++)if(Math.hypot(p.getX(i),p.getZ(i))<.055){centreLow=Math.min(centreLow,p.getY(i));centreHigh=Math.max(centreHigh,p.getY(i));}assert(centreLow<=-.54&&centreHigh>=.83);
 assert.equal(g.children.filter(o=>o.name.startsWith('tree-crowns-')).reduce((s,o)=>s+o.count,0),300);g.traverse(o=>o.geometry?.dispose());
});

test('incremental clearance index preserves full nearest segment, ties, holes and fitted crown outputs',async()=>{
 const {buildingClearanceIndexWork}=await import('../src/atlanta-tree-clearance.js');
 const ring=(x,z,w=10)=>[[x,z],[x+w,z],[x+w,z+w],[x,z+w],[x,z]];
 const buildings=Array.from({length:300},(_,i)=>({polygons:[{outer:ring((i%20)*18,Math.floor(i/20)*18),holes:[ring((i%20)*18+3,Math.floor(i/20)*18+3,4)]}]}));
 const sync=buildingClearanceIndex(buildings),it=buildingClearanceIndexWork(buildings,37);let next,steps=0;while(!(next=it.next()).done)steps++;
 assert.equal(steps,Math.floor(buildings.length/37));const staged=next.value;
 for(let z=-2;z<275;z+=9)for(let x=-2;x<366;x+=9){assert.deepEqual(staged(x,z,13),sync(x,z,13));assert.deepEqual(fitTreeCrown({x,z,radius:4},staged),fitTreeCrown({x,z,radius:4},sync));}
 assert.equal(staged(1,1).inside,true);assert.equal(staged(5,5).inside,false);assert.equal(staged(5,5).d,2);
});
