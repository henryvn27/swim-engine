import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {dmSmithBayIndex,DM_SMITH_BAYS} from '../src/atlanta-dm-smith-bay-clearance.js';
import {landmarkFrame,createAtlantaLandmark} from '../src/atlanta-landmarks.js';
import {fitTreeTravelClearance} from '../src/atlanta-tree-travel-clearance.js';
import {treeCrownBands,TREE_PROFILES} from '../src/atlanta-tree-models.js';

const b=JSON.parse(fs.readFileSync(new URL('../public/atlanta-data/buildings.json',import.meta.url))).find(b=>b.id==='42830677');
const world=[{id:'w42830677',polygons:[{outer:b.ring}]}],f=landmarkFrame(b.ring),c=Math.cos(f.angle),s=Math.sin(f.angle);
const point=(x,z)=>[f.x+c*x-s*z,f.z+s*x+c*z];
const ground=(x,z)=>2+.001*x+.003*z;
const model=createAtlantaLandmark(b,ground,{detail:'near'}),index=dmSmithBayIndex(world,ground);

test('only actual projecting paired public bays contribute bounded oriented obstacles in shared model datum',()=>{
 assert.equal(dmSmithBayIndex([],ground),null);
 for(const bay of DM_SMITH_BAYS){
  const [x,z]=point(bay.x0,(bay.z0+bay.z1)/2),hit=index(x,z,.1);
  assert.equal(hit.length,1);assert(hit[0].distance<1e-6);
  assert.equal(hit[0].lo,model.position.y+bay.lo);assert.equal(hit[0].hi,model.position.y+bay.hi);
  assert.equal(hit[0].kind,'dm-smith-public-bay');
 }
 // No arbitrary west facade enlargement or unrelated entrance/trees.
 assert.deepEqual(index(...point(-16.05,0),.4),[]);
 assert.deepEqual(index(...point(16,-10.25),.4),[]);
 assert.deepEqual(index(...point(-22,-10.25),1),[]);
});
test('existing crown fit respects actual bay vertical band without moving trunks or trimming high/unrelated crowns',()=>{
 const [x,z]=point(-17.5,10.25),tree={x,z,cx:x,cz:z,height:9,crownBase:2.5,radius:3,crownRadius:3,visualProfile:'elm'};
 const renderGround=model.position.y;
 const fit=t=>fitTreeTravelClearance(t,renderGround,index,treeCrownBands('elm'),TREE_PROFILES.elm.base);
 const trimmed=fit(tree);assert(trimmed.travelTrimmed&&!trimmed.travelClearanceUnresolved);assert.equal(trimmed.x,tree.x);assert.equal(trimmed.z,tree.z);assert.equal(trimmed.height,tree.height);assert.equal(trimmed.radius,tree.radius);
 const high={...tree,height:22,crownBase:14};assert.equal(fit(high),high);
 const [a,b]=point(-17.5,0),unrelated={...tree,x:a,z:b,cx:a,cz:b};
 assert.equal(fit(unrelated),unrelated);
 model.traverse(o=>o.geometry?.dispose());
});
