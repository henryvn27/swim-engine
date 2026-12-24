// Worker for public navigation UI only. Does not import any physics,
// perception or vehicle controller, and never receives a scene object.
import {AtlantaTileStore,decodeGeoTile} from './atlanta-tile-store.js';
import {publicRouteBounds,planPublicMapRoute} from './atlanta-public-route.js';
import {atlantaDataPaths} from './atlanta-data-root.js';
let atlas=null,relations=null,activeRoot=null;
self.onmessage=async ({data:m})=>{
 try{
  if(!m?.root||!m.fix||!m.destination)throw Error('Invalid public route request');
  if(activeRoot!==m.root){const p=atlantaDataPaths(m.root);atlas=await AtlantaTileStore.open(p.world);relations=await fetch(p.relations).then(r=>{if(!r.ok)throw Error('Restriction atlas unavailable');return r.arrayBuffer()}).then(decodeGeoTile);activeRoot=m.root}
  const approach=m.destination.approach??m.destination.labelPoint,b=publicRouteBounds(m.fix,approach,750);
  const fail=reason=>self.postMessage({id:m.id,result:{status:'unavailable',reason}});
  if(!b||Math.hypot(m.fix.x-approach.x,m.fix.z-approach.z)>6050)return fail('route-outside-bounds');
  const size=atlas.manifest.tileSizeMetres,cells=[];
  for(let x=Math.floor(b.minX/size);x<=Math.floor(b.maxX/size);x++)for(let z=Math.floor(b.minZ/size);z<=Math.floor(b.maxZ/size);z++)if(atlas.index.has(x+','+z))cells.push([x,z]);
  if(cells.length>230)return fail('map-budget-exceeded');
  const table=new Map();
  for(let i=0;i<cells.length;i+=6){
   const tiles=await Promise.all(cells.slice(i,i+6).map(([x,z])=>atlas.tile(x,z)));
   for(const t of tiles)for(const r of t?.roads??[])table.set(r.id,r);
   if(table.size>30000)return fail('map-budget-exceeded');
  }
  const roads=[...table.values()],result=planPublicMapRoute(roads,relations,{fix:m.fix,now:m.fix.time,destination:m.destination,maxDistanceM:6000});
  if(result.status==='available')result.mapRoads=roads.map(r=>({points:r.points,tags:{highway:r.tags.highway,name:r.tags.name,ref:r.tags.ref}}));
  self.postMessage({id:m.id,result});
 }catch(e){self.postMessage({id:m?.id,result:{status:'unavailable',reason:'map-data-unavailable',diagnostic:String(e)}})}
};
