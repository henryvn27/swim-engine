import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameUsage} from '../src/game-usage.mjs';
import * as usageModule from '../src/game-usage.mjs';
const RUN={mode:'endless',map:'connector',vehicle:'porsche',state:'running',playable:true,visible:true,paused:false};
function fixture(options={}){
 let ms=0,signal={dnt:false,gpc:false},events=[];
 const api=createGameUsage({game:'swim',publicBuild:true,clock:()=>ms,privacySignals:()=>signal,transport:(event,props)=>events.push([event,props]),...options});
 return {api,events,advance:n=>ms+=n,signal:s=>signal=s};
}
const allow=f=>f.api.setConsent(true);
const start=f=>f.api.start(RUN);

test('default deny; explicit consent alone sends nothing; genuine playable start emits once',()=>{
 const f=fixture();assert.equal(start(f),false);allow(f);assert.deepEqual(f.events,[]);
 assert.equal(f.api.start({...RUN,state:'ready'}),false);assert.equal(f.api.start({...RUN,playable:false}),false);assert.equal(f.api.start({...RUN,visible:false}),false);assert.equal(f.api.start({...RUN,paused:true}),false);
 assert.equal(start(f),true);assert.equal(start(f),false);assert.deepEqual(f.events,[['game_start',{game:'swim',mode:'endless',map:'connector',vehicle:'porsche'}]]);
});
test('production opt-in gate and DNT/GPC override even explicit consent',()=>{
 for(const opts of [{publicBuild:false},{privacySignals:()=>({gpc:true})},{privacySignals:()=>({dnt:'1'})},{privacySignals:()=>({dnt:'yes'})},{privacySignals:()=>{throw Error('unavailable')}}]){
  const f=fixture(opts);allow(f);assert.equal(start(f),false);assert.equal(f.api.feature('share_completed',{userInitiated:true,completed:true}),false);assert.deepEqual(f.events,[]);
 }
});
test('invalid mode/map/vehicle, ranked context and replay cannot emit; extra fields discarded',()=>{
 const f=fixture();allow(f);
 for(const ctx of [{mode:'anonymous-user'},{map:'private address'},{vehicle:'random-id'},{ranked:true},{replay:true},{qa:true},{mode:'ranked'}])assert.equal(f.api.start({...RUN,...ctx}),false);
 assert.equal(f.api.start({...RUN,alias:'secret',score:123,url:'private',seed:7,controls:[1],userId:'id'}),true);
 assert.deepEqual(f.events[0][1],{game:'swim',mode:'endless',map:'connector',vehicle:'porsche'});
 f.api.end('menu',{score:9});assert.equal(Object.keys(f.events[1][1]).length,6);
});
test('duration is only visible unpaused playable monotonic time, bucketed not exact',()=>{
 const f=fixture();allow(f);start(f);f.advance(10000);f.api.setActivity({visible:true,paused:true,playing:true});f.advance(60000);f.api.setActivity({visible:true,paused:false,playing:true});f.advance(11000);f.api.setActivity({visible:false,paused:false,playing:true});f.advance(100000);f.api.setActivity({visible:true,paused:false,playing:false});f.advance(100000);f.api.setActivity({visible:true,paused:false,playing:true});f.advance(6000);assert.equal(f.api.end('menu'),true);assert.equal(f.api.end('crash'),false);
 assert.deepEqual(f.events[1],['game_end',{game:'swim',mode:'endless',map:'connector',vehicle:'porsche',duration:'15to59s',reason:'menu'}]);
});
test('revocation or privacy signal change erases active run without delayed end or retroactive start',()=>{
 const f=fixture();allow(f);start(f);f.advance(20000);f.api.setConsent(false);f.api.setConsent(true);assert.equal(f.api.end('leave'),false);start(f);f.signal({gpc:true});f.api.setActivity({visible:true,paused:false,playing:true});f.signal({gpc:false});assert.equal(f.api.end('leave'),false);assert.deepEqual(f.events.map(e=>e[0]),['game_start','game_start']);
});
test('only explicit completed voluntary actions emitted with fixed feature enum',()=>{
 const f=fixture();allow(f);const yes={userInitiated:true,completed:true};for(const feature of ['replay_opened','share_completed'])assert.equal(f.api.feature(feature,{...yes,score:123,url:'private'}),true);
 for(const [feature,args] of [['share_completed',{...yes,completed:false}],['daily_opened',yes],['raw id',yes]])assert.equal(f.api.feature(feature,args),false);
 assert.deepEqual(f.events,[['feature_use',{game:'swim',feature:'replay_opened'}],['feature_use',{game:'swim',feature:'share_completed'}]]);
});
test('strict total attempt cap across consent toggles; failure drops without retry or exception',async()=>{
 let attempts=0;const f=fixture({transport:()=>{attempts++;if(attempts%2)throw Error('offline');return Promise.reject(Error('offline'));}});allow(f);for(let i=0;i<100;i++)f.api.feature('share_completed',{userInitiated:true,completed:true});f.api.setConsent(false);allow(f);f.api.feature('share_completed',{userInitiated:true,completed:true});await Promise.resolve();assert.equal(attempts,60);
});
test('start reserves room for matching end at cap',()=>{
 const f=fixture();allow(f);for(let i=0;i<58;i++)f.api.feature('share_completed',{userInitiated:true,completed:true});assert.equal(start(f),true);assert.equal(f.api.feature('share_completed',{userInitiated:true,completed:true}),false);assert.equal(f.api.end('completed'),true);assert.equal(f.events.length,60);
});
test('current FSD era/parking and non-driving game omit irrelevant values',()=>{
 const f=fixture({game:'swim_fsd'});allow(f);assert.equal(f.api.start({...RUN,mode:'ap2',map:'parking',vehicle:'tesla'}),true);assert.deepEqual(f.events[0][1],{game:'swim_fsd',mode:'ap2',map:'parking',vehicle:'tesla'});assert.equal(f.api.feature('daily_opened',{userInitiated:true,completed:true}),false);
 const g=fixture({game:'number_match'});allow(g);assert.equal(g.api.start({...RUN,mode:undefined,map:undefined,vehicle:undefined,raw:'private'}),true);assert.deepEqual(g.events[0][1],{game:'number_match'});g.api.end('completed');assert.deepEqual(g.events[1][1],{game:'number_match',duration:'lt15s',reason:'completed'});
});
test('invalid end reason drops event and clears attempt; no arbitrary strings',()=>{
 const f=fixture();allow(f);start(f);assert.equal(f.api.end('player-name'),false);assert.equal(f.api.end('leave'),false);assert.equal(start(f),true);assert.deepEqual(f.events.map(e=>e[0]),['game_start','game_start']);
});

test('clock failure does not throw or invent duration; invalid game never sends',()=>{
 const bad=fixture({clock:()=>{throw Error('clock')}});allow(bad);assert.equal(start(bad),false);assert.deepEqual(bad.events,[]);
 const f=fixture({game:'private-name'});allow(f);assert.equal(start(f),false);assert.equal(f.api.feature('share_completed',{userInitiated:true,completed:true}),false);assert.deepEqual(f.events,[]);
});
test('all duration boundaries fixed, including exact bucket edges',()=>{
 for(const [ms,bucket] of [[14999,'lt15s'],[15000,'15to59s'],[59999,'15to59s'],[60000,'1to2m'],[179999,'1to2m'],[180000,'3to9m'],[599999,'3to9m'],[600000,'10mplus']]){const f=fixture();allow(f);start(f);f.advance(ms);f.api.end('leave');assert.equal(f.events[1][1].duration,bucket);}
});

test('voluntary feature rejected in QA/ranked/replay context',()=>{
 const f=fixture();allow(f);for(const c of [{qa:true},{ranked:true},{replay:true}])assert.equal(f.api.feature('share_completed',{userInitiated:true,completed:true,...c}),false);assert.deepEqual(f.events,[]);
});


test('browser privacy ORs all DNT and GPC sources, including contradictory values',()=>{
 assert.equal(typeof usageModule.browserPrivacySignals,'function');const get=usageModule.browserPrivacySignals;
 for(const host of [{navigator:{doNotTrack:'0',msDoNotTrack:'1'}},{navigator:{doNotTrack:'0'},doNotTrack:'1'},{navigator:{doNotTrack:'yes'}},{navigator:{doNotTrack:0,msDoNotTrack:1}}])assert.equal(get(host).dnt,true);
 assert.equal(get({navigator:{doNotTrack:'0',globalPrivacyControl:true}}).gpc,true);assert.deepEqual(get({navigator:{doNotTrack:'0'},doNotTrack:'0'}),{dnt:false,gpc:false});
});
