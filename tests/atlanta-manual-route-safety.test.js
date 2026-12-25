import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import zlib from 'node:zlib';
import {createAtlantaPlaceIndex,parkingAccess} from '../src/atlanta-place-search.js';
import {navigationDestination,makeAtlantaRouteClient} from '../src/atlanta-nav-route-client.js';
import {manualRouteAction,requestAtlantaManualRoute} from '../src/atlanta-manual-route.js';

const place={id:'w100',name:'Public Shop',point:[10,10],parkingLinks:[{id:'w104',relation:'r1'}]};
const park=(id,access,extra={})=>({id,kind:'parking',category:'parking',point:[11,10],access,...extra});
test('restrict parking access and clearly separate unknown and associated customer access',()=>{
 for(const access of ['private','no','permit','delivery','restricted','residents','staff','destination'])assert.equal(parkingAccess(place,park('w101',access)).visible,false);
 assert.equal(parkingAccess(place,park('w101','yes',{motorcar:'no'})).visible,false);
 assert.equal(parkingAccess(place,park('w101','yes',{vehicle:'permit'})).visible,false);
 assert.equal(parkingAccess(place,park('w101','yes',{name:'Loading Dock'})).visible,false);
 assert.equal(parkingAccess(place,park('w101','customers')).visible,false);
 assert.equal(parkingAccess(place,park('w104','customers')).classification,'customers');
 assert.equal(parkingAccess(place,park('w104','customers')).routeAllowed,true);
 assert.equal(parkingAccess(place,park('w105',undefined)).classification,'unknown');
 assert.equal(parkingAccess(place,park('w105',undefined)).routeAllowed,false);
 assert.equal(parkingAccess(place,park('w106','yes')).routeAllowed,true);
});
test('injected restricted or unknown parking cannot start a route worker or infer entrance',async()=>{
 const invalid=[park('w101','delivery'),park('w102','permit'),park('w103','yes',{motor_vehicle:'no'}),park('w105',undefined),park('w106','customers',{association:'osm_relation'})];
 const client=makeAtlantaRouteClient('unused');
 for(const p of invalid){
  assert.throws(()=>navigationDestination(place,p),/parking/i);
  assert.equal((await client.route({x:0,z:0},place,p)).reason,'parking-access-unverified');
 }
 const dest=navigationDestination(place,park('w107','yes'));
 assert.equal(dest.approach.way,undefined);assert.equal(dest.approachName,'Public street near mapped parking');assert.ok(!('parkingAuthorized'in dest));
});
test('public catalog examples omit restricted facilities and retain explicitly labeled unknown data',async t=>{
 let raw;try{raw=await fs.readFile(new URL('../public/atlanta-places-v2/places.json.gz',import.meta.url));}catch(e){if(e.code==='ENOENT')return t.skip('optional local public catalog unavailable');throw e;}
 const index=createAtlantaPlaceIndex(JSON.parse(zlib.gunzipSync(raw)));
 for(const q of ['High Museum of Art','Fox Theatre','Centennial Olympic Park','Ponce City Market']){
  const p=index.search(q)[0];assert.ok(p);
  const all=index.parkingFor(p.id);
  assert.ok(all.every(x=>!['delivery','permit','restricted','private','no'].includes(x.access)));
  assert.ok(all.every(x=>x.parkingAccess?.label));
  assert.ok(all.filter(x=>x.parkingAccess.classification==='unknown').every(x=>!x.parkingAccess.routeAllowed));
 }
});
const route={status:'available',points:[[0,0],[100,0]],polyline:[[0,0],[100,0]],edges:[{start:[0,0],end:[100,0],name:'Road'}],approach:{point:[100,0],source:'mapped-public-way'},distanceM:100};
const active={route,selected:place,parking:null};
const gps=(x,z)=>({point:[x,z],x,z,headingRad:1,time:2,confidence:.85,accuracyM:5});
test('old active route far from current simulated fix requests recalculation not resume',()=>{
 assert.equal(manualRouteAction(route,active,place,null,gps(30,50)),'recalculate');
 assert.equal(manualRouteAction(route,active,place,null,gps(30,5)),'resume');
 assert.equal(manualRouteAction(route,active,place,null,null),'recalculate');
 assert.equal(manualRouteAction({...route},active,place,null,gps(30,50)),'start');
 assert.equal(manualRouteAction(null,active,place,null,gps(30,50)),'calculate');
});
test('reroute actually requests a fresh observed fix and replaces active route only on success',async()=>{
 let calls=0,seen=null;const next={...route,polyline:[[30,50],[100,0]],distanceM:86};
 const r=await requestAtlantaManualRoute({mode:'recalculate',active,selected:place,parking:null,getFix:()=>{calls++;return gps(30,50)},isCurrent:()=>true,requestRoute:async(f,p,k)=>{seen=[f,p,k];return next;}});
 assert.equal(calls,1);assert.deepEqual(seen,[gps(30,50),place,null]);assert.equal(r.status,'available');assert.equal(r.active.selected,place);assert.deepEqual(r.active.route.points,next.polyline);assert.equal(active.route,route);
});
test('stale generation, unavailable route, exception or missing fix retains old active guidance',async()=>{
 for(const [params,status] of [
  [{requestRoute:async()=>({status:'unavailable',reason:'no-bounded-public-route'})},'unavailable'],
  [{requestRoute:async()=>{throw Error('offline')}},'unavailable'],
  [{getFix:()=>null},'unavailable'],
  [{isCurrent:(()=>{let n=0;return()=>++n===1;})()},'stale']
 ]){
  const r=await requestAtlantaManualRoute({mode:'recalculate',active,selected:place,parking:null,getFix:()=>gps(30,50),isCurrent:()=>true,requestRoute:async()=>route,...params});
  assert.equal(r.status,status);assert.equal(r.active,active);assert.equal(active.route,route);
 }
});
test('actual local public route recalculates from a different simulated GPS fix while preserving the verified PCM approach',async t=>{
 let raw,rels;const base=new URL('../public/atlanta-world-v2/',import.meta.url);
 try{raw=await fs.readFile(new URL('../public/atlanta-places-v2/places.json.gz',import.meta.url));rels=await fs.readFile(new URL('relations.json.gz',base));}catch(e){if(e.code==='ENOENT')return t.skip('optional local public data absent');throw e;}
 const {AtlantaTileStore,decodeGeoTile}=await import('../src/atlanta-tile-store.js'),{planPublicMapRoute}=await import('../src/atlanta-public-route.js');
 const i=createAtlantaPlaceIndex(JSON.parse(zlib.gunzipSync(raw))),pcm=i.byId.get('w184803195');
 // These actual nearby garage markers do not prove public parking/entrance.
 for(const id of ['n10009673652','n10009673651','n12645519573']){const p=i.parkingFor(pcm.id).find(k=>k.id===id);assert.ok(p);assert.equal(p.parkingAccess.routeAllowed,false);}
 const store=await AtlantaTileStore.open('',{fetchBytes:p=>fs.readFile(new URL(p,base))}),data=await store.around(660,-2480,2200),relations=await decodeGeoTile(rels);
 const oldFix={point:[-680,-2455],x:-680,z:-2455,headingRad:Math.PI/2,time:1,confidence:.85,accuracyM:5},fresh={point:[230,-2800],x:230,z:-2800,headingRad:0,time:2,confidence:.85,accuracyM:5};
 const old=planPublicMapRoute(data.roads,relations,{fix:oldFix,now:oldFix.time,destination:navigationDestination(pcm)});assert.equal(old.status,'available');
 const route={...old,points:old.polyline},active={route,selected:pcm,parking:null};assert.equal(manualRouteAction(route,active,pcm,null,fresh),'recalculate');
 const result=await requestAtlantaManualRoute({mode:'recalculate',active,selected:pcm,parking:null,getFix:()=>fresh,isCurrent:()=>true,requestRoute:async(f,p,k)=>planPublicMapRoute(data.roads,relations,{fix:f,now:f.time,destination:navigationDestination(p,k)})});
 assert.equal(result.status,'available');assert.equal(result.route.approach.way,'334574750');assert.equal(result.route.approach.source,'mapped-public-way');assert.notEqual(result.route.start.edgeId,old.start.edgeId);
 assert.ok(Math.abs(result.route.distanceM-2070.0051923513006)<1e-6);assert.ok(Math.abs(old.distanceM-3020.9798891381115)<1e-6);assert.equal(result.active.selected,pcm);assert.equal(active.route,route);
});
test('actual asynchronous selection generation invalidation ignores late success and retains old active route',async()=>{
 let generation=1,finish;
 const pending=requestAtlantaManualRoute({mode:'recalculate',active,selected:place,parking:null,getFix:()=>gps(30,50),isCurrent:()=>generation===1,requestRoute:()=>new Promise(resolve=>finish=resolve)});
 generation=2;finish({...route,polyline:[[30,50],[100,0]]});const r=await pending;
 assert.equal(r.status,'stale');assert.equal(r.active,active);assert.equal(active.route,route);
});
test('new destination Directions computes a preview without replacing existing active guidance',async()=>{
 const another={id:'w200',name:'Another public shop',point:[20,20]};
 const r=await requestAtlantaManualRoute({mode:'calculate',active,selected:another,parking:null,getFix:()=>gps(30,50),isCurrent:()=>true,requestRoute:async()=>route});
 assert.equal(r.status,'available');assert.equal(r.active,active);assert.equal(active.selected,place);
});
