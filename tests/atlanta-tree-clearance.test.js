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
