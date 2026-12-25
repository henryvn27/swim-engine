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
