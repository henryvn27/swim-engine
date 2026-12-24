import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyBestStatus,bestConsentedDailyRun} from '../src/daily-score-status.js';

test('a larger on-device score never appears to be the smaller posted score',()=>{
 const sample={posted:36934,local:52340};
 assert.deepEqual(dailyBestStatus({...sample,exit:'Saved to leaderboard'}),{score:52340,status:'Best on this device · 36,934 on the leaderboard'});
 assert.match(dailyBestStatus(sample).status,/36,934 on the leaderboard/);
 assert.deepEqual(dailyBestStatus({posted:36934,local:36934}),{score:36934,status:'On the leaderboard'});
 assert.deepEqual(dailyBestStatus({local:52340,exit:'Saved on this device. Not sent to the leaderboard.'}),{score:52340,status:'Saved on this device. Not sent to the leaderboard.'});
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
