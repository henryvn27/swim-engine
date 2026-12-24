import test from 'node:test';
import assert from 'node:assert/strict';
import {laneSpec,grade,buildingHeight,ribbon,directedGraph} from '../src/atlanta-world-geometry.js';
test('lane counts and widths retain source provenance',()=>{
  let l=laneSpec({highway:'motorway',oneway:'yes',lanes:'5'});
  assert.equal(l.forward,5); assert.equal(l.backward,0); assert.equal(l.laneCountSource,'osm'); assert.equal(l.widthSource,'estimated');
  l=laneSpec({highway:'primary',oneway:'-1',lanes:'2',width:'7 m'});assert.equal(l.backward,2);assert.equal(l.width,7);assert.equal(l.widthSource,'osm');
  l=laneSpec({highway:'residential'});assert.equal(l.lanes,2);assert.equal(l.laneCountSource,'estimated');
});
test('grade and heights distinguish actual tags and estimates',()=>{assert.equal(grade({bridge:'yes',layer:'2'}).layer,2);assert.equal(grade({tunnel:'yes'}).deckOffset,-5.5);assert.equal(buildingHeight({height:'82'}).height,82);assert.equal(buildingHeight({}).source,'estimated');assert.equal(buildingHeight({'building:levels':'12.5'}).height,41.25);assert.equal(buildingHeight({'building:levels':'19.5'}).source,'estimated from osm levels');});
test('ribbon geometry finite with repeated vertices and sharp turns',()=>{let v=ribbon([[0,0],[0,0],[0,10],[10,10],[10,0]],7); assert.equal(v.length,54);assert.ok(v.every(Number.isFinite));});
test('crossing without common node remains disconnected and -1 is reverse',()=>{const g=directedGraph([{osmWay:'1',nodes:['a','b'],tags:{oneway:'yes'}},{osmWay:'2',nodes:['c','d'],tags:{oneway:'-1'}}]);assert.deepEqual(g.get('a'),[{to:'b',way:'1'}]);assert.equal(g.has('b'),false);assert.deepEqual(g.get('d'),[{to:'c',way:'2'}]);assert.equal(g.has('c'),false);});
test('full OSM extract preserves both directed Perimeter carriageway loops',async()=>{
 const {readFile}=await import('node:fs/promises');
 const roads=JSON.parse(await readFile(new URL('../public/atlanta-data/roads.json',import.meta.url)));
 const perimeter=roads.filter(r=>r.tags.highway==='motorway'&&r.tags.ref?.split(';').some(v=>v.trim()==='I 285'));
 assert.ok(perimeter.length>400);
 const graph=directedGraph(perimeter),visited=new Set(),loops=[];
 for(const a of graph.keys()){
  if(visited.has(a))continue;
  let node=a,n=0;
  do {assert.equal(visited.has(node),false);visited.add(node);assert.equal(graph.get(node)?.length,1);node=graph.get(node)[0].to;n++;}while(node!==a);
  loops.push(n);
 }
 assert.equal(loops.length,2); assert.ok(loops.every(n=>n>1000));
});
