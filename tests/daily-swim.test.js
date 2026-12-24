import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dailyKey,dailySeed,DailyAttempt,readDailyRecord,saveDailyRecord,ghostPose,dailyGhostFrame,DAILY_SECONDS} from '../src/daily-swim.js';

const store=()=>{const entries=new Map();return {getItem:key=>entries.get(key)??null,setItem:(key,value)=>entries.set(key,value),entries};};
test('same Eastern day shares a seed across midnight UTC and distinguishes midnight Eastern',()=>{
 const a=dailyKey(new Date('2026-12-23T01:00:00Z'));
 assert.equal(a,'2026-12-22');
 assert.equal(dailyKey(new Date('2026-12-23T04:59:59Z')),a);
 assert.equal(dailyKey(new Date('2026-12-23T05:00:00Z')),'2026-12-23');
 assert.equal(dailyKey(new Date('2026-07-01T03:59:59Z')),'2026-06-30');
 assert.notEqual(dailySeed(a),dailySeed('2026-12-23'));
 assert.equal(dailySeed(a),dailySeed(dailyKey(new Date('2026-12-22T05:00:00Z'))));
});
test('ready state does not cost time; a non-contact attempt finishes at exactly 90 seconds',()=>{
 const attempt=new DailyAttempt('2026-12-22');
 attempt.step({time:0,state:'ready',best:0,x:0,z:0,yaw:0});
 assert.equal(attempt.started,false);
 attempt.step({time:1,state:'running',best:250,x:1,z:10,yaw:.1});
 attempt.step({time:15,state:'running',best:250,pending:0,x:1,z:10,yaw:.1});
 assert.equal(attempt.best,250);
 assert.equal(attempt.remaining,75);
 attempt.step({time:DAILY_SECONDS-.01,state:'running',best:290,x:1,z:10,yaw:.1});
 assert.equal(attempt.complete,false);
 attempt.step({time:DAILY_SECONDS,state:'running',best:305,x:1,z:10,yaw:.1});
 assert.equal(attempt.complete,true);
 assert.equal(attempt.endReason,'time');
 attempt.step({time:100,state:'running',best:999,x:1,z:10,yaw:.1});
 assert.equal(attempt.best,305);
});
test('only completed higher attempts replace a bounded daily record without affecting the main profile',()=>{
 const local=store();local.setItem('swim.profile.v2','example');
 const first=new DailyAttempt('2026-12-22');
 first.step({time:10,state:'running',best:40,x:1,z:75,yaw:.1});
 assert.equal(saveDailyRecord(local,first),false);
 first.step({time:90,state:'running',best:440,x:3,z:555,yaw:.2});
 assert.equal(saveDailyRecord(local,first),true);
 assert.equal(readDailyRecord(local,first.key).best,440);
 assert.equal(readDailyRecord(local,'2026-12-23'),null);
 const lower=new DailyAttempt(first.key);
 lower.step({time:90,state:'running',best:45,x:4,z:60,yaw:0});
 assert.equal(saveDailyRecord(local,lower),false);
 assert.equal(readDailyRecord(local,first.key).best,440);
 assert.equal(local.getItem('swim.profile.v2'),'example');
 assert.ok(first.frames.length<=1801);
});
test('ghost interpolates position and wraps angular differences along the shortest arc',()=>{
 const frames=[[0,0,0,3.1],[.1,2,4,-3.1]];
 const p=ghostPose(frames,.05);
 assert.equal(p.x,1);assert.equal(p.z,2);assert.ok(Math.abs(p.yaw-Math.PI)<.001);
 assert.equal(ghostPose(frames,.2),null);
 assert.equal(ghostPose([],0),null);
});
test('Rapier starts two identical dry stock Connector traffic grids for the same daily seed',async()=>{
 const [{initRigidPhysics},{RigidSimulation}]=await Promise.all([import('../src/rigid-vehicle.js'),import('../src/rigid-sim.js')]);
 await initRigidPhysics();
 const seed=dailySeed('2026-12-22'),a=new RigidSimulation(seed,'porsche'),b=new RigidSimulation(seed,'porsche');
 try{
  const grid=s=>s.snapshot().traffic.map(c=>[c.id,c.x,c.z,c.type,c.color]);
  assert.deepEqual(grid(a),grid(b));assert.equal(a.route.id,'connector');assert.equal(a.mode,'endless');
  for(let i=0;i<60;i++){a.step({throttle:.7});b.step({throttle:.7});}
  assert.deepEqual(grid(a),grid(b));assert.equal(a.snapshot().best,b.snapshot().best);
 }finally{a.car.dispose();b.car.dispose();}
});

test('Daily rotates a known route, light and rain on Eastern dates without changing the launch-day preset',async()=>{
 const {dailyChallenge}=await import('../src/daily-swim.js');
 assert.deepEqual(dailyChallenge('2026-12-22'),{route:'connector',weather:'dry',time:'day',name:'Connector Run'});
 const list=Array.from({length:12},(_,i)=>dailyChallenge(new Date(Date.UTC(2026,11,23+i)).toISOString().slice(0,10)));
 assert.ok(new Set(list.map(x=>x.name)).size>=4);
 assert.ok(list.some(x=>x.route==='rural')&&list.some(x=>x.weather==='rain'));
 assert.deepEqual(dailyChallenge('2026-12-26'),dailyChallenge('2026-12-26'));
});
test('Daily shows a consecutive local completion streak, including scoreless finishes, without overwriting the ghost',async()=>{
 const {readDailyHistory}=await import('../src/daily-swim.js');
 const local=store();
 local.setItem('swim.daily.v1',JSON.stringify({key:'2026-12-22',best:220,frames:[[0,0,0,0],[90,100,0,0]]}));
 const finish=(day,score)=>{
  const a=new DailyAttempt(day);a.step({time:90,state:'running',best:score,x:0,z:55,yaw:0});return a;
 };
 assert.equal(readDailyHistory(local,'2026-12-23').streak,1);
 assert.equal(saveDailyRecord(local,finish('2026-12-23',0)),false);
 assert.equal(readDailyHistory(local,'2026-12-23').streak,2);
 assert.equal(readDailyRecord(local,'2026-12-23'),null);
 saveDailyRecord(local,finish('2026-12-23',330));
 assert.equal(readDailyRecord(local,'2026-12-23').best,330);
 saveDailyRecord(local,finish('2026-12-23',9));
 assert.equal(readDailyRecord(local,'2026-12-23').best,330);
 const stats=readDailyHistory(local,'2026-12-24');
 assert.equal(stats.streak,2);
 assert.deepEqual(stats.days.slice(-3).map(x=>[x.key,x.done]),[['2026-12-22',true],['2026-12-23',true],['2026-12-24',false]]);
 assert.equal(readDailyHistory(local,'2026-12-25').streak,0);
});


test('first confirmed collision ends a Daily attempt but an ordinary close pass does not',()=>{
 const key='2026-12-22',attempt=new DailyAttempt(key);
 attempt.step({time:5,state:'running',best:320,x:0,z:50,yaw:0,impacts:0,scoreEvent:{kind:'pass',label:'Near miss'}});
 assert.equal(attempt.complete,false);
 attempt.step({time:5.01666667,state:'running',best:320,x:.3,z:50.7,yaw:.1,impacts:1});
 assert.equal(attempt.endReason,'crash');
 assert.equal(attempt.frames.at(-1)[0],5.017);
 attempt.step({time:90,state:'running',best:900,x:1,z:200,yaw:0,impacts:0});
 assert.equal(attempt.best,320);
 const local=store();assert.equal(saveDailyRecord(local,attempt),true);
 assert.equal(readDailyRecord(local,key).best,320);
});

test('monotone ghost interpolation has continuous direction and follows the render alpha within one physics tick',()=>{
 const frames=[[0,0,0,0],[.1,.2,3,.2],[.2,2,8,.4],[.3,2,10,.4]];
 const dt=.000001;
 for(const [key,min,max] of [['x',0,2],['z',0,10],['yaw',0,.4]]){
  const x=ghostPose(frames,.1)[key],left=(x-ghostPose(frames,.1-dt)[key])/dt,right=(ghostPose(frames,.1+dt)[key]-x)/dt;
  assert.ok(Math.abs(left-right)<.02,[key,left,right].join(' '));
  for(let t=.001;t<.3;t+=.001)assert.ok(ghostPose(frames,t)[key]>=min&&ghostPose(frames,t)[key]<=max);
 }
 const frame1=dailyGhostFrame(frames,.10,.1166666,.25,{x:8,z:-20});
 const frame2=dailyGhostFrame(frames,.10,.1166666,.75,{x:8,z:-20});
 assert.ok(frame2.visualTime>frame1.visualTime&&frame2.pose.z>frame1.pose.z);
 const longer=[...frames,[1,2,10,.4]],at=ghostPose(longer,.1083333);
 const exact=dailyGhostFrame(longer,.1,.1166666,.5,at);
 assert.equal(exact.opacity,.29);
 assert.equal(exact.occlusion,1);
 const close=dailyGhostFrame(longer,.1,.1166666,.5,{x:at.x+.8,z:at.z,yaw:0});
 assert(close.occlusion>0&&close.occlusion<1);
 for(const player of [{x:at.x+1.93,z:at.z},{x:at.x,z:at.z+4.4},{x:at.x+3.7,z:at.z}]){
  const clear=dailyGhostFrame(longer,.1,.1166666,.5,player);
  assert.equal(clear.occlusion,0);
  assert(clear.opacity>=exact.opacity);
 }
 assert.equal(dailyGhostFrame(frames,.3,.31666,1,{x:0,z:-22}),null);
});
