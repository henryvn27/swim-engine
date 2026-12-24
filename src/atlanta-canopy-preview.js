// Optional LOCAL preview: derived fraction coverage from Georgia Tech's 2023
// Atlanta canopy raster. Not individual measured tree trunks/heights.
export class CanopyPreview {
 constructor(manifest,fetchBytes){this.manifest=manifest;this.fetchBytes=fetchBytes;this.index=new Map(manifest.tiles.map(t=>[t.tile.join(','),t]));this.cache=new Map();}
 static async open(base,fetchBytes=async path=>{const r=await fetch(base+'/'+path);if(!r.ok)throw Error('Canopy unavailable');return new Uint8Array(await r.arrayBuffer())}){
  const m=JSON.parse(new TextDecoder().decode(await fetchBytes('manifest.json')));
  if(m.schema!==1||m.tileSizeMetres!==512||m.spacingMetres!==8||m.side!==64)throw Error('Invalid canopy manifest');
  return new CanopyPreview(m,fetchBytes);
 }
 async tile(x,z){const key=x+','+z,record=this.index.get(key);if(!record)return null;
  if(this.cache.has(key)){const value=this.cache.get(key);this.cache.delete(key);this.cache.set(key,value);return value;}
  let bytes=await this.fetchBytes(record.path);
  if(bytes[0]===31&&bytes[1]===139)bytes=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  if(bytes.length!==4096)throw Error('Invalid canopy tile');
  this.cache.set(key,bytes);if(this.cache.size>48)this.cache.delete(this.cache.keys().next().value);return bytes;
 }
 async around(cx,cz,radius=760){
  const cells=[],tiles=[];
  for(let x=Math.floor((cx-radius)/512);x<=Math.floor((cx+radius)/512);x++)for(let z=Math.floor((cz-radius)/512);z<=Math.floor((cz+radius)/512);z++)if(this.index.has(x+','+z))tiles.push([x,z]);
  for(let i=0;i<tiles.length;i+=4){const batch=tiles.slice(i,i+4),loaded=await Promise.all(batch.map(([x,z])=>this.tile(x,z)));
   for(let k=0;k<batch.length;k++){const [x,z]=batch[k],tile=loaded[k];if(!tile)continue;
    for(let j=0;j<64;j++)for(let u=0;u<64;u++){const fraction=tile[j*64+u]/100;if(fraction<.45)continue;const px=x*512+u*8+4,pz=z*512+j*8+4;if(Math.hypot(px-cx,pz-cz)<radius)cells.push({x:px,z:pz,fraction});}
   }
  }
  return cells;
 }
}
export async function optionalLocalCanopy(base='/atlanta-canopy-preview-2023'){
 if(typeof location==='undefined'||!['localhost','127.0.0.1'].includes(location.hostname))return null;
 return CanopyPreview.open(base).catch(()=>null);
}
