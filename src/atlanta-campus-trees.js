// Optional public-inventory reference for local development. Source tree-data
// redistribution terms have not been confirmed.
export class CampusTreePreview{
 constructor(manifest,read){this.manifest=manifest;this.read=read;this.tiles=new Map(manifest.tiles.map(t=>[t.tile.join(','),t]));this.cache=new Map();}
 static async open(base,read=async path=>{const r=await fetch(base+'/'+path);if(!r.ok)throw Error('campus inventory unavailable');return new Uint8Array(await r.arrayBuffer())}){
  const m=JSON.parse(new TextDecoder().decode(await read('manifest.json')));
  if(m.schema!==1||m.tileSizeMetres!==512)throw Error('invalid campus-tree inventory');
  return new CampusTreePreview(m,read);
 }
 async tile(x,z){const k=x+','+z,entry=this.tiles.get(k);if(!entry)return [];if(this.cache.has(k))return this.cache.get(k);
  let bytes=await this.read(entry.path);if(bytes[0]===31&&bytes[1]===139)bytes=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const rows=JSON.parse(new TextDecoder().decode(bytes));if(rows.length!==entry.count)throw Error('campus tree count mismatch');this.cache.set(k,rows);return rows;
 }
 async around(cx,cz,radius=760){const rows=[],cells=[];for(let x=Math.floor((cx-radius)/512);x<=Math.floor((cx+radius)/512);x++)for(let z=Math.floor((cz-radius)/512);z<=Math.floor((cz+radius)/512);z++)if(this.tiles.has(x+','+z))cells.push([x,z]);
  for(let i=0;i<cells.length;i+=4)for(const tile of await Promise.all(cells.slice(i,i+4).map(([x,z])=>this.tile(x,z))))for(const r of tile)if(Math.hypot(cx-r.x,cz-r.z)<radius)rows.push(r);
  return rows;
 }
}
export async function optionalCampusTrees(base='/atlanta-campus-trees-local'){if(typeof location==='undefined'||!['localhost','127.0.0.1'].includes(location.hostname))return null;return CampusTreePreview.open(base).catch(()=>null)}
