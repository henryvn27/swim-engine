// Build the distinct FSD app from the same canonical source tree as SWIM.
import {build} from 'vite';
import {rename,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
process.env.VITE_SWIM_VISION='true';
process.env.VITE_SWIM_AP1_LAB='true';
process.env.VITE_SWIM_AP1_LANE_CHANGE='true';
// Enhanced Autopilot is part of the release; explicitly set false for an AP1-only build.
process.env.VITE_SWIM_AP2_LOCAL??='true';
const outDir=resolve('dist-fsd');
await build({base:'/games/swim-fsd/',build:{outDir,emptyOutDir:true,rollupOptions:{input:resolve('fsd.html')}}});
await rename(resolve(outDir,'fsd.html'),resolve(outDir,'index.html'));
const output=await readFile(resolve(outDir,'index.html'),'utf8');
if(!output.includes('/games/swim-fsd/'))throw new Error('Incorrect FSD output base');
