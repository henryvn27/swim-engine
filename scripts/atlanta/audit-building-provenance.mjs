// Read-only aggregate audit of the actual public tile and style path. No
// per-building coordinates, names, addresses, private data, or source edits.
import {readFile} from 'node:fs/promises';
import {AtlantaTileStore,visualBuildings} from '../../src/atlanta-tile-store.js';
import {ATLANTA_LANDMARKS} from '../../src/atlanta-landmarks.js';
import {resolveAtlantaBuildingVolumes} from '../../src/atlanta-building-volumes.js';
import {buildingStyle} from '../../src/atlanta-building-style.js';
import {roofProfile} from '../../src/atlanta-building-roof.js';
import {isRoofOnly} from '../../src/atlanta-building-envelope.js';
const root=new URL('../../public/',import.meta.url);
const open=name=>AtlantaTileStore.open(name,{fetchBytes:p=>readFile(new URL(name+'/'+p,root))});
const [world,scenery]=await Promise.all([open('atlanta-world-v2'),open('atlanta-scenery-v1')]);
const landmarkIds=new Set(Object.keys(ATLANTA_LANDMARKS)),inc=(m,k)=>m[k]=(m[k]??0)+1;
function summary(rows){
 const result={count:rows.length,heightSources:{},roofSources:{},roofForm:{},roofExplicitButNotRenderedPitched:{},styleTypes:{}};
 for(const b of rows){const style=buildingStyle(b),profile=roofProfile(b,style,{detail:'far'});inc(result.heightSources,style.heightSource);inc(result.roofSources,style.roofSource);inc(result.roofForm,profile.vertices.length?'modeled pitched':'flat body');inc(result.styleTypes,style.type);
  if(b.tags['roof:shape']&&b.tags['roof:shape']!=='flat'&&!profile.vertices.length)inc(result.roofExplicitButNotRenderedPitched,b.tags['roof:shape']);
 }
 return result;
}
async function audit(name,cx,cz,radius=250){
 const [data,styleData]=await Promise.all([world.around(cx,cz,radius+100),scenery.around(cx,cz,radius+100)]);
 const styles=new Map(styleData.buildingStyle.map(x=>[x.id,x.tags]));for(const b of data.buildings)if(styles.has(b.id))b.tags={...b.tags,...styles.get(b.id)};
 const resolved=resolveAtlantaBuildingVolumes(visualBuildings(data.buildings),landmarkIds);
 // Select by footprint box midpoint to avoid double counting boundaries;
 // report all generic exterior footprints, and explicit nonresidential
 // mapped use separately from inferred style.
 const rows=resolved.buildings.filter(b=>{
  const x=b.ring.map(q=>q[0]),z=b.ring.map(q=>q[1]),mx=(Math.min(...x)+Math.max(...x))/2,mz=(Math.min(...z)+Math.max(...z))/2;
  return Math.abs(mx-cx)<=radius&&Math.abs(mz-cz)<=radius&&!landmarkIds.has(String(b.id))&&!b.tags['building:part']&&!isRoofOnly(b);
 });
 const publicUse=rows.filter(b=>/^(retail|commercial|supermarket|office|restaurant|hotel|museum|civic|theatre|cinema|public)$/.test(b.tags['building:use']??b.tags.building??''));
 return {name,sampleSquareMetres:radius*2,allGeneric:summary(rows),explicitNonresidentialUse:summary(publicUse)};
}
const scans=[];
scans.push(await audit('Midtown commercial district',608,-3661));
scans.push(await audit('North Avenue mixed public district',-430,-2460));
const s=world.manifest.stats;
const legacy=JSON.parse(await readFile(new URL('atlanta-data/buildings.json',root),'utf8'));
const source={count:legacy.length,heightSources:{},roofSources:{}};
for(const b of legacy){const style=buildingStyle(b);inc(source.heightSources,style.heightSource);inc(source.roofSources,style.roofSource);}
console.log(JSON.stringify({metroManifest:{source:world.manifest.source,features:s.buildings,heightOrLevelsTagged:s.heightTaggedBuildings,heightOrLevelsTaggedFraction:s.heightTaggedBuildings/s.buildings},legacyDowntownFootprintSource:source,boundedGenericSamples:scans,limitations:['Counts are source/estimate provenance, not actual accuracy','Metro feature count includes building parts; legacy subset and resolved sample not directly comparable','Roof-form counts model output, not ground-truth shape']},null,2));
