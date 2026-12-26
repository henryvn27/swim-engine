import test from 'node:test';
import assert from 'node:assert/strict';
import {rainMixGains} from '../src/audio.js';
test('new mounted hood retains forward weather mix; actual cockpit mix quieter',()=>{
 assert.deepEqual(rainMixGains('rain',0),[.32,.24]);
 assert.deepEqual(rainMixGains('rain',1),[.23,.37]);
 assert.deepEqual(rainMixGains('rain','driver-hood'),rainMixGains('rain',1));
 // Keep every legacy numeric camera behavior, including dormant modes.
 assert.deepEqual(rainMixGains('rain',2),rainMixGains('rain',0));
 assert.deepEqual(rainMixGains('rain',3),rainMixGains('rain',0));
 const cabin=rainMixGains('rain','driver-cockpit');
 assert.ok(cabin[0]<.23&&cabin[1]<.24);
 assert.deepEqual(rainMixGains('dry','driver-cockpit'),[0,0]);
});
