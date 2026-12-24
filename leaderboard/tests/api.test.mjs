import assert from 'node:assert/strict';
import test from 'node:test';
import { createRankedHandler, MAX_REPLAY_BYTES } from '../api.mjs';
import { LeaderboardService } from '../service.mjs';
import { ReplayRecorder } from '../protocol.mjs';

const origin='https://henryvanness.com', base=origin+'/api/swim-ranked';
const json=(route,body,token,requestOrigin=origin)=>new Request(base+route,{method:'POST',headers:{'content-type':'application/json',origin:requestOrigin,...token?{authorization:'Bearer '+token}:{}},body:JSON.stringify(body)});
test('read-only default leaves public board accessible but never starts writes',async()=>{
  const s=new LeaderboardService();
  try{
    const api=createRankedHandler({service:s,origin});
    const r=await api(new Request(base+'/board?mode=endless&car=porsche&weather=dry'));
    assert.equal(r.status,200);assert.deepEqual((await r.json()).records,[]);
    assert.match(r.headers.get('cache-control'),/s-maxage/);
    assert.equal((await api(json('/players',{alias:'Guest',code:'test'}))).status,503);
  }finally{s.close();}
});

test('provisional ranked API validates origin, invite, upload limits and ownership',async()=>{
  let now=1_800_000_000_000;
  const s=new LeaderboardService({clock:()=>now});
  try{
    const api=createRankedHandler({service:s,origin,allowWrites:true,registrationCode:'private-fixture'});
    assert.equal((await api(json('/players',{alias:'Guest',code:'wrong'}))).status,403);
    assert.equal((await api(json('/players',{alias:'Guest',code:'private-fixture'},undefined,'https://other.example'))).status,403);
    assert.equal((await api(new Request(base+'/submit',{method:'POST',headers:{origin,'content-type':'application/json','content-length':String(MAX_REPLAY_BYTES+1)},body:'{}'}))).status,413);
    const registration=await api(json('/players',{alias:'Guest',code:'private-fixture'}));
    assert.equal(registration.status,201);assert.equal(registration.headers.get('cache-control'),'no-store');
    const guest=await registration.json();
    assert.match(guest.token,/^[0-9a-f]{64}$/);
    assert.equal((await api(json('/start',{mode:'endless',car:'porsche',weather:'dry'}))).status,401);
    const started=await api(json('/start',{mode:'endless',car:'porsche',weather:'dry'},guest.token));
    assert.equal(started.status,201);
    const run=await started.json(),recorder=new ReplayRecorder(run.rulesVersion);
    for(let i=0;i<240;i++)recorder.add({throttle:1});
    const replay=recorder.export();now+=5000;
    const forged=await api(json('/submit',{runId:run.id,replay:{...replay,score:99999999}},guest.token));
    assert.equal(forged.status,400);
    const submitted=await api(json('/submit',{runId:run.id,replay},guest.token));
    assert.equal(submitted.status,200);
    const data=await submitted.json();
    assert.equal(data.score>=0,true);
    const board=await (await api(new Request(base+'/board?mode=endless&car=porsche&weather=dry'))).json();
    assert.equal(board.category,'server-replayed-stock');
    if(data.score>0)assert.deepEqual(board.records,[{alias:'Guest',score:data.score,achievedAt:now}]);
    assert(!JSON.stringify(board).includes(guest.token));
    assert.equal((await api(json('/submit',{runId:run.id,replay},guest.token))).status,409);
  }finally{s.close();}
});

test('invite registration keeps the durable guest credential in an HttpOnly ranked-only cookie',async()=>{
 const s=new LeaderboardService();
 try{
  const api=createRankedHandler({service:s,origin,allowWrites:true,registrationCode:'private-fixture',cookieSessions:true});
  const joined=await api(json('/players',{alias:'Weekend Driver',code:'private-fixture'}));
  assert.equal(joined.status,201);
  assert.deepEqual(await joined.json(),{alias:'Weekend Driver'});
  const header=joined.headers.get('set-cookie')||'';
  assert.match(header,/^__Secure-swim-ranked=[0-9a-f]{64}; Path=\/api\/swim-ranked; Max-Age=31536000; HttpOnly; Secure; SameSite=Strict$/);
  const cookie=header.split(';')[0],choice={mode:'endless',car:'porsche',weather:'dry'};
  const session=await api(new Request(base+'/session',{headers:{cookie}}));
  assert.equal(session.headers.get('cache-control'),'no-store');
  assert.deepEqual(await session.json(),{alias:'Weekend Driver'});
  assert.equal((await api(new Request(base+'/session'))).status,401);
  const start=(from)=>new Request(base+'/start',{method:'POST',headers:{'content-type':'application/json',origin:from,cookie},body:JSON.stringify(choice)});
  assert.equal((await api(start(origin))).status,201);
  assert.equal((await api(start('https://other.example'))).status,403);
 }finally{s.close();}
});

test('friends beta denies anonymous boards, wrong presets and extra members',async()=>{
 const s=new LeaderboardService({maxPlayers:2});
 const choice={mode:'endless',car:'porsche',weather:'dry'};
 const short='/board?mode=endless&car=porsche&weather=dry';
 try{
  const api=createRankedHandler({service:s,origin,allowWrites:true,registrationCode:'beta-code-test-only',cookieSessions:true,privateBoard:true,preset:choice,statusProbe:false});
  assert.equal((await api(new Request(base+short))).status,401);
  assert.deepEqual((await (await api(new Request(base+'/status'))).json()).preset,choice);
  assert.equal((await api(json('/players',{alias:'Friend One',code:'not-admitted'}))).status,403);
  const send=(alias)=>api(json('/players',{alias,code:'beta-code-test-only'}));
  const joined=await send('Friend One');
  assert.equal(joined.status,201);
  const cookie=joined.headers.get('set-cookie').split(';')[0];
  const board=await api(new Request(base+short,{headers:{cookie}}));
  assert.equal(board.status,200);
  assert.match(board.headers.get('cache-control'),/^no-store$/);
  assert.equal((await api(new Request(base+'/board?mode=pursuit&car=porsche&weather=dry',{headers:{cookie}}))).status,400);
  const start=(weather)=>new Request(base+'/start',{method:'POST',headers:{'content-type':'application/json',origin,cookie},body:JSON.stringify({...choice,weather})});
  assert.equal((await api(start('rain'))).status,400);
  assert.equal((await api(start('dry'))).status,201);
  assert.equal((await send('Friend Two')).status,201);
  assert.equal((await send('Friend Full')).status,429);
 }finally{s.close();}
});
