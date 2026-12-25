// Local public OSM coverage QA. No personal addresses, map pins, or control
// inputs. Run with the same optional atlas mounts as the Atlanta pilot.
import {readFile} from 'node:fs/promises';
import {createAtlantaPlaceIndex,ATLANTA_SEARCH_CATEGORIES} from '../../src/atlanta-place-search.js';
import {AtlantaTileStore,decodeGeoTile} from '../../src/atlanta-tile-store.js';
import {navigationDestination} from '../../src/atlanta-nav-route-client.js';
import {planPublicMapRoute,publicRouteBounds} from '../../src/atlanta-public-route.js';
const atlasRoot=new URL('../../public/atlanta-world-v2/',import.meta.url),placesRoot=new URL('../../public/atlanta-places-v2/',import.meta.url);
const catalog=await decodeGeoTile(await readFile(new URL('places.json.gz',placesRoot)));
const relations=await decodeGeoTile(await readFile(new URL('relations.json.gz',atlasRoot)));
const atlas=await AtlantaTileStore.open('',{fetchBytes:p=>readFile(new URL(p,atlasRoot))}),index=createAtlantaPlaceIndex(catalog);
const fix={point:[-680,-2455],x:-680,z:-2455,headingRad:Math.PI/2,time:1,confidence:.85,accuracyM:5};
const categories=[];
for(const c of ATLANTA_SEARCH_CATEGORIES){
 const matches=catalog.places.filter(p=>c.types.includes(p.category));
 categories.push({label:c.label,namedPlaces:matches.length,within6km:matches.filter(p=>Math.hypot(p.point[0]-fix.x,p.point[1]-fix.z)<=6000).length,nearest:index.search(c.query,{near:fix.point,limit:3}).map(p=>({name:p.name,category:p.category,distanceM:Math.round(p.distanceMetres)}))});
}
async function route(p){
 const destination=navigationDestination(p,null),approach=destination.approach??destination.labelPoint,b=publicRouteBounds(fix,approach,750);
 if(!b||Math.hypot(fix.x-approach.x,fix.z-approach.z)>6050)return {status:'unavailable',reason:'route-outside-bounds'};
 const size=atlas.manifest.tileSizeMetres,cells=[];
 for(let x=Math.floor(b.minX/size);x<=Math.floor(b.maxX/size);x++)for(let z=Math.floor(b.minZ/size);z<=Math.floor(b.maxZ/size);z++)if(atlas.index.has(x+','+z))cells.push([x,z]);
 if(cells.length>230)return {status:'unavailable',reason:'map-budget-exceeded'};
 const roads=new Map();
 for(let i=0;i<cells.length;i+=6){const tiles=await Promise.all(cells.slice(i,i+6).map(([x,z])=>atlas.tile(x,z)));for(const t of tiles)for(const r of t?.roads??[])roads.set(r.id,r);if(roads.size>30000)return{status:'unavailable',reason:'map-budget-exceeded'};}
 const result=planPublicMapRoute([...roads.values()],relations,{fix,now:fix.time,destination,maxDistanceM:6000});
 return result.status==='available'?{status:result.status,approach:result.approach.source,distanceM:Math.round(result.distanceM),edges:result.edges.length}:{status:result.status,reason:result.reason};
}
const routes=[];
for(const query of [...ATLANTA_SEARCH_CATEGORIES.map(c=>c.query),'Ponce City Market','The Varsity','Pancake Social','Starbucks','McDonalds','Piedmont Park']){
 const results=index.search(query,{near:fix.point,limit:1}),p=results[0];if(!p)routes.push({query,status:'no-match'});else routes.push({query,place:p.name,category:p.category,...await route(p)});
}
console.log(JSON.stringify({placeCount:index.count,parkingCount:index.parkingCount,categories,routes},null,2));
