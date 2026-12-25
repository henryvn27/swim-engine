import {atlantaDataPaths} from './atlanta-data-root.js';
import {prepareAmbientRegion} from './atlanta-ambient-handoff.js';
import {AtlantaTileStore,decodeGeoTile} from './atlanta-tile-store.js';
import {CanopyPreview} from './atlanta-canopy-preview.js';
import {CampusTreePreview} from './atlanta-campus-trees.js';
import {loadAtlantaDistrict} from './atlanta-district.js';
let setup,relationsPromise;
const transferSet=object=>{const found=new Set(),seen=new Set();const walk=v=>{if(!v||typeof v!=='object'||seen.has(v))return;seen.add(v);if(ArrayBuffer.isView(v)){found.add(v.buffer);return}for(const child of Object.values(v))walk(child)};walk(object);return [...found];};
self.onmessage=async({data:m})=>{
 if(m.kind==='init'){
  const paths=atlantaDataPaths(m.dataRoot);
  setup=Promise.all([AtlantaTileStore.open(paths.world),AtlantaTileStore.open(paths.scenery),m.canopy?CanopyPreview.open(paths.canopy).catch(()=>null):null,m.campus?CampusTreePreview.open(paths.campus).catch(()=>null):null]).then(([worldStore,sceneryStore,canopyStore,campusTreeStore])=>({worldStore,sceneryStore,canopyStore,campusTreeStore,terrain:m.terrain,parked:!!m.parked}));
  return;
 }
 if(m.kind!=='load'||!setup)return;
 try{
  const stores=await setup,region=await loadAtlantaDistrict({...stores,cx:m.cx,cz:m.cz,radius:m.radius});
  if(m.ambient){relationsPromise??=stores.worldStore.fetchBytes('relations.json.gz').then(decodeGeoTile);region.ambientPrepared=prepareAmbientRegion({region,roads:region.data.roads,controls:region.data.controls,relations:await relationsPromise,request:m.ambient});}
  const {profiles,terrainAt,rawTerrainAt,...serial}=region;
  self.postMessage({kind:'ready',id:m.id,region:serial},transferSet(serial));
 }catch(err){self.postMessage({kind:'error',id:m.id,message:err?.stack??String(err)});}
};
