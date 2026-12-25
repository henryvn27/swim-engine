import {test} from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {planPublicMapRoute,publicRouteBounds} from '../src/atlanta-public-route.js';import {buildAmbientGraph} from '../src/atlanta-ambient-routes.js';import {publicMotorRoad} from '../src/atlanta-world-geometry.js';import {AtlantaTileStore,decodeGeoTile} from '../src/atlanta-tile-store.js';
const way=(id,nodes,points,tags={})=>({id,osmWay:id,nodes,points,tags:{highway:'residential',oneway:'yes',...tags}});
const a=way('a',['s','j'],[[0,0],[0,100]]),b=way('b',['j','g'],[[0,100],[100,100]]),d=way('d',['j','k'],[[0,100],[0,200]]),e=way('e',['k','g'],[[0,200],[100,100]]),f=way('f',['g','h'],[[100,100],[100,200]]),priv=way('p',['j','h'],[[0,100],[100,200]],{motor_vehicle:'private'});
const roads=[a,b,d,e,f,priv],fix={x:0,z:20,headingRad:0,time:1,confidence:.85,accuracyM:5},destination={label:'Market',labelPoint:{x:125,z:150},approach:{x:100,z:150,way:'f'}},options={fix,now:1,destination};
const member=(role,ref,type='w')=>({role,ref,type}),rule=(type,from,to,extra={})=>({id:'rule',complete:true,tags:{type:'restriction',restriction:type,...extra},members:[member('from',from),member('via','j','n'),member('to',to)]});
function verify(roads,relations,result){const g=buildAmbientGraph(roads,relations);assert.equal(result.status,'available');assert.equal(result.scope,'public-map-only');assert.equal(result.approach.parkingAuthorized,false);assert.deepEqual(result.polyline[0],result.start.point);assert.deepEqual(result.polyline.at(-1),result.approach.point);assert(Math.abs(result.distanceM-result.edges.reduce((s,e)=>s+e.distanceM,0))<1e-7);for(let i=0;i<result.edges.length;i++){const v=result.edges[i],edge=g.edgeById.get(v.id);assert(edge&&g.canStart(edge)&&v.fromFraction>=0&&v.toFraction<=1&&v.toFraction>=v.fromFraction);assert(publicMotorRoad(roads.find(r=>r.osmWay===v.way)));if(i){const prev=result.edges[i-1];assert.equal(prev.toNode,v.fromNode);assert.deepEqual(prev.end,v.start);assert(g.permits(g.edgeById.get(prev.id),edge));}}}
test('route clips the initial and final directed edges and keeps the POI marker separate',()=>{const p=planPublicMapRoute(roads,[],options);verify(roads,[],p);assert.deepEqual(p.edges.map(e=>e.way),['a','b','f']);assert.equal(p.distanceM,230);assert.deepEqual(p.labelPoint,[125,150]);assert.equal(p.approach.source,'mapped-public-way');assert.equal(p.start.fraction,.2);assert.equal(p.approach.fraction,.5);assert.deepEqual(p,planPublicMapRoute(roads,[],options));});
test('incoming edge state finds a legal detour without passing private or restricted turns',()=>{const r=[rule('no_right_turn','a','b')],p=planPublicMapRoute(roads,r,options);verify(roads,r,p);assert.deepEqual(p.edges.map(e=>e.way),['a','d','e','f']);assert(p.distanceM>300);const only=[rule('only_right_turn','a','b')];assert.deepEqual(planPublicMapRoute(roads,only,options).edges.map(e=>e.way),['a','b','f']);const unknown=[rule('no_right_turn','a','b',{'restriction:conditional':'no_right_turn @ (Mo-Fr)'})];assert.equal(planPublicMapRoute(roads,unknown,options).status,'unavailable');});
test('shortest arrival at a junction cannot hide a longer arrival with a different permitted incoming edge',()=>{
 const r=[{...rule('no_right_turn','b','f'),members:[member('from','b'),member('via','g','n'),member('to','f')]}],p=planPublicMapRoute(roads,r,options);verify(roads,r,p);assert.deepEqual(p.edges.map(e=>e.way),['a','d','e','f']);
});
test('disconnected crossing, wrong-way, private destination and stale or ambiguous observed positions do not guess',()=>{
 const crossing=way('cross',['x','y'],[[-100,50],[100,50]],{bridge:'yes'});assert.equal(planPublicMapRoute([a,crossing],[],{...options,destination:{label:'Cross',approach:{x:50,z:50,way:'cross'}}}).status,'unavailable');
 assert.equal(planPublicMapRoute([a],[],{...options,fix:{...fix,headingRad:Math.PI},destination:{label:'One way',approach:{x:0,z:90,way:'a'}}}).status,'unavailable');
 assert.equal(planPublicMapRoute(roads,[],{...options,destination:{label:'Private',approach:{x:20,z:120,way:'p'}}}).reason,'public-approach-unavailable');
 assert.equal(planPublicMapRoute(roads,[],{...options,now:4}).reason,'position-uncertain');assert.equal(planPublicMapRoute(roads,[],{...options,fix:{...fix,accuracyM:30}}).reason,'position-uncertain');
 const parallel=way('deck',['u','v'],[[3,0],[3,100]],{bridge:'yes'});assert.equal(planPublicMapRoute([...roads,parallel],[],options).reason,'position-not-unambiguously-mapped');
});
test('only a nearby unambiguous public street is an estimated business approach; not parking',()=>{
 const p=planPublicMapRoute(roads,[],{...options,destination:{label:'Shop',labelPoint:{x:110,z:150}}});verify(roads,[],p);assert.equal(p.approach.source,'estimated-public-street');assert.equal(p.approach.way,'f');assert.deepEqual(p.labelPoint,[110,150]);assert.deepEqual(p.approach.point,[100,150]);
 const motorway=way('motor',['g','m'],[[100,100],[300,100]],{highway:'motorway'});assert.equal(planPublicMapRoute([...roads,motorway],[],{...options,destination:{label:'Shop',labelPoint:{x:250,z:105}}}).reason,'public-approach-unavailable');
 const service=way('service',['g','m'],[[100,100],[300,100]],{highway:'service'});assert.equal(planPublicMapRoute([...roads,service],[],{...options,destination:{label:'Shop',labelPoint:{x:250,z:105}}}).reason,'public-approach-unavailable');
 assert.equal(planPublicMapRoute(roads,[],{...options,destination:{label:'Far',labelPoint:{x:150,z:150}}}).reason,'public-approach-unavailable');
});
test('bounded path, explicit approach and search budget fail closed; no partial route success',()=>{
 assert.equal(planPublicMapRoute(roads,[],{...options,maxDistanceM:100}).status,'unavailable');assert.equal(planPublicMapRoute(roads,[],{...options,maxExpanded:1}).reason,'search-budget-exceeded');assert.equal(planPublicMapRoute(roads,null,options).reason,'map-data-unavailable');assert.equal(planPublicMapRoute(roads,[],{...options,destination:{label:'No location'}}).reason,'mapped-public-approach-required');assert.equal(publicRouteBounds(fix,destination.approach,50),null);assert.equal(planPublicMapRoute(roads,[],{...options,corridorPaddingM:5000}).reason,'route-outside-bounds');
 const same=planPublicMapRoute([a],[],{...options,destination:{label:'Same road',approach:{x:0,z:80,way:'a'}}});assert(Math.abs(same.distanceM-60)<1e-7);assert.equal(planPublicMapRoute([a],[],{...options,destination:{label:'Behind',approach:{x:0,z:5,way:'a'}}}).status,'unavailable');
});
test('real local OSM tile graph connects quantized Georgia Tech start to mapped PCM entrance',async t=>{
 const base=process.env.ATLANTA_ROUTE_TILE_ROOT?pathToFileURL(resolve(process.env.ATLANTA_ROUTE_TILE_ROOT)+'/'):new URL('../public/atlanta-world-v2/',import.meta.url);let relations;try{relations=await decodeGeoTile(await readFile(new URL('relations.json.gz',base)));}catch(err){if(err.code==='ENOENT')return t.skip('optional local ODbL atlas absent');throw err;}
 const store=await AtlantaTileStore.open('',{fetchBytes:p=>readFile(new URL(p,base))}),data=await store.around(660,-2480,2200);
 const fix={x:-680,z:-2455,headingRad:Math.PI/2,time:1,confidence:.85,accuracyM:5},destination={label:'Ponce City Market',labelPoint:{x:2030,z:-2610},approach:{x:1995.3,z:-2518.38,way:'334574750'}},p=planPublicMapRoute(data.roads,relations,{fix,now:1,destination});
 verify(data.roads,relations,p);assert(data.roads.length>9000&&relations.length>2900);assert.equal(p.approach.way,'334574750');assert.deepEqual(p.approach.point,[1995.3,-2518.38]);assert(p.distanceM>2600&&p.distanceM<3500);assert(p.edges.length>100);console.log('PCM public graph route',p.distanceM.toFixed(2)+'m',p.edges.length+' directed edges',p.expanded+' expansions');
});

const subdivided=way('short',['a','b','c','d'],[[0,0],[0,12],[0,18],[0,50]]);
const shortFix={x:.4,z:13.5,headingRad:0,time:1,confidence:.85,accuracyM:5};
const shortOpts={fix:shortFix,now:1,destination:{label:'Public road approach',approach:{x:0,z:35,way:'short'}}};
test('short ordinary one-way source subdivisions retain the nearest genuine interior projection',()=>{
 const p=planPublicMapRoute([subdivided],[],shortOpts);verify([subdivided],[],p);assert.equal(p.start.edgeId,'short:b:c');assert.equal(p.start.fraction,.25);assert.equal(p.start.snapDistanceM,.4);assert.equal(p.distanceM,21.5);
 // Multiple tiny subdivisions are allowed only along the same bounded
 // actual directed chain, not by their Euclidean proximity alone.
 const tiny=way('tiny',['a','b','c','d','e'],[[0,0],[0,12],[0,15],[0,16],[0,50]]);
 const q={...shortOpts,destination:{label:'Road',approach:{x:0,z:35,way:'tiny'}}};
 assert.equal(planPublicMapRoute([tiny],[],q).start.edgeId,'tiny:b:c');
});
test('source subdivision equivalence rejects permitted branches, additional arrivals, and restriction nodes',()=>{
 const out=way('branch',['b','x'],[[0,12],[50,12]]),incoming=way('branch-in',['x','c'],[[50,18],[0,18]]);
 const noRoute=(roads,rules=[])=>assert.equal(planPublicMapRoute(roads,rules,shortOpts).reason,'position-not-unambiguously-mapped');
 noRoute([subdivided,out]);noRoute([subdivided,incoming]);
 const transit={id:'restricted',complete:true,tags:{type:'restriction',restriction:'only_straight_on'},members:[member('from','short'),member('via','b','n'),member('to','short')]};
 noRoute([subdivided],[transit]); // even explicitly permitted is not unambiguous subdivision
 noRoute([{...subdivided,tags:{...subdivided.tags,oneway:'no'}}]);
});
test('source subdivision equivalence rejects grade-separated and spatially nearby competing roads and interior projections',()=>{
 for(const tags of [{bridge:'yes'},{tunnel:'yes'},{layer:'1'}])assert.equal(planPublicMapRoute([{...subdivided,tags:{...subdivided.tags,...tags}}],[],shortOpts).reason,'position-not-unambiguously-mapped');
 const nearby=way('nearby',['u','v'],[[2,0],[2,50]]);
 assert.equal(planPublicMapRoute([subdivided,nearby],[],shortOpts).reason,'position-not-unambiguously-mapped');
 const sameSourceFolded=way('short',['a','b','c','d','e','f'],[[0,0],[0,12],[0,18],[6,18],[3,12],[3,32]]);
 assert.equal(planPublicMapRoute([sameSourceFolded],[],shortOpts).reason,'position-not-unambiguously-mapped');
 assert.equal(planPublicMapRoute([subdivided],[],{...shortOpts,fix:{...shortFix,headingRad:Math.PI}}).reason,'position-not-unambiguously-mapped');
 // A farther parallel opposite-direction chain must not become plausible
 // merely because its own endpoint subdivisions can be collapsed.
 assert.equal(planPublicMapRoute([subdivided],[],{...shortOpts,fix:{...shortFix,x:3,accuracyM:2}}).reason,'position-not-unambiguously-mapped');
});
test('actual source PCM parking-start fresh GNSS routes to Varsity and a nearby public business, but wrong-way starts do not guess',async t=>{
 const base=new URL('../public/atlanta-world-v2/',import.meta.url);let relations,raw;try{relations=await decodeGeoTile(await readFile(new URL('relations.json.gz',base)));raw=await decodeGeoTile(await readFile(new URL('../public/atlanta-places-v2/places.json.gz',import.meta.url)));}catch(err){if(err.code==='ENOENT')return t.skip('optional local ODbL atlas absent');throw err;}
 const {createAtlantaPlaceIndex}=await import('../src/atlanta-place-search.js'),{navigationDestination}=await import('../src/atlanta-nav-route-client.js');
 const ix=createAtlantaPlaceIndex(raw),store=await AtlantaTileStore.open('',{fetchBytes:p=>readFile(new URL(p,base))});
 const data=await store.around(970,-2500,2200),fix={x:1995,z:-2520,headingRad:Math.PI,time:1,confidence:.85,accuracyM:5},options={fix,now:1};
 for(const [id,name,declaredWay,minimum,maximum] of [['w38977297','The Varsity','562662277',2500,2600],['n1953362217','Chipotle',null,680,750]]){
  const p=ix.byId.get(id);assert.equal(p?.name,name);const destination=navigationDestination(p),result=planPublicMapRoute(data.roads,relations,{...options,destination});verify(data.roads,relations,result);assert.equal(result.start.edgeId,'334574750:6016404304:9749188898');assert.ok(Math.abs(result.start.fraction-.24812239884564505)<1e-9);assert.ok(Math.abs(result.start.snapDistanceM-.3648060249626742)<1e-9);assert(result.distanceM>minimum&&result.distanceM<maximum);assert.equal(result.approach.source,declaredWay?'mapped-public-way':'estimated-public-street');if(declaredWay)assert.equal(result.approach.way,declaredWay);
  assert.equal(planPublicMapRoute(data.roads,relations,{...options,fix:{...fix,headingRad:0},destination}).reason,'position-not-unambiguously-mapped');
 }
 // Existing Varsity parking-start orientation faces the wrong direction
 // along the mapped one-way source approach, not a subdivision ambiguity.
 const varsFix={...fix,x:-165,z:-2465};assert.equal(planPublicMapRoute(data.roads,relations,{fix:varsFix,now:1,destination:navigationDestination(ix.byId.get('w184803195'))}).reason,'position-not-unambiguously-mapped');
});
