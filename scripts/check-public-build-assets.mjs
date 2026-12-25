import {mkdtemp,mkdir,cp,writeFile,symlink,readFile,readdir,lstat,rename,rm} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {APPROVED_PUBLIC_ASSETS} from './public-build-assets.mjs';
import {build} from 'vite';
const cwd=process.cwd();
const temp=await mkdtemp(join(tmpdir(),'swim-public-build-guard-')),source=join(temp,'public'),dest=join(temp,'dist'),outside=join(temp,'reference');
await mkdir(source);await mkdir(outside);await writeFile(join(outside,'DO-NOT-COPY.json'),'local test sentinel');
for(const p of APPROVED_PUBLIC_ASSETS){await mkdir(dirname(join(source,p)),{recursive:true});await cp(join(cwd,'public',p),join(source,p));}
const sha=buf=>createHash('sha256').update(buf).digest('hex'),reports=[];
async function inspect(root,base,product){
 const publicFiles={};for(const p of APPROVED_PUBLIC_ASSETS){const a=await readFile(join(root,p)),b=await readFile(join(source,p));if(!a.equals(b))throw Error('Public asset changed '+p);publicFiles[p]=sha(a);}
 const rootNames=(await readdir(root)).sort();if(rootNames.some(n=>n.startsWith('atlanta-'))||rootNames.includes('unknown.zip'))throw Error('Unexpected local data copied');
 const assets=await readdir(join(root,'assets'));if(assets.some(n=>n.includes('DO-NOT-COPY')||n.includes('atlanta-campus-trees')||n.includes('atlanta-canopy-preview')))throw Error('Unexpected local data copied under assets');
 const html=await readFile(join(root,'index.html'),'utf8'),refs=[...html.matchAll(/(?:src|href|content)=["']([^"']+)["']/g)].map(m=>m[1]).filter(u=>u.startsWith(base));
 for(const u of refs){const path=u.slice(base.length).split(/[?#]/)[0];if(!path)continue;const stat=await lstat(join(root,path));if(!stat.isFile())throw Error('HTML asset missing '+u);}
 const cssRefs=[];for(const name of assets.filter(x=>x.endsWith('.css'))){const css=await readFile(join(root,'assets',name),'utf8');for(const m of css.matchAll(/url\(["']?(\/games\/(?:swim|swim-fsd)\/[^)"']+)["']?\)/g)){const u=m[1],path=u.slice(base.length).split(/[?#]/)[0];if(!u.startsWith(base))throw Error('Wrong base '+u);await lstat(join(root,path));cssRefs.push(u);}}
 if(!refs.some(u=>u.endsWith('.js')))throw Error('Missing script entry');
 return {product,rootNames,assetCount:assets.length,htmlHash:sha(Buffer.from(html)),htmlRefs:refs,cssRefs,publicFiles};
}
try{
 for(const mode of ['clean','mounted']){
  if(mode==='mounted'){
   for(const n of ['atlanta-world-v2','atlanta-scenery-v1','atlanta-places-v2','atlanta-canopy-preview-2023','atlanta-campus-trees-local'])await symlink(outside,join(source,n),'dir');
   await mkdir(join(source,'atlanta-data'));await writeFile(join(source,'atlanta-data','terrain.json'),'not approved');
   await writeFile(join(source,'unknown.zip'),'not approved');
  }
  for(const product of ['swim','fsd']){
   for(const n of ['VITE_SWIM_VISION','VITE_SWIM_AP1_LAB','VITE_SWIM_AP1_LANE_CHANGE','VITE_SWIM_AP2_LOCAL'])delete process.env[n];
   const base=product==='swim'?'/games/swim/':'/games/swim-fsd/',opts={base,publicDir:source,build:{outDir:dest,emptyOutDir:true}};
   if(product==='fsd'){
    process.env.VITE_SWIM_VISION='true';process.env.VITE_SWIM_AP1_LAB='true';process.env.VITE_SWIM_AP1_LANE_CHANGE='true';process.env.VITE_SWIM_AP2_LOCAL='true';
    opts.build.rollupOptions={input:resolve('fsd.html')};
   }
   const start=performance.now();await build(opts);if(product==='fsd')await rename(join(dest,'fsd.html'),join(dest,'index.html'));
   const report={mode,...await inspect(dest,base,product),elapsedMs:performance.now()-start};reports.push(report);console.log('GUARD_PROOF',JSON.stringify(report));
   await rm(dest,{recursive:true,force:true});
  }
 }
 for(const product of ['swim','fsd']){const a=reports.find(r=>r.mode==='clean'&&r.product===product),b=reports.find(r=>r.mode==='mounted'&&r.product===product);for(const key of ['rootNames','assetCount','htmlHash','htmlRefs','cssRefs','publicFiles'])if(JSON.stringify(a[key])!==JSON.stringify(b[key]))throw Error('Clean/mounted build differs: '+product+' '+key);}
 console.log('GUARD_RESULT',JSON.stringify(reports));
}finally{await rm(temp,{recursive:true,force:true});}
