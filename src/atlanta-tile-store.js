// Shared lazy tile cache for SWIM and FSD; coordinates are projected metres.
// No user location history, personal metadata or map truth enters perception.
const key=(x,z)=>x+','+z;
export async function decodeGeoTile(bytes){
 let data=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
 if(data[0]===0x1f&&data[1]===0x8b){
  const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
  data=new Uint8Array(await new Response(stream).arrayBuffer());
 }
 return JSON.parse(new TextDecoder().decode(data));
}
export class AtlantaTileStore{
 constructor(manifest,{fetchBytes,maxCached=48,batchSize=4}={}){
  if(![1,2].includes(manifest.schema)||manifest.tileSizeMetres!==512||!Array.isArray(manifest.tileIndex))throw Error('Unsupported Atlanta tile manifest');
  this.manifest=manifest;this.layers=manifest.schema===2?['roads','paths','buildings','controls']:['landcover','water','parking','vegetation','streetFurniture','barriers','landmarks','walkways','rail','buildingStyle'];this.fetchBytes=fetchBytes;this.maxCached=maxCached;this.batchSize=batchSize;this.cache=new Map();this.pending=new Map();this.index=new Map(manifest.tileIndex.map(t=>[key(...t.tile),t]));
 }
 static async open(base,options={}){
  const root=base.replace(/\/$/,'');
  const load=options.fetchBytes??(async path=>{const r=await fetch(root+'/'+path);if(!r.ok)throw Error('Atlanta tile '+path+' '+r.status);return new Uint8Array(await r.arrayBuffer());});
  const manifest=await decodeGeoTile(await load('manifest.json'));
  return new AtlantaTileStore(manifest,{...options,fetchBytes:load});
 }
 async tile(x,z){
  const k=key(x,z),entry=this.index.get(k);if(!entry)return null;
  if(this.cache.has(k)){const t=this.cache.get(k);this.cache.delete(k);this.cache.set(k,t);return t;}
  if(this.pending.has(k))return this.pending.get(k);
  const promise=(async()=>{const t=await decodeGeoTile(await this.fetchBytes(entry.path));if(t.schema!==this.manifest.schema||key(...t.tile)!==k)throw Error('Atlanta tile identity mismatch');this.cache.set(k,t);while(this.cache.size>this.maxCached)this.cache.delete(this.cache.keys().next().value);return t;})().finally(()=>this.pending.delete(k));
  this.pending.set(k,promise);return promise;
 }
 async around(x,z,radius=512){
  const n=this.manifest.tileSizeMetres,cells=[];
  for(let i=Math.floor((x-radius)/n);i<=Math.floor((x+radius)/n);i++)for(let j=Math.floor((z-radius)/n);j<=Math.floor((z+radius)/n);j++)if(this.index.has(key(i,j)))cells.push([i,j]);
  cells.sort((a,b)=>Math.hypot((a[0]+.5)*n-x,(a[1]+.5)*n-z)-Math.hypot((b[0]+.5)*n-x,(b[1]+.5)*n-z));
  const tables=Object.fromEntries(this.layers.map(k=>[k,new Map()]));
  // Refill a completed fetch/decoder slot immediately instead of waiting
  // for the slowest member of a batch. Keep the original distance-sorted
  // merge order, so duplicate feature selection and graph order are stable.
  const loaded=new Array(cells.length);let cursor=0,failed=false;
  const consume=async()=>{
   while(!failed&&cursor<cells.length){const i=cursor++;try{loaded[i]=await this.tile(...cells[i]);}catch(err){failed=true;throw err;}}
  };
  await Promise.all(Array.from({length:Math.min(cells.length,this.batchSize)},consume));
  for(const tile of loaded){if(!tile)continue;for(const [kind,table] of Object.entries(tables))for(const feature of tile[kind]??[])table.set(feature.id,feature);}
  return Object.fromEntries(Object.entries(tables).map(([kind,table])=>[kind,[...table.values()]]));
 }
}
export function visualBuildings(buildings){
 // Preserve OSM way IDs used by the existing landmark registry; multipolygon
 // relations and distinct outer rings retain globally unique identities.
 return buildings.flatMap(b=>(b.polygons??[]).map((p,i)=>({id:b.source==='way'&&i===0?b.id.replace(/^w/,''):b.id+':'+i,sourceId:b.id,ring:p.outer,holes:p.holes??[],tags:b.tags})));
}
