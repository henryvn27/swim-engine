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
