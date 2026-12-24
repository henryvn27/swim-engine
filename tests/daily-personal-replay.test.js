import test from 'node:test';
import assert from 'node:assert/strict';
import {DailyAttempt} from '../src/daily-swim.js';
import {recordDailyReplay,readBestDailyReplay,saveBestDailyReplay,playDailyReplay} from '../src/daily-personal-replay.js';
import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
await initRigidPhysics();
function make({seed,route,weather}){
 const sim=new RigidSimulation(seed,'porsche',{});
 sim.setRoute(route);sim.car.wet=weather==='rain';return sim;
}
function record(key,inputs){
 const run=new DailyAttempt(key),sim=make({seed:run.seed,...run.challenge}),recorder=recordDailyReplay(),frames=[];
 for(let index=0;index<5500&&!run.complete;index++){
  const input=inputs(index,sim);
  const before=sim.state;
  recorder.add(input,before);sim.step(input);const snap=sim.snapshot();
  run.step(snap);
  if(snap.state!=='ready')frames.push(snap);
 }
 sim.car.dispose();
 assert(run.complete);
 return {run,frames,replay:recorder.finish(run,frames.at(-1))};
}
test('recreates every live physics snapshot including traffic and first impact from exact control floats',()=>{
 const {run,frames,replay}=record('2026-12-24',(i)=>i<70?{}:{throttle:.9171128525733948,steer:i<115?0:.81235729499,brake:0,handbrake:0});
 assert.equal(run.endReason,'crash');assert.equal(replay.count,frames.length);
 assert.equal(replay.rows[0][1],.9171128525733948);
 assert(replay.rows.length<6);
 const player=playDailyReplay(replay,make);
 for(const expected of frames){player.step();assert.deepEqual(player.current,expected);}
 assert(player.ended&&player.compatible);
 player.restart();player.step();assert.deepEqual(player.current,frames[0]);
 player.dispose();
});
test('90-second replay preserves terminal snapshot and rejects earlier or corrupt local records',()=>{
 const {run,replay,frames}=record('2026-12-23',(i,s)=>i<70?{throttle:.35}:s.speed>.02?{brake:.8}:{});
 assert.equal(run.endReason,'time');assert.equal(replay.count,5400);
 assert(JSON.stringify(replay).length<1000);
 const storage=new Map();storage.setItem=(...args)=>storage.set(...args);storage.getItem=k=>storage.get(k);
 saveBestDailyReplay(storage,replay);
 assert.deepEqual(readBestDailyReplay(storage,run,run.best),replay);
 assert.equal(readBestDailyReplay(storage,run,run.best+1),null);
 assert.equal(readBestDailyReplay(storage,new DailyAttempt('2026-12-24'),run.best),null);
 const entry=[...storage.keys()][0];
 storage.setItem(entry,JSON.stringify({...replay,count:10}));
 assert.equal(readBestDailyReplay(storage,run,run.best),null);
 const player=playDailyReplay(replay,make);
 while(!player.ended)player.step();
 assert(player.compatible);assert.deepEqual(player.current,frames.at(-1));player.dispose();
});
