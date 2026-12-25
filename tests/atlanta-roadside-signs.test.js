import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {postedMph,streetLegend,planAtlantaRoadsideSigns,createAtlantaRoadsideSignView} from '../src/atlanta-roadside-signs.js';
import {collectAtlantaSignalSites,createAtlantaSignalHardware,createSignalViewAssets,createAtlantaStaticSignalView} from '../src/atlanta-ambient-signal-view.js';
import {buildRoadSurfaces,mergeSurfaceTriangles} from '../src/atlanta-road-network.js';
import {prepareGroundIndex,meshHeightNear} from '../src/atlanta-physical-region.js';
import {elevationSampler} from '../src/atlanta-terrain.js';
const road=(id,nodes,points,tags={})=>({id,osmWay:id,nodes,points,tags:{highway:'secondary',lanes:'2',...tags}});
test('visual sign text uses only explicit supported MPH tags, including directional values, and preserves actual street legends',()=>{
 assert.equal(postedMph({maxspeed:'35 mph'}),35);
 assert.equal(postedMph({maxspeed:'35 mph','maxspeed:forward':'25 mph'},true),25);
 assert.equal(postedMph({maxspeed:'35 mph','maxspeed:forward':'25 mph'},false),35);
 for(const raw of ['25','40 km/h','signals','none','30;35 mph',''])assert.equal(postedMph({maxspeed:raw}),null);
 assert.equal(postedMph({maxspeed:'35 mph','maxspeed:conditional':'20 mph @ (school hours)'}),null);
 assert.equal(streetLegend('North Avenue Northwest'),'North Ave NW');
 assert.equal(streetLegend('Centennial Olympic Park Drive Northwest'),'Centennial Olympic Park Dr NW');
});
test('actual mapped control signs, named streets and explicitly mapped inactive construction have clear road bases',()=>{
 const a=road('a',['a','n','b'],[[-65,0],[0,0],[65,0]],{name:'Alpha Street',maxspeed:'25 mph'}),
 b=road('b',['c','n','d'],[[0,-65],[0,0],[0,65]],{name:'Beta Avenue'}),
 controls=[{id:'n',point:[0,0],connected:true,tags:{highway:'stop'}}],paths=[{id:'site',category:'inactive',points:[[30,22],[48,22],[65,22]],tags:{highway:'construction'}},{id:'fake',category:'inactive',points:[[30,0],[65,0]],tags:{highway:'construction'}},{id:'proposed',category:'inactive',points:[[20,24],[20,45]],tags:{highway:'proposed'}}];
 const q=buildRoadSurfaces([a,b],()=>0,{controls}),district={roadGround:prepareGroundIndex(mergeSurfaceTriangles(q.pieces)),terrainAt:()=>0};
 const plan=planAtlantaRoadsideSigns({roads:[a,b],controls,paths},district,0,0);
 assert.ok(plan.signs.some(v=>v.kind==='street'&&v.blades.map(b=>b.text).join('|')==='Alpha St|Beta Ave'));
 assert.ok(plan.signs.some(v=>v.kind==='speed'&&v.mph===25));
 assert.ok(plan.signs.some(v=>v.kind==='stop'&&v.source.node==='n'));
 assert.ok(plan.cones.length>0&&plan.cones.every(v=>v.source.wayId==='site'));
 for(const v of [...plan.signs,...plan.cones])for(const [sx,sz] of [[0,0],[-.36,0],[.36,0],[0,-.36],[0,.36]])assert.equal(meshHeightNear([district.roadGround],v.x+sx,v.z+sz,v.roadY??v.y,1.25),null);
 const view=createAtlantaRoadsideSignView(plan);assert.equal(view.userData.signs,plan.signs.length);assert.equal(view.userData.cones,plan.cones.length);assert.ok(view.children.length>=4);
 view.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
});
test('actual source North Avenue and Spring intersection yields both names, not invented placeholders',async()=>{
 const load=async p=>JSON.parse(await readFile(new URL('../public/atlanta-data/'+p+'.json',import.meta.url)));
 const [all,controls,terrain]=await Promise.all([load('roads'),load('controls'),load('terrain')]),cx=-140.81,cz=-2464.72,roads=all.filter(r=>r.points.some(p=>Math.hypot(p[0]-cx,p[1]-cz)<650));
 const e=elevationSampler(terrain,300),q=buildRoadSurfaces(roads,e,{controls}),district={roadGround:prepareGroundIndex(mergeSurfaceTriangles(q.nearby(cx,cz,500))),terrainAt:e};
 const sites=collectAtlantaSignalSites({roads,controls},district,cx,cz),plan=planAtlantaRoadsideSigns({roads,controls,paths:[]},district,cx,cz,{reservedPoles:sites.map(r=>r.site)}),street=plan.signs.find(v=>v.kind==='street'&&v.source.node==='69259129');
 assert.ok(street);assert.deepEqual(street.blades.map(b=>b.text),['North Ave NW','Spring St NW']);
 assert.ok(plan.signs.some(v=>v.kind==='speed'&&v.source.raw==='25 mph'));
 assert.ok(plan.signs.every(v=>v.kind!=='speed'||v.source.raw.endsWith('mph')));
 for(const v of plan.signs){assert.equal(meshHeightNear([district.roadGround],v.x,v.z,v.roadY,1.25),null);assert.ok(sites.every(r=>Math.hypot(v.x-r.site.x,v.z-r.site.z)>=2.8-1e-6));}
 console.log('actual nearby sign count',plan.signs.length);
});

test('modeled mast-arm hardware is directional, has overhead clearance and batched static draws',()=>{
 const site={x:0,y:0,z:0,roadY:.1,offset:7},spec={width:9.45,oneWay:0},assets=createSignalViewAssets(),h=createAtlantaSignalHardware(site,spec,0,assets);
 assert.ok(h.lights.green.position.y-.135>.1+5.05);assert.ok(h.lights.green.position.x<-.5);
 const staticView=createAtlantaStaticSignalView(Array.from({length:12},(_,i)=>({site:{...site,x:i*20},spec,yaw:0})));
 assert.ok(staticView.children.length<=6);assert.ok(staticView.children.every(m=>m.isInstancedMesh&&m.count===12));assets.dispose();staticView.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
});
