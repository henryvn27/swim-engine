import test from 'node:test';
import assert from 'node:assert/strict';
import {loadDriverViewProfile} from '../src/driver-view-profiles.js';
test('only explicitly implemented car has preview mounts; disabled and unknown never fabricate',async()=>{
 assert.equal(await loadDriverViewProfile('porsche',false),null);
 assert.equal(await loadDriverViewProfile('tesla',true),null);
 assert.equal(await loadDriverViewProfile('future',true),null);
 const p=await loadDriverViewProfile('porsche',true);
 assert.deepEqual(p.hoodMount,{position:[0,1.08,-.99],direction:[0,-.075,-1]});
 assert.equal(typeof p.createCockpit,'function');
});
