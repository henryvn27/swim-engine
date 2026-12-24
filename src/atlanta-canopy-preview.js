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
  const cells=[];
  for(let x=Math.floor((cx-radius)/512);x<=Math.floor((cx+radius)/512);x++)for(let z=Math.floor((cz-radius)/512);z<=Math.floor((cz+radius)/512);z++){
   const tile=await this.tile(x,z);if(!tile)continue;
   for(let j=0;j<64;j++)for(let i=0;i<64;i++){const fraction=tile[j*64+i]/100;if(fraction<.45)continue;const px=x*512+i*8+4,pz=z*512+j*8+4;if(Math.hypot(px-cx,pz-cz)<radius)cells.push({x:px,z:pz,fraction});}
  }
  return cells;
 }
}
export async function optionalLocalCanopy(){
 if(typeof location==='undefined'||!['localhost','127.0.0.1'].includes(location.hostname))return null;
 return CanopyPreview.open('/atlanta-canopy-preview-2023').catch(()=>null);
}
