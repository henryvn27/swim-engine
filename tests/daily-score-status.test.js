import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyBestStatus,bestConsentedDailyRun} from '../src/daily-score-status.js';

test('a larger on-device score never appears to be the smaller posted score',()=>{
 const sample={posted:36934,visible:36934,local:52340};
 assert.deepEqual(dailyBestStatus({...sample,exit:'Saved to leaderboard'}),{score:52340,status:'Local best · 36,934 on leaderboard'});
 assert.match(dailyBestStatus(sample).status,/36,934 on leaderboard/);
 assert.deepEqual(dailyBestStatus({posted:36934,visible:36934,local:36934}),{score:36934,status:'On leaderboard'});
 assert.deepEqual(dailyBestStatus({local:52340,exit:'Saved to leaderboard'}),{score:52340,status:'Local best · not on leaderboard'});
});
test('only a visible matching row confirms leaderboard status; accepted and retry states remain distinct',()=>{
 assert.deepEqual(dailyBestStatus({posted:110837,local:110837}),{score:110837,status:'Awaiting leaderboard confirmation'});
 assert.deepEqual(dailyBestStatus({posted:110837,local:110837,outsideTop:true}),{score:110837,status:'Saved · outside top 50'});
 assert.deepEqual(dailyBestStatus({posted:110837,visible:110837,local:110837}),{score:110837,status:'On leaderboard'});
 assert.deepEqual(dailyBestStatus({local:110837,retryAvailable:true}),{score:110837,status:'Local best · retry available'});
 assert.deepEqual(dailyBestStatus({local:110837,inSession:true}),{score:110837,status:'Local best · awaiting verification'});
 assert.deepEqual(dailyBestStatus({local:110837,exit:'Saving your Daily best…'}),{score:110837,status:'Verifying…'});
});

test('a later public visit prefers a higher explicitly public candidate, never a private run or different nickname',()=>{
 const now={intent:'disclosed-play-v2',key:'2026-12-24',seed:5,route:'connector',weather:'rain',time:'night',score:100,alias:'Swimmer 001'};
 const best={...now,score:300};
 assert.equal(bestConsentedDailyRun(now,best),best);
 assert.equal(bestConsentedDailyRun(now,{...best,intent:'private'}),now);
 assert.equal(bestConsentedDailyRun(now,{...best,alias:'Swimmer 002'}),now);
 assert.equal(bestConsentedDailyRun(now,{...best,seed:9}),now);
 assert.equal(bestConsentedDailyRun(null,best),null);
});
