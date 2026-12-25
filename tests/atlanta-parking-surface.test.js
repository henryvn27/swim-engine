import test from 'node:test';import assert from 'node:assert/strict';
import {parkingGroundMesh,parkingPolygonGeometry} from '../src/atlanta-parking-surface.js';
test('surface parking render and physical ground share the same real polygon elevations',()=>{
 const p={outer:[[0,0],[20,0],[20,15],[0,15],[0,0]],holes:[]},e=(x,z)=>10+x*.01;
 const f={tags:{parking:'surface'},polygons:[p]};
 const a=parkingPolygonGeometry(p,e),b=parkingGroundMesh([f,{...f,tags:{parking:'multi-storey'}}],e,0,0,40);
 assert.deepEqual([...b.vertices],[...a.attributes.position.array]);assert.deepEqual([...b.indices],[...a.index.array]);assert.deepEqual([...b.uv],[...a.attributes.uv.array]);assert.deepEqual([...b.normals],[...a.attributes.normal.array]);
 for(let i=0;i<b.vertices.length;i+=3)assert.ok(Math.abs(b.vertices[i+1]-(e(b.vertices[i],b.vertices[i+2])-.2))<.0001);
 a.dispose();
});

import {parkingGroundSupport,parkingUsesGroundSupport} from '../src/atlanta-parking-surface.js';
import {mappedParkingGrade} from '../src/atlanta-parking-connections.js';
import {meshHeightNear,prepareGroundIndex} from '../src/atlanta-physical-region.js';
test('generic same-level parking follows the supported terrain without filling real polygon holes or lifting a service ribbon',()=>{
 const groundAt=(x,z)=>.8+Math.abs(x-2)*.13+Math.abs(z-4)*.06;
 const f={id:'fixture',tags:{parking:'surface'},polygons:[{outer:[[-10,-8],[12,-8],[12,15],[-10,15],[-10,-8]],holes:[[[5,5],[8,5],[8,8],[5,8],[5,5]]]}]};
 const service={highway:'service',layer:0,vertices:[-2,1.7,-8,2,1.7,-8,-2,1.9,15,-2,1.9,15,2,1.7,-8,2,1.9,15]};
 const grade=mappedParkingGrade([service],()=>0);
 const support=parkingGroundSupport(grade,()=>0,{cx:0,cz:0,radius:50,spacing:10,groundAt,refined:()=>true});
 assert.equal(support(0,1),grade(0,1));assert.ok(support(10,10)>=groundAt(10,10)+.05);
 const mesh=prepareGroundIndex(parkingGroundMesh([f],()=>0,0,0,50,{lotGrade:()=>support}));
 assert.equal(meshHeightNear([mesh],6.5,6.5,groundAt(6.5,6.5),20),null);
 for(let z=-7.75;z<15;z+=.25)for(let x=-9.75;x<12;x+=.25){
  if(x>=5&&x<=8&&z>=5&&z<=8||Math.abs(x)<3)continue;
  const y=meshHeightNear([mesh],x,z,groundAt(x,z),20);assert.ok(y!==null&&y>=groundAt(x,z)-.025,JSON.stringify({x,z,y,land:groundAt(x,z)}));
 }
 assert.equal(parkingUsesGroundSupport(f),true);
 for(const altered of [{...f,id:'w334574756'},{...f,id:'w234941901'},{...f,tags:{layer:1}},{...f,tags:{bridge:'yes'}},{...f,tags:{parking:'surface',covered:'yes'}}])assert.equal(parkingUsesGroundSupport(altered),false);
});

test('adaptive lot refinement propagates exact sampled shared edge vertices instead of a nonlinear grade T-junction',()=>{
 const polygon={outer:[[-8,-6],[8,-6],[8,6],[-8,6],[-8,-6]],holes:[]};
 const grade=(x,z)=>Math.sin(x*.7)*.22+Math.cos(z*.4)*.15;
 // Two source triangles and their descendants refine differently.
 grade.detailAt=(a,b,c)=>(a[0]+b[0]+c[0])/3<0;
 const g=parkingPolygonGeometry(polygon,()=>0,{surfaceHeight:grade,spacing:6,fineSpacing:1.25}),v=g.attributes.position.array,idx=g.index.array;
 const seen=new Map(),edges=new Map(),point=i=>[v[i*3],v[i*3+1],v[i*3+2]],key=p=>p[0]+','+p[2],onBoundary=(a,b)=>[-8,8].some(x=>a[0]===x&&b[0]===x)||[-6,6].some(z=>a[2]===z&&b[2]===z);
 let area=0;
 for(let i=0;i<idx.length;i+=3){
  const tri=[point(idx[i]),point(idx[i+1]),point(idx[i+2])];area+=Math.abs((tri[1][0]-tri[0][0])*(tri[2][2]-tri[0][2])-(tri[1][2]-tri[0][2])*(tri[2][0]-tri[0][0]))/2;
  for(let j=0;j<3;j++){
   const a=tri[j],b=tri[(j+1)%3],ka=key(a),kb=key(b),k=ka<kb?ka+'|'+kb:kb+'|'+ka;
   assert.ok(Math.abs(a[1]-grade(a[0],a[2]))<1e-6,'sampled grade unchanged');
   if(seen.has(ka))assert.equal(seen.get(ka),a[1],'identical XZ vertex must have identical height');else seen.set(ka,a[1]);
   const edge=edges.get(k)??{a,b,n:0};edge.n++;edges.set(k,edge);
  }
 }
 for(const {a,b,n} of edges.values())assert.equal(n,onBoundary(a,b)?1:2,JSON.stringify({a,b,n}));
 assert.ok(Math.abs(area-16*12)<1e-4,JSON.stringify({area}));assert.ok(idx.length/3<3000);g.dispose();
});
