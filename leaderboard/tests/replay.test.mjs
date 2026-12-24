import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ReplayRecorder, MAX_RANKED_FRAMES, validateReplay } from '../protocol.mjs';
import { verifyReplay, RULES_VERSION } from '../replay.mjs';
import { LeaderboardService } from '../service.mjs';
import { initRigidPhysics } from '../../src/rigid-vehicle.js';
import { RigidSimulation } from '../../src/rigid-sim.js';

await initRigidPhysics();
const now = 1_800_000_000_000;
const ticket = (fields={}) => ({
  id: 'trusted-ticket', rulesVersion: RULES_VERSION, seed:43, mode:'endless', car:'porsche',
  weather:'dry', class:'stock', issuedAt:now-30_000, expiresAt:now+10_000, ...fields
});
const rec = new ReplayRecorder(RULES_VERSION);
const live = new RigidSimulation(43,'porsche');
let expected;
try {
  for (let i=0;i<1200;i++){
    const input={throttle:1,steer:i%180===0?.1:0,brake:0,handbrake:0};
    live.step(input);rec.add(input);
  }
  const snap=live.snapshot();
  expected={best:snap.best,active:snap.score,impacts:snap.impacts};
} finally { live.car.dispose(); }
const replay = rec.export();

test('record and validate exactly the inputs passed to the live 60Hz simulation',()=>{
  const parsed=validateReplay(replay,RULES_VERSION);
  assert.equal(parsed.frames,1200);
  assert(parsed.segments.length<1200);
  assert.equal(parsed.segments[0][3],.1);
  assert.equal(parsed.segments[1][3],0);
});

test('server replay returns best uninterrupted streak after subsequent crashes, never lifetime points',async()=>{
  assert(expected.best>0&&expected.impacts>0&&expected.best>expected.active);
  const result=await verifyReplay(ticket(),replay,{now});
  assert.equal(result.score,expected.best);
  assert.equal(result.currentStreak,expected.active);
  assert.equal(result.impacts,expected.impacts);
  assert.equal(result.frames,1200);
  const repeated=await verifyReplay(ticket(),replay,{now});
  assert.deepEqual(result,repeated);
});

test('replay rejects invalid, injected, overlong and wrong-version traces before physics',async()=>{
  for (const bad of [
    {...replay,score:99999999},
    {...replay,seed:999},
    {...replay,segments:[[1,1,0,1.01,0]]},
    {...replay,segments:[[1,NaN,0,0,0]]},
    {...replay,segments:[[1,1,0,0,0,123]]},
    {...replay,segments:[[0,1,0,0,0]]},
    {...replay,segments:[[MAX_RANKED_FRAMES+1,1,0,0,0]]},
    {...replay,rulesVersion:'wrong'},
  ]) assert.throws(()=>validateReplay(bad,RULES_VERSION));
  await assert.rejects(()=>verifyReplay(ticket({class:'modified'}),replay,{now}));
  await assert.rejects(()=>verifyReplay(ticket({issuedAt:now-1000}),replay,{now}));
  await assert.rejects(()=>verifyReplay(ticket({expiresAt:now-1}),replay,{now}));
  await assert.rejects(()=>verifyReplay(ticket({car:'invented'}),replay,{now}));
});

test('service trusts its issued seed and time, rejects a different player and refuses duplicate completion',async()=>{
  let time=now;
  const s=new LeaderboardService({clock:()=>time,dailyFrames:MAX_RANKED_FRAMES*3});
  try{
    const a=s.createPlayer('Henry'),b=s.createPlayer('Other');
    const run=s.start(a.token,{mode:'endless',car:'porsche',weather:'dry'});
    assert.notEqual(a.token,b.token);
    const recorder=new ReplayRecorder(run.rulesVersion);
    for(let i=0;i<600;i++)recorder.add({throttle:1,steer:i%180===0?.1:0});
    const input=recorder.export();
    await assert.rejects(()=>s.submit(b.token,run.id,input),/run not available/i);
    await assert.rejects(()=>s.submit(a.token,run.id,input),/too early/i);
    time+=11_000;
    const result=await s.submit(a.token,run.id,input);
    assert.equal(result.mode,'endless');
    assert.equal(result.car,'porsche');
    assert.equal(result.score>=0,true);
    await assert.rejects(()=>s.submit(a.token,run.id,input),/run not available/i);
    const board=s.top({mode:'endless',car:'porsche',weather:'dry'});
    assert(board.length<=1);
    if(result.score>0)assert.equal(board[0].score,result.score);
    assert(board.every(row=>!Object.hasOwn(row,'token')&&!Object.hasOwn(row,'runId')));
    assert.deepEqual(s.top({mode:'pursuit',car:'i3',weather:'rain'}),[]);
  } finally{s.close();}
});

test('durable database survives process-harness reopen; a frame-budget rejection does not spend or consume a run',async()=>{
  let time=now;
  const folder=mkdtempSync(join(tmpdir(),'swim-leaderboard-test-')),path=join(folder,'ledger.sqlite');
  let s=new LeaderboardService({path,clock:()=>time,dailyFrames:1});
  try{
    const p=s.createPlayer('Persisted'),ticket=s.start(p.token,{mode:'endless',car:'porsche',weather:'dry'});
    const rec=new ReplayRecorder(ticket.rulesVersion);
    for(let i=0;i<240;i++)rec.add({throttle:1});
    time+=5000;
    await assert.rejects(()=>s.submit(p.token,ticket.id,rec.export()),/budget reached/i);
    s.close();
    s=new LeaderboardService({path,clock:()=>time,dailyFrames:MAX_RANKED_FRAMES});
    const result=await s.submit(p.token,ticket.id,rec.export());
    await assert.rejects(()=>s.submit(p.token,ticket.id,rec.export()),/run not available/i);
    s.close();
    s=new LeaderboardService({path,clock:()=>time});
    assert.equal(s.db.prepare('SELECT status FROM runs WHERE id=?').get(ticket.id).status,'complete');
    assert.equal(s.db.prepare('SELECT reserved_frames AS n FROM budgets WHERE period LIKE ?').get('day:%').n,240);
    if(result.score>0)assert.equal(s.top({mode:'endless',car:'porsche',weather:'dry'})[0].score,result.score);
  }finally{s.close();rmSync(folder,{recursive:true,force:true});}
});
