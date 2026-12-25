import test from 'node:test';import assert from 'node:assert/strict';
import {treeExclusions,treeSpacing} from '../src/atlanta-tree-placement.js';
import {CanopyPreview} from '../src/atlanta-canopy-preview.js';
test('trees from area coverage cannot grow through roads or mapped buildings',()=>{
 const blocked=treeExclusions({roads:[{points:[[0,0],[100,0]],tags:{highway:'residential',lanes:'2'}}],buildings:[{polygons:[{outer:[[20,10],[30,10],[30,20],[20,20],[20,10]]}]}]});
 assert.ok(blocked(50,2));assert.ok(blocked(25,15));assert.ok(!blocked(40,12));assert.ok(!blocked(25,25));
});
test('nearby existing surveyed tree suppresses a duplicate guessed trunk',()=>{let g=treeSpacing([{x:0,z:0}]);assert.ok(g.near(2,2));assert.ok(!g.near(8,8));g.add({x:8,z:8});assert.ok(g.near(10,9));});
test('canopy grid decodes only strongly positive cells in requested bounds',async()=>{let raw=new Uint8Array(4096);raw[0]=60;raw[1]=40;let m={tiles:[{tile:[0,0],path:'0'}]};let c=new CanopyPreview(m,async()=>raw);assert.deepEqual(await c.around(4,4,20),[{x:4,z:4,fraction:.6}]);});

test('trunks cannot occupy exact mapped sidewalk or walkway paving',()=>{
 const sidewalk=[0,0,0,0,0,2,10,0,0,10,0,0,0,0,2,10,0,2];
 const walk=[12,0,0,12,0,3,17,0,0,17,0,0,12,0,3,17,0,3];
 const exclude=treeExclusions({pavement:{sidewalk,walkway:walk}});
 assert.equal(exclude(2,1),true);assert.equal(exclude(14,1),true);assert.equal(exclude(5,2.08),true);assert.equal(exclude(5,2.8),false);assert.equal(exclude(11,1),false);
});

test('incremental exclusion index preserves original exact queries over many batches and layers',async()=>{
 const {treeExclusionsWork}=await import('../src/atlanta-tree-placement.js');
 const ring=(x,z,w=8)=>[[x,z],[x+w,z],[x+w,z+w],[x,z+w],[x,z]];
 const buildings=Array.from({length:300},(_,i)=>({polygons:[{outer:ring((i%20)*15,Math.floor(i/20)*15),holes:[ring((i%20)*15+3,Math.floor(i/20)*15+3,2)]}]}));
 const parking=[{polygons:[{outer:ring(400,0)}]},{tags:{parking:'multi-storey'},polygons:[{outer:ring(420,0)}]},{tags:{parking:'underground'},polygons:[{outer:ring(440,0)}]}];
 const triangle=x=>[x,0,-12,x,0,-10,x+8,0,-12,x+8,0,-12,x,0,-10,x+8,0,-10];
 const pavement={sidewalk:Array.from({length:500},(_,i)=>triangle(i*2)).flat()};
 const deeper=x=>triangle(x).map((v,i)=>i%3===2?v-10:v);
 const roadPieces=[{layer:0,vertices:deeper(400)},{layer:1,vertices:deeper(420)},{layer:0,tunnel:true,vertices:deeper(440)},{layer:0,structure:true,vertices:deeper(460)}];
 const input={buildings,parking,pavement,roadPieces},sync=treeExclusions(input),it=treeExclusionsWork(input,73);let next,steps=0;while(!(next=it.next()).done)steps++;
 assert.ok(steps>=17,'multiple small batches actually emitted');const staged=next.value;
 for(let z=-25;z<=230;z+=2.5)for(let x=-5;x<=480;x+=2.5)assert.equal(staged(x,z),sync(x,z),[x,z].join(','));
 assert.equal(staged(1,1),true);assert.equal(staged(4,4),false);assert.equal(staged(404,4),true);assert.equal(staged(424,4),false);assert.equal(staged(444,4),false);assert.equal(staged(404,-21),true);assert.equal(staged(424,-21),false);assert.equal(staged(444,-21),false);assert.equal(staged(464,-21),false);
});
