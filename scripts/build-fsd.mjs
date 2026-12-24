// Build the distinct FSD app from the same canonical source tree as SWIM.
import {build} from 'vite';
import {rename,readFile,readdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const ap3Preview=process.argv.includes('--ap3-preview');
// A normal FSD build always disables AP3, even if an inherited environment
// flag was set. The explicit preview target is separate and never deployed
// by this script. DEV-only test hooks remain absent from both builds.
process.env.VITE_SWIM_AP3_PREVIEW=String(ap3Preview);
process.env.VITE_SWIM_VISION='true';
process.env.VITE_SWIM_AP1_LAB='true';
process.env.VITE_SWIM_AP1_LANE_CHANGE='true';
// Enhanced Autopilot is part of the release; explicitly set false for an AP1-only build.
process.env.VITE_SWIM_AP2_LOCAL??='true';
const outDir=resolve(ap3Preview?'dist-fsd-ap3-preview':'dist-fsd');
await build({base:'/games/swim-fsd/',build:{outDir,emptyOutDir:true,rollupOptions:{input:resolve('fsd.html')}}});
await rename(resolve(outDir,'fsd.html'),resolve(outDir,'index.html'));
const output=await readFile(resolve(outDir,'index.html'),'utf8');
if(!output.includes('/games/swim-fsd/'))throw new Error('Incorrect FSD output base');

// Fail the build if production output ever contains the developer console
// controls or if the AP3-only functional chunks leak into a default build.
const assets=await readdir(resolve(outDir,'assets'));
for(const name of assets.filter(n=>n.endsWith('.js'))){
 const source=await readFile(resolve(outDir,'assets',name),'utf8');
 if(/__swimQA|sideCameraTrainingFrame|spawnRearApproach|visionCameraPause|visionMarkingFixture/.test(source))throw new Error('Developer FSD diagnostics in compiled output: '+name);
}
for(const module of ['vision-ap3-gnss','vision-ap3-session','vision-ap3-map','vision-ap3-target-fusion','vision-ap3-crossing-exterior','vision-ap3-ramp-association','vision-ap3-caution-gate']){
 if(assets.some(n=>n.startsWith(module+'-')&&n.endsWith('.js'))!==ap3Preview)throw new Error('Unexpected AP3 functional chunk: '+module);
}
