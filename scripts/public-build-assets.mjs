import {constants} from 'node:fs';
import {copyFile,lstat,mkdir,readdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';

// The ordinary SWIM/FSD public files are intentionally explicit. Atlanta's
// local dataset mounts (including untracked directory symlinks) are not
// part of these products. Keep dev's publicDir available for local previews.
export const APPROVED_PUBLIC_ASSETS=Object.freeze([
 'apple-touch-icon.png',
 'swim.svg',
 'swim-vision-og.jpg',
 'assets/fonts/teko-OFL.txt',
 'assets/fonts/teko-wasted-700.woff2',
 'assets/licenses/atlanta-exterior-font-license.txt',
]);

async function regularDirectory(path){
 const s=await lstat(path);
 if(s.isSymbolicLink()||!s.isDirectory())throw Error('Public asset directory is not a regular directory: '+path);
}
async function regularSource(root,relative){
 const parts=relative.split('/');let p=root;
 for(const part of parts.slice(0,-1)){p=join(p,part);await regularDirectory(p);}
 p=join(p,parts.at(-1));const s=await lstat(p);
 if(s.isSymbolicLink()||!s.isFile())throw Error('Approved public asset is not a regular file: '+relative);
 return p;
}
async function absent(path){
 try{await lstat(path);}catch(e){if(e.code==='ENOENT')return;throw e;}
 throw Error('Approved public asset output collision: '+path);
}
async function ensureOutputParents(root,relative){
 let p=root;
 for(const part of relative.split('/').slice(0,-1)){
  p=join(p,part);
  try{await mkdir(p);}catch(e){if(e.code!=='EEXIST')throw e;}
  const s=await lstat(p);
  if(s.isSymbolicLink()||!s.isDirectory())throw Error('Public asset output parent is not a regular directory: '+p);
 }
}
export async function assertNoAtlantaPublicData(outDir){
 // Ordinary outputs have index.html, bundled assets, and explicit public
 // assets only. Reject direct Atlanta datasets/preview directories rather
 // than cleaning or deleting any existing data.
 for(const name of await readdir(outDir))if(name.startsWith('atlanta-'))throw Error('Unexpected Atlanta public data in ordinary build: '+name);
}
export async function copyApprovedPublicAssets(publicDir,outDir){
 const source=resolve(publicDir),dest=resolve(outDir);
 await regularDirectory(source);await regularDirectory(dest);
 if(source===dest)throw Error('Public source and output directory must differ');
 await assertNoAtlantaPublicData(dest);
 // Validate every source and destination before copying any bytes.
 const files=[];
 for(const relative of APPROVED_PUBLIC_ASSETS){
  const from=await regularSource(source,relative);
  await ensureOutputParents(dest,relative);
  const to=join(dest,relative);await absent(to);files.push({from,to});
 }
 for(const {from,to} of files)await copyFile(from,to,constants.COPYFILE_EXCL);
 await assertNoAtlantaPublicData(dest);
}
export function approvedPublicBuildAssets(){
 let config;
 return {
  name:'swim-approved-public-build-assets',
  apply:'build',
  configResolved(resolved){
   config=resolved;
   if(config.publicDir&&config.build.copyPublicDir)throw Error('Ordinary SWIM builds must disable Vite public directory copying');
  },
  async writeBundle(output){
   // The dedicated local Atlanta preview explicitly sets publicDir:false.
   // It owns its own limited artifact and never copies these datasets.
   if(!config.publicDir)return;
   const outDir=resolve(config.root,output.dir??config.build.outDir);
   await copyApprovedPublicAssets(config.publicDir,outDir);
  }
 };
}
