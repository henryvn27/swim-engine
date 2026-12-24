import test from 'node:test';
import assert from 'node:assert/strict';
import {previewEnabled,previewEntryURL,previewExitURL} from '../src/atlanta-preview-entry.js';
import {atlantaDataRoot,atlantaDataPaths} from '../src/atlanta-data-root.js';
const local='http://127.0.0.1:4334/',opt={dev:true};
test('local explicit opt-in, production and ranked/Daily hard denies',()=>{
 for(const path of ['', '?atlanta-preview=0','?atlanta-preview=1&challenge=daily','?atlanta-preview=1&ranked-drive=1'])assert.equal(previewEnabled(local+path,opt),false);
 assert.equal(previewEnabled(local+'?atlanta-preview=1',{}),false);
 assert.equal(previewEnabled('https://henryvanness.com/games/swim/?atlanta-preview=1',opt),false);
 assert.equal(previewEnabled(local+'?atlanta-preview=1',opt),true);
});
test('both entrances share one entry, clean navigation back to strict enum',()=>{
 const swim=previewEntryURL(local+'?atlanta-preview=1&seed=11','swim',opt),fsd=previewEntryURL(local+'fsd.html?atlanta-preview=1&ap=3','fsd',opt);
 assert.equal(swim.pathname,fsd.pathname);assert.equal(swim.pathname,'/atlanta-drive.html');
 assert.equal(swim.searchParams.has('seed'),false);assert.equal(fsd.searchParams.has('ap'),false);
 assert.equal(swim.searchParams.get('place'),'tech');assert.equal(fsd.searchParams.get('place'),'tech');
 assert.equal(swim.searchParams.get('traffic'),'1');assert.equal(fsd.searchParams.get('stream'),'1');
 assert.equal(previewExitURL(swim.href,opt).href,local+'index.html?atlanta-preview=1');
 assert.equal(previewExitURL(fsd.href,opt).href,local+'fsd.html?atlanta-preview=1&vision=1');
 assert.equal(previewExitURL(local+'atlanta-drive.html?atlanta-preview=1&from=https://evil.example/',opt),null);
});
test('root and subpath resolve data identically for window and worker',()=>{
 for(const base of ['/','./','/games/atlanta/']){
  const href=local+'games/atlanta/atlanta-drive.html?stream=1',root=atlantaDataRoot(href,base),paths=atlantaDataPaths(root);
  assert.equal(paths.relations,paths.world+'/relations.json.gz');
  assert.ok(paths.terrain.startsWith(root));assert.equal(paths.places,root+'atlanta-places-v2');assert.ok(paths.campus.startsWith(root));
  assert.deepEqual(atlantaDataPaths(structuredClone(root)),paths);
 }
 assert.throws(()=>atlantaDataRoot(local,'https://another.org/'));
 assert.throws(()=>atlantaDataRoot(local,'/abc/?secret=x'));
});
