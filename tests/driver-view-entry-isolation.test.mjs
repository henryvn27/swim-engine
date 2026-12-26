import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transformSync} from 'esbuild';
import {rollup} from 'rollup';
const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
// Module-local compiler probe: Vite uses these same locked dependencies.
// Externalizing all imports here avoids full build, GPU, and asset work;
// actual application artifact parity remains a separate mandatory gate.
async function compiled(name,vision){
 const source=transformSync(read(name),{
  define:{'import.meta.env.VITE_SWIM_VISION':JSON.stringify(vision?'true':'false'),'import.meta.env':JSON.stringify({VITE_SWIM_VISION:vision?'true':'false'}),'import.meta.env.DEV':'false'},format:'esm'
 }).code;
 const id='virtual:driver-view-isolation';
 const bundle=await rollup({input:id,external:x=>x!==id,plugins:[{name:'driver-view-isolation',resolveId:x=>x===id?x:null,load:x=>x===id?source:null}]});
 try{return transformSync((await bundle.generate({format:'es'})).output[0].code,{minify:true,format:'esm'}).code;}finally{await bundle.close();}
}
test('exact shared renderer and audio compile out driver-view-only properties on FSD, retain regular presentation',async()=>{
 const r=await compiled('render.js',true),a=await compiled('audio.js',true),rr=await compiled('render.js',false),aa=await compiled('audio.js',false);
 for(const marker of ['driverViewRig','driverViewRigFactory','driverAxleRad','driverWheelRad','driverViewProfile','hood-mounted','interiorPaint']){
  assert(!r.includes(marker),marker+' leaked into FSD');
 }
 for(const marker of ['driverViewRigFactory','driverAxleRad','driverWheelRad','hood-mounted','interiorPaint'])assert(rr.includes(marker),marker+' missing in regular');
 for(const marker of ['driver-hood','driver-cockpit']){assert(!a.includes(marker),marker+' leaked into FSD audio');assert(aa.includes(marker),marker+' missing regular audio');}
 assert.doesNotMatch(read('render.js'),/from ['"]\.\/driver-view-rig\.js['"]/);
 assert.match(read('main.js'),/import \{DriverViewRig\} from '\.\/driver-view-rig\.js';/);
 assert.match(read('render.js'),/constructor\(canvas,carId='porsche',mode='endless',\{keepLegacyTrafficModels=true,bootLegacyTrafficModels=keepLegacyTrafficModels,showMartaBus=false,roadsideIncidents=false,visionFleet=false,polishedHeroPaint=false\}=\{\}\)/);
});
