import assert from 'node:assert/strict';
import test from 'node:test';
import {createRankedHandler} from '../api.mjs';
import {BlobBackedLeaderboard,createInitialBlob,PUBLIC_LEDGER_PATH} from '../blob-ledger.mjs';
import {claimOfflineDaily,finishDaily} from '../daily-ledger.mjs';
import {currentDailyRound,verifyDailyReplay,DAILY_MAX_FRAMES} from '../daily-replay.mjs';
import {ReplayRecorder} from '../protocol.mjs';
import {RULES_VERSION} from '../replay.mjs';
import {RigidSimulation} from '../../src/rigid-sim.js';
import {initRigidPhysics} from '../../src/rigid-vehicle.js';

const ts=s=>Date.parse(s);
test('the authoritative New York day has one global rollover and respects DST',()=>{
 for(const [before,after] of [
  ['2026-12-24T04:59:59.999Z','2026-12-24T05:00:00.000Z'],
  ['2027-07-24T03:59:59.999Z','2027-07-24T04:00:00.000Z'],
  ['2027-03-15T03:59:59.999Z','2027-03-15T04:00:00.000Z']
 ]){
  const left=currentDailyRound(ts(before)),right=currentDailyRound(ts(after));
  assert.equal(left.endsAt,ts(after));assert.notEqual(left.key,right.key);
  assert.notEqual(left.seed,right.seed);assert.notEqual(left.rulesVersion,RULES_VERSION);
  assert.equal(left.rulesVersion,right.rulesVersion);
 }
 const first=currentDailyRound(ts('2026-12-23T07:00:00Z')),second=currentDailyRound(ts('2026-12-23T23:00:00Z'));
 assert.deepEqual(first,second);assert.equal(first.route,'rural');assert.equal(first.weather,'dry');
});

const fakeSdk=()=>{
 class BlobPreconditionFailedError extends Error {}
 const files=new Map();
 return {
   BlobPreconditionFailedError,
   async get(path){const f=files.get(path);return f&&{statusCode:200,blob:{size:f.bytes.length,etag:String(f.etag)},stream:new Response(f.bytes).body};},
   async put(path,bytes,{allowOverwrite,ifMatch}){const f=files.get(path);if(f&&(!allowOverwrite||String(f.etag)!==ifMatch))throw new BlobPreconditionFailedError();files.set(path,{bytes:Buffer.from(bytes),etag:(f?.etag||0)+1});}
 };
};
const origin='https://henryvanness.com',prefix='/api/swim-ranked-public';
const req=(path,{data,cookie,site=origin}={})=>new Request(origin+prefix+path,data?{method:'POST',headers:{origin:site,'Content-Type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify(data)}:{headers:cookie?{cookie}:{}});
const allTime={mode:'endless',car:'porsche',weather:'dry'};

async function drivingTrace(ticket,steerStart=220){
 await initRigidPhysics();
 const sym=new RigidSimulation(ticket.seed,ticket.car), recorder=new ReplayRecorder(ticket.rulesVersion);
 sym.setRoute(ticket.route);sym.car.wet=ticket.weather==='rain';
 try{
  for(let i=0;i<DAILY_MAX_FRAMES;i++){
   const input={throttle:1,steer:i<steerStart?0:.9};
   recorder.add(input);sym.step(input);
   if(sym.impacts>0)break;
  }
  const score=sym.snapshot().best;assert(score>0);assert(sym.impacts>0);
  return {recorder,score};
 }finally{sym.car.dispose();}
}
test('open ranked Daily uses real server replay, rejects forged/partial/stale traces, and cannot cross boards',async()=>{
 const sdk=fakeSdk();await createInitialBlob(sdk);await createInitialBlob(sdk,{ledgerPath:PUBLIC_LEDGER_PATH});
 const privateLedger=new BlobBackedLeaderboard({sdk});
 assert.throws(()=>privateLedger.topDaily(currentDailyRound(Date.now())),/unavailable/);
 let now=ts('2026-12-23T10:00:00.000Z');
 const clock=()=>now,service=new BlobBackedLeaderboard({sdk,clock,ledgerPath:PUBLIC_LEDGER_PATH,dailyMutations:20});
 const api=createRankedHandler({service,origin,prefix,cookieName:'__Secure-swim-ranked-public',allowWrites:true,publicEnrollment:true,cookieSessions:true,dailyRanked:true,clock});
 const board=await api(req('/daily'));
 assert.equal(board.status,200);assert.match(board.headers.get('vercel-cdn-cache-control'),/s-maxage=60/);
 assert.deepEqual((await board.json()).records,[]);
 const round=currentDailyRound(now);
 assert.equal((await api(req('/daily-start',{data:{key:round.key}}))).status,401);
 const registration=await api(req('/players',{data:{alias:'Daily Driver',publish:true}}));
 const cookie=registration.headers.get('set-cookie').split(';')[0];
 assert.equal((await api(req('/daily-start',{data:{key:round.key},cookie,site:'https://example.com'}))).status,403);
 assert.equal((await api(req('/daily-start',{data:{key:round.key,seed:1},cookie}))).status,400);
 assert.equal((await api(req('/daily-start',{data:{key:'2026-12-22'},cookie}))).status,409);
 const issued=await api(req('/daily-start',{data:{key:round.key},cookie}));assert.equal(issued.status,201);
 const ticket=await issued.json();assert.equal(ticket.seed,round.seed);assert.equal(ticket.route,round.route);assert.equal(ticket.class,'stock');
 assert.match(issued.headers.get('cache-control'),/no-store/);
 const {recorder,score}=await drivingTrace(ticket);
 const replay=recorder.export(),data={runId:ticket.id,replay};
 assert.equal((await api(req('/daily-submit',{cookie,data}))).status,409);
 const partial={rulesVersion:replay.rulesVersion,segments:[[120,1,0,0,0]]};
 await assert.rejects(()=>verifyDailyReplay(ticket,partial,{now:now+15_000}),/unfinished/);
 const over={...replay,segments:[...replay.segments,[1,1,0,0,0]]};
 await assert.rejects(()=>verifyDailyReplay(ticket,over,{now:now+15_000}),/after Daily finish/);
 now+=Math.ceil(recorder.frames*1000/60)+800;
 assert.equal((await api(req('/daily-submit',{cookie,data:{...data,score:700000}}))).status,400);
 const other=await api(req('/players',{data:{alias:'Other Driver',publish:true}}));
 const stranger=other.headers.get('set-cookie').split(';')[0];
 assert.equal((await api(req('/daily-submit',{cookie:stranger,data}))).status,409);
 const results=await Promise.all([api(req('/daily-submit',{cookie,data})),api(req('/daily-submit',{cookie,data}))]);
 assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
 const verified=await results.find(r=>r.status===200).json();
 assert.equal(verified.score,score);assert.equal(verified.finish,'crash');assert.equal(verified.frames,recorder.frames);
 const listed=await (await api(req('/daily'))).json();
 assert.deepEqual(listed.records,[{alias:'Daily Driver',score,achievedAt:now}]);
 assert.deepEqual(await service.top(allTime),[]);
 now=round.endsAt-300;
 assert.equal((await api(req('/daily'))).headers.get('vercel-cdn-cache-control'),null);
 assert.equal((await api(req('/daily-start',{data:{key:round.key},cookie}))).status,409);
 now=round.endsAt;
 const newBoard=await (await api(req('/daily'))).json();
 assert.notEqual(newBoard.round.key,round.key);assert.deepEqual(newBoard.records,[]);
 assert.equal((await api(req('/daily-submit',{cookie,data}))).status,409);
});

test('a clean run is terminal after exactly 5,400 active frames',async()=>{
 const issuedAt=ts('2026-12-23T11:00:00Z'),now=issuedAt+91_000;
 const round=currentDailyRound(issuedAt),ticket={...round,issuedAt,expiresAt:issuedAt+5*60_000};
 const replay={rulesVersion:round.rulesVersion,segments:[[1,0,0,.5,0],[DAILY_MAX_FRAMES-1,0,0,0,0]]};
 const checked=await verifyDailyReplay(ticket,replay,{now});
 assert.equal(checked.finish,'time');assert.equal(checked.frames,5400);assert.equal(checked.impacts,0);
});

test('offline Daily saves are best-only with no player count cap and retain the shared verification budget',async()=>{
 const sdk=fakeSdk();await createInitialBlob(sdk,{ledgerPath:PUBLIC_LEDGER_PATH});
 let now=ts('2026-12-23T10:00:00.000Z');
 const clock=()=>now,service=new BlobBackedLeaderboard({sdk,clock,ledgerPath:PUBLIC_LEDGER_PATH,dailyMutations:30});
 const options={origin,prefix,cookieName:'__Secure-swim-ranked-public',allowWrites:true,publicEnrollment:true,cookieSessions:true,dailyRanked:true,clock};
 const api=createRankedHandler({service,...options});
 const reg=async alias=>(await api(req('/players',{data:{alias,publish:true}}))).headers.get('set-cookie').split(';')[0];
 const cookie=await reg('Offline Driver'),otherCookie=await reg('Other Offline'),round=currentDailyRound(now);
 const status=async owner=>await (await api(req('/daily-status',{cookie:owner}))).json();
 const allowance=async()=>await (await api(req('/daily-allowance',{cookie}))).json();
 const budget=()=>service.read(s=>s.db.prepare('SELECT * FROM budgets ORDER BY period').all());
 const runs=[];
 for(const t of [95,125,155,175,195,220,245,270,285])runs.push(await drivingTrace(round,t));
 const increasing=[...new Map(runs.sort((a,b)=>a.score-b.score).map(run=>[run.score,run])).values()];
 assert(increasing.length>=7,'need independently replayed, distinct scores');
 const requestData=({recorder,score})=>({key:round.key,replay:recorder.export(),expectedScore:score});
 const submit=(run,owner=cookie)=>api(req('/daily-save',{cookie:owner,data:requestData(run)}));
 assert.equal((await api(req('/daily-status'))).status,401);
 assert.equal((await api(req('/daily-status',{cookie:'__Secure-swim-ranked-public='+'f'.repeat(64)}))).status,401);
 assert.equal((await api(req('/daily-status',{cookie,data:{}}))).status,405);
 assert.match((await api(req('/daily-status',{cookie}))).headers.get('cache-control'),/private, no-store/);
 assert.deepEqual(await status(cookie),{key:round.key,publicBest:0});
 assert.deepEqual(await status(otherCookie),{key:round.key,publicBest:0});
 assert.deepEqual(await allowance(),{key:round.key,limit:3,remaining:3});
 assert.equal((await api(req('/daily-save',{data:requestData(increasing[0])}))).status,401);
 assert.equal((await api(req('/daily-save',{data:requestData(increasing[0]),cookie,site:'https://example.com'}))).status,403);
 assert.equal((await (await api(req('/daily'))).json()).bestOnly,true);
 for(const run of increasing.slice(0,4)){
  const res=await submit(run);
  assert.equal(res.status,200);assert.equal((await res.json()).score,run.score);
  assert.deepEqual(await status(cookie),{key:round.key,publicBest:run.score});
 }
 assert.equal((await allowance()).remaining,0,'old clients still see the original allowance shape');
 const spent=await budget();
 const worse=await submit(increasing[1]);
 assert.equal(worse.status,409);assert.equal((await worse.json()).error,'This run does not beat your public Daily best');
 assert.equal((await submit(increasing[3])).status,409);
 assert.deepEqual(await budget(),spent,'equal and lower scores do not touch a shared budget');
 assert.deepEqual(await status(otherCookie),{key:round.key,publicBest:0});
 const forged=await api(req('/daily-save',{cookie,data:{...requestData(increasing[4]),expectedScore:increasing[4].score+71}}));
 assert.equal(forged.status,400,'an unverified score hint does not grant a best');
 assert.equal((await status(cookie)).publicBest,increasing[3].score);

 const candidates=increasing.slice(5,7);
 const parallel=await Promise.all(candidates.map(run=>submit(run)));
 assert.deepEqual(parallel.map(r=>r.status).sort(),[200,409]);
 const denied=await parallel.find(r=>r.status===409).json();
 assert.match(denied.error,/already being verified|does not beat/);
 const highest=candidates.at(-1);
 if((await status(cookie)).publicBest<highest.score)assert.equal((await submit(highest)).status,200,'a genuinely higher interrupted attempt can retry');
 assert.equal((await status(cookie)).publicBest,highest.score);
 const board=await (await api(req('/daily'))).json();
 assert.deepEqual(board.records,[{alias:'Offline Driver',score:highest.score,achievedAt:now}], 'only highest verified score appears');

 const writes=(await budget()).find(row=>row.period.startsWith('writes:day:')).reserved_frames;
 const budgetLimited=createRankedHandler({...options,service:new BlobBackedLeaderboard({sdk,clock,ledgerPath:PUBLIC_LEDGER_PATH,dailyMutations:writes+1})});
 const exhausted=await budgetLimited(req('/daily-save',{cookie:otherCookie,data:requestData(increasing[0])}));
 assert.equal(exhausted.status,429);
 assert.equal((await exhausted.json()).error,'Ranked capacity reached; try later');
 assert.deepEqual(await status(otherCookie),{key:round.key,publicBest:0});
 now=round.endsAt;
 assert.deepEqual(await allowance(),{key:currentDailyRound(now).key,limit:3,remaining:3});
 assert.deepEqual(await status(cookie),{key:currentDailyRound(now).key,publicBest:0});
 assert.equal((await submit(highest)).status,409);
 assert.deepEqual((await (await api(req('/daily'))).json()).records,[]);
});

test('an abandoned offline verifier does not block the whole day and late finalization cannot replace a newer best',async()=>{
 const sdk=fakeSdk();await createInitialBlob(sdk,{ledgerPath:PUBLIC_LEDGER_PATH});
 let now=ts('2026-12-23T10:00:00.000Z');
 const clock=()=>now,service=new BlobBackedLeaderboard({sdk,clock,ledgerPath:PUBLIC_LEDGER_PATH,dailyMutations:12});
 const {token}=await service.createPlayer('Lease Driver'),round=currentDailyRound(now);
 const [low,high]=(await Promise.all([drivingTrace(round,110),drivingTrace(round,240)])).sort((a,b)=>a.score-b.score);
 assert(high.score>low.score);
 const lowReplay=low.recorder.export(),highReplay=high.recorder.export();
 const abandoned=await service.mutate(s=>claimOfflineDaily(s,token,round.key,lowReplay,low.score));
 const untouched=await service.read(s=>s.db.prepare('SELECT * FROM budgets ORDER BY period').all());
 await assert.rejects(()=>service.submitOfflineDaily(token,round.key,highReplay,high.score),/verification in progress/);
 assert.deepEqual(await service.read(s=>s.db.prepare('SELECT * FROM budgets ORDER BY period').all()),untouched);
 now+=121_000;
 assert.equal((await service.submitOfflineDaily(token,round.key,highReplay,high.score)).score,high.score);
 const earlier=await verifyDailyReplay(abandoned.ticket,lowReplay,{now:abandoned.submittedAt});
 assert.equal(await service.mutate(s=>finishDaily(s,abandoned,earlier)),false);
 assert.deepEqual(await service.dailyStatus(token),{key:round.key,publicBest:high.score});
});
