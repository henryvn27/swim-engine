import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readFile,writeFile,readdir,lstat,symlink,rm} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {tmpdir} from 'node:os';
import {APPROVED_PUBLIC_ASSETS,copyApprovedPublicAssets,approvedPublicBuildAssets} from '../scripts/public-build-assets.mjs';

async function fixture(t){
 const root=await mkdtemp(join(tmpdir(),'swim-public-assets-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const source=join(root,'public'),dest=join(root,'dist'),outside=join(root,'reference');
 await Promise.all([mkdir(source),mkdir(dest),mkdir(outside)]);
 for(const name of APPROVED_PUBLIC_ASSETS){const file=join(source,name);await mkdir(dirname(file),{recursive:true});await writeFile(file,'approved:'+name);}
 return {root,source,dest,outside};
}
async function listFiles(dir,prefix=''){
 const out=[];for(const name of await readdir(dir)){const p=join(dir,name),rel=prefix+name,s=await lstat(p);if(s.isDirectory())out.push(...await listFiles(p,rel+'/'));else out.push(rel);}return out.sort();
}
test('ordinary builds copy only explicit approved public assets, never local map mounts or extra archives',async t=>{
 const {source,dest,outside}=await fixture(t);
 await writeFile(join(outside,'local-reference.json'),'DO NOT COPY');
 for(const name of ['atlanta-world-v2','atlanta-scenery-v1','atlanta-places-v2','atlanta-canopy-preview-2023','atlanta-campus-trees-local'])await symlink(outside,join(source,name),'dir');
 await mkdir(join(source,'atlanta-data'));await writeFile(join(source,'atlanta-data','terrain.json'),'local map');
 await writeFile(join(source,'unknown.zip'),'not approved');
 await writeFile(join(source,'assets','fonts','another.woff2'),'not approved');
 await copyApprovedPublicAssets(source,dest);
 assert.deepEqual(await listFiles(dest),[...APPROVED_PUBLIC_ASSETS].sort());
 for(const name of APPROVED_PUBLIC_ASSETS)assert.deepEqual(await readFile(join(dest,name)),await readFile(join(source,name)));
 assert.equal(await readFile(join(outside,'local-reference.json'),'utf8'),'DO NOT COPY');
 for(const name of ['atlanta-world-v2','atlanta-canopy-preview-2023'])assert.equal((await lstat(join(source,name))).isSymbolicLink(),true);
});
test('missing approved source file fails before any copy',async t=>{
 const {source,dest}=await fixture(t);await rm(join(source,'swim.svg'));
 await assert.rejects(copyApprovedPublicAssets(source,dest),{code:'ENOENT'});
 assert.deepEqual(await listFiles(dest),[]);
});
test('approved source file or ancestor symlink fails closed',async t=>{
 const {source,dest,outside}=await fixture(t);await writeFile(join(outside,'copy.svg'),'external');
 await rm(join(source,'swim.svg'));await symlink(join(outside,'copy.svg'),join(source,'swim.svg'));
 await assert.rejects(copyApprovedPublicAssets(source,dest),/not a regular file/);assert.deepEqual(await listFiles(dest),[]);
 await rm(join(source,'swim.svg'));await writeFile(join(source,'swim.svg'),'approved');
 await rm(join(source,'assets','fonts'),{recursive:true});await symlink(outside,join(source,'assets','fonts'),'dir');
 await assert.rejects(copyApprovedPublicAssets(source,dest),/not a regular directory/);assert.deepEqual(await listFiles(dest),[]);
});
test('output collisions and unexpected Atlanta data fail closed without modifying files',async t=>{
 const {source,dest}=await fixture(t);await writeFile(join(dest,'swim.svg'),'existing');
 await assert.rejects(copyApprovedPublicAssets(source,dest),/output collision/);
 assert.equal(await readFile(join(dest,'swim.svg'),'utf8'),'existing');assert.deepEqual(await listFiles(dest),['swim.svg']);
 await rm(join(dest,'swim.svg'));await mkdir(join(dest,'atlanta-canopy-preview-2023'));
 await assert.rejects(copyApprovedPublicAssets(source,dest),/Unexpected Atlanta public data/);
 assert.deepEqual(await readdir(dest),['atlanta-canopy-preview-2023']);
});
test('output symlink ancestor is rejected and external target remains untouched',async t=>{
 const {source,dest,outside}=await fixture(t);await symlink(outside,join(dest,'assets'),'dir');
 await assert.rejects(copyApprovedPublicAssets(source,dest),/not a regular directory/);assert.deepEqual(await readdir(outside),[]);
});
test('build plugin requires copyPublicDir disabled and skips dedicated no-public-dir preview',async t=>{
 const {root,source,dest}=await fixture(t),plugin=approvedPublicBuildAssets();
 assert.throws(()=>plugin.configResolved({publicDir:source,build:{copyPublicDir:true}}),/must disable/);
 plugin.configResolved({root,publicDir:'',build:{copyPublicDir:false,outDir:dest}});
 await plugin.writeBundle({dir:dest});assert.deepEqual(await listFiles(dest),[]);
 plugin.configResolved({root,publicDir:source,build:{copyPublicDir:false,outDir:dest}});
 await plugin.writeBundle({dir:dest});assert.deepEqual(await listFiles(dest),[...APPROVED_PUBLIC_ASSETS].sort());
});
