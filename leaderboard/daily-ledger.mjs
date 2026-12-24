// Uses the public ranked player namespace and mutation/frame budget, but stores
// Daily results independently. Only the dedicated public Blob invokes this code.
import {randomUUID,createHash} from 'node:crypto';
import {checkDailyReplay,currentDailyRound} from './daily-replay.mjs';

import {dailyKey} from '../src/daily-swim.js';

const fail=()=>new Error('Daily round expired or unavailable');
function schema(s){
 s.db.exec(`CREATE TABLE IF NOT EXISTS daily_runs(
   id TEXT PRIMARY KEY, player_id TEXT NOT NULL REFERENCES players(id),
   round_key TEXT NOT NULL, version TEXT NOT NULL, issued_at INTEGER NOT NULL,
   expires_at INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'open'
 );
 CREATE INDEX IF NOT EXISTS daily_run_owner_round ON daily_runs(player_id,round_key);
 CREATE TABLE IF NOT EXISTS daily_records(
   player_id TEXT NOT NULL REFERENCES players(id),round_key TEXT NOT NULL,version TEXT NOT NULL,
   score INTEGER NOT NULL,achieved_at INTEGER NOT NULL,PRIMARY KEY(player_id,round_key,version)
 );
 CREATE INDEX IF NOT EXISTS daily_rank ON daily_records(round_key,version,score DESC,achieved_at);`);
}
export function startDaily(s,token,key){
 const owner=s.owner(token),now=s.clock(),round=currentDailyRound(now);
 if(key!==round.key||round.endsAt-now<round.seconds*1000+5000)throw fail();
 schema(s);
 return s.atomic(()=>{
  const used=s.db.prepare('SELECT count(*) AS n FROM daily_runs WHERE player_id=? AND round_key=?').get(owner,round.key).n;
  if(used>=3)throw new Error('Daily attempt limit reached');
  const ticket={...round,id:randomUUID(),issuedAt:now,expiresAt:Math.min(now+5*60_000,round.endsAt)};
  s.reserveMutations(1,now);
  s.db.prepare('INSERT INTO daily_runs(id,player_id,round_key,version,issued_at,expires_at) VALUES (?,?,?,?,?,?)')
   .run(ticket.id,owner,key,round.rulesVersion,now,ticket.expiresAt);
  return ticket;
 });
}
export function claimDaily(s,token,id,replay){
 const owner=s.owner(token),now=s.clock(),round=currentDailyRound(now);
 if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))throw fail();
 schema(s);
 return s.atomic(()=>{
  const row=s.db.prepare("SELECT id, round_key AS key,version AS rulesVersion,issued_at AS issuedAt,expires_at AS expiresAt FROM daily_runs WHERE id=? AND player_id=? AND status='open'").get(id,owner);
  if(!row||row.key!==round.key||row.rulesVersion!==round.rulesVersion)throw fail();
  const ticket={...round,...row},trace=checkDailyReplay(ticket,replay,now);
  if(usedSubmissions(s,owner,round.key)>=3)throw new Error('Daily submission limit reached');
  s.reserve(trace.frames,now);s.reserveMutations(2,now);
  const update=s.db.prepare("UPDATE daily_runs SET status='verifying' WHERE id=? AND player_id=? AND status='open'").run(id,owner);
  if(update.changes!==1)throw fail();
  return {owner,ticket,frames:trace.frames,submittedAt:now};
 });
}
const usedSubmissions=(s,owner,key)=>s.db.prepare("SELECT count(*) AS n FROM daily_runs WHERE player_id=? AND round_key=? AND status!='open'").get(owner,key).n;
export function dailyAllowance(s,token){
 const owner=s.owner(token),key=currentDailyRound(s.clock()).key;
 schema(s);
 return {key,limit:3,remaining:Math.max(0,3-usedSubmissions(s,owner,key))};
}
function publicBest(s,owner,{key,rulesVersion}){
 return s.db.prepare('SELECT score FROM daily_records WHERE player_id=? AND round_key=? AND version=?').get(owner,key,rulesVersion)?.score??0;
}
export function dailyStatus(s,token){
 const owner=s.owner(token),round=currentDailyRound(s.clock());
 schema(s);
 return {key:round.key,publicBest:publicBest(s,owner,round)};
}
export function claimOfflineDaily(s,token,key,replay,expectedScore){
 const owner=s.owner(token),now=s.clock(),round=currentDailyRound(now);
 if(key!==round.key)throw fail();
 if(!Number.isSafeInteger(expectedScore)||expectedScore<1)throw new Error('Invalid replay: expected score required');
 // Offline runs have no server-issued start. Only time since the course
 // opened counts; the server never uses a client time for verification.
 let lo=now-172800000,hi=now;
 while(hi-lo>1){
  const mid=Math.floor((lo+hi)/2);
  if(dailyKey(new Date(mid))===key)hi=mid;else lo=mid;
 }
 const trace=checkDailyReplay({...round,issuedAt:hi,expiresAt:round.endsAt},replay,now);
 const id='local:'+createHash('sha256').update(JSON.stringify([owner,key,round.rulesVersion,trace.segments])).digest('hex');
 schema(s);
 return s.atomic(()=>{
  // The client score is only an inexpensive eligibility hint. Never use
  // it for ranking: the replay must independently produce the exact score.
  // A CAS retry checks the newest day, verified best and pending claim
  // before reserving either shared verification budget.
  if(expectedScore<=publicBest(s,owner,round))throw new Error('Daily score did not improve');
  if(s.db.prepare('SELECT id FROM daily_runs WHERE id=?').get(id))throw new Error('Daily replay already submitted');
  if(s.db.prepare(`SELECT id FROM daily_runs WHERE player_id=? AND round_key=? AND version=?
    AND status='verifying' AND id GLOB 'local:*' AND issued_at>? AND expires_at>?`).get(owner,key,round.rulesVersion,now-120_000,now))throw new Error('Daily save verification in progress');
  s.reserve(trace.frames,now);s.reserveMutations(2,now);
  const ticket={...round,id,issuedAt:hi,expiresAt:round.endsAt};
  s.db.prepare("INSERT INTO daily_runs(id,player_id,round_key,version,issued_at,expires_at,status) VALUES (?,?,?,?,?,?,'verifying')")
   .run(id,owner,key,round.rulesVersion,now,Math.min(now+120_000,round.endsAt));
  return {owner,ticket,frames:trace.frames,submittedAt:now};
 });
}
export function rejectDaily(s,claim){
 s.db.prepare("UPDATE daily_runs SET status='rejected' WHERE id=? AND player_id=? AND status='verifying'").run(claim.ticket.id,claim.owner);
}
export function finishDaily(s,claim,result){
 const {owner,ticket}=claim;
 if(result.key!==ticket.key||result.rulesVersion!==ticket.rulesVersion||result.frames!==claim.frames||!Number.isSafeInteger(result.score)||result.score<0)throw fail();
 return s.atomic(()=>{
  if(s.db.prepare("UPDATE daily_runs SET status='complete' WHERE id=? AND player_id=? AND status='verifying'").run(ticket.id,owner).changes!==1)throw fail();
  if(result.score<=0)return false;
  return s.db.prepare(`INSERT INTO daily_records VALUES (?,?,?,?,?) ON CONFLICT(player_id,round_key,version)
   DO UPDATE SET score=excluded.score,achieved_at=excluded.achieved_at WHERE excluded.score>daily_records.score`)
   .run(owner,ticket.key,ticket.rulesVersion,result.score,claim.submittedAt).changes===1;
 });
}
export function topDaily(s,{key,rulesVersion}){
 schema(s);
 return s.db.prepare(`SELECT p.alias,r.score,r.achieved_at AS achievedAt
  FROM daily_records r JOIN players p ON p.id=r.player_id WHERE r.round_key=? AND r.version=?
  ORDER BY r.score DESC,r.achieved_at ASC,p.id ASC LIMIT 50`).all(key,rulesVersion).map(row=>({...row}));
}
