// Local-only durable harness. Use a *new isolated managed DB* for production;
// never deploy this filesystem SQLite service in ephemeral serverless storage.
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { RULES_VERSION, checkRun, validClass, verifyReplay } from './replay.mjs';
import { MAX_RANKED_FRAMES } from './protocol.mjs';

const hashToken=t=>createHash('sha256').update(t).digest('hex');
const UTC = ms=>new Date(ms).toISOString();
const TWENTY_MINUTES=20*60_000;
const fail=()=>new Error('Run not available');
const validAlias=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9 _-]{1,18}[A-Za-z0-9]$/.test(s);

export class LeaderboardService {
  constructor({path=':memory:',clock=Date.now,dailyFrames=90_000,monthlyFrames=2_500_000,dailyMutations=45,monthlyMutations=1200,maxPlayers=Infinity}={}){
    this.clock=clock;this.dailyFrames=dailyFrames;this.monthlyFrames=monthlyFrames;this.dailyMutations=dailyMutations;this.monthlyMutations=monthlyMutations;this.maxPlayers=maxPlayers;
    this.db=new DatabaseSync(path);
    this.db.exec(`
      PRAGMA foreign_keys=ON;
      PRAGMA busy_timeout=3000;
      CREATE TABLE IF NOT EXISTS players(
        id TEXT PRIMARY KEY, alias TEXT NOT NULL COLLATE NOCASE UNIQUE, token_hash TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS runs(
        id TEXT PRIMARY KEY, player_id TEXT NOT NULL REFERENCES players(id),
        version TEXT NOT NULL, seed INTEGER NOT NULL, mode TEXT NOT NULL, car TEXT NOT NULL,
        weather TEXT NOT NULL, category TEXT NOT NULL, issued_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'open'
      );
      CREATE INDEX IF NOT EXISTS run_owner_time ON runs(player_id,issued_at);
      CREATE TABLE IF NOT EXISTS budgets(period TEXT PRIMARY KEY, reserved_frames INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS records(
        player_id TEXT NOT NULL REFERENCES players(id), version TEXT NOT NULL, mode TEXT NOT NULL,
        car TEXT NOT NULL, weather TEXT NOT NULL, category TEXT NOT NULL, score INTEGER NOT NULL,
        achieved_at INTEGER NOT NULL, PRIMARY KEY(player_id,version,mode,car,weather,category)
      );
      CREATE INDEX IF NOT EXISTS ranked ON records(version,mode,car,weather,category,score DESC,achieved_at);
    `);
  }
  atomic(fn){
    this.db.exec('BEGIN IMMEDIATE');
    try{const result=fn();this.db.exec('COMMIT');return result;}
    catch(error){this.db.exec('ROLLBACK');throw error;}
  }
  createPlayer(alias){
    if(!validAlias(alias))throw new Error('Choose a 3–20 character display name');
    const now=this.clock(),token=randomBytes(32).toString('hex'),id=randomUUID();
    return this.atomic(()=>{
      if(this.db.prepare('SELECT count(*) AS n FROM players').get().n>=this.maxPlayers)
        throw new Error('Guest registration limit reached');
      if(this.db.prepare('SELECT count(*) AS n FROM players WHERE created_at>?').get(now-86_400_000).n>=100)
        throw new Error('Guest registration limit reached');
      this.reserveMutations(1,now);
      try{this.db.prepare('INSERT INTO players VALUES(?,?,?,?)').run(id,alias,hashToken(token),now);}
      catch(error){if(error.code==='ERR_SQLITE_ERROR'&&String(error).includes('UNIQUE'))throw new Error('Display name unavailable');throw error;}
      return {alias,token};
    });
  }
  owner(token){
    if(typeof token!=='string'||!/^[0-9a-f]{64}$/.test(token))throw new Error('Player not available');
    const row=this.db.prepare('SELECT id FROM players WHERE token_hash=?').get(hashToken(token));
    if(!row)throw new Error('Player not available');
    return row.id;
  }
  aliasFor(token){
    return this.db.prepare('SELECT alias FROM players WHERE id=?').get(this.owner(token)).alias;
  }
  start(token,choice){
    const player=this.owner(token),now=this.clock();
    const selected={mode:choice?.mode,car:choice?.car,weather:choice?.weather,class:'stock'};
    if(!validClass(selected)||Object.keys(choice||{}).some(k=>!['mode','car','weather'].includes(k)))
      throw new Error('Unknown ranked mode');
    return this.atomic(()=>{
      if(this.db.prepare('SELECT count(*) AS n FROM runs WHERE player_id=? AND issued_at>?').get(player,now-86_400_000).n>=8)
        throw new Error('Daily ranked run limit reached');
      if(this.db.prepare('SELECT count(*) AS n FROM runs WHERE issued_at>?').get(now-86_400_000).n>=1_000)
        throw new Error('Ranked registration limit reached');
      if(this.db.prepare("SELECT count(*) AS n FROM runs WHERE player_id=? AND status='open' AND expires_at>?").get(player,now).n>=2)
        throw new Error('Active ranked run limit reached');
      this.reserveMutations(1,now);
      const ticket={id:randomUUID(),rulesVersion:RULES_VERSION,seed:randomBytes(4).readUInt32LE(),...selected,issuedAt:now,expiresAt:now+TWENTY_MINUTES,maxFrames:MAX_RANKED_FRAMES};
      this.db.prepare(`INSERT INTO runs(id,player_id,version,seed,mode,car,weather,category,issued_at,expires_at)
        VALUES(?,?,?,?,?,?,?,?,?,?)`).run(ticket.id,player,ticket.rulesVersion,ticket.seed,ticket.mode,ticket.car,ticket.weather,ticket.class,ticket.issuedAt,ticket.expiresAt);
      return ticket;
    });
  }
  ticket(owner,id){
    if(typeof id!=='string'||!/^[0-9a-f-]{36}$/.test(id))throw fail();
    const t=this.db.prepare(`SELECT id,version AS rulesVersion,seed,mode,car,weather,category AS class,
       issued_at AS issuedAt,expires_at AS expiresAt,status FROM runs WHERE id=? AND player_id=?`).get(id,owner);
    if(!t||t.status!=='open')throw fail();
    return t;
  }
  reserveMutationBudget(amount,now,prefix,dayCap,monthCap){
    for(const [key,limit] of [[prefix+'day:'+UTC(now).slice(0,10),dayCap],[prefix+'month:'+UTC(now).slice(0,7),monthCap]]){
      const used=this.db.prepare('SELECT reserved_frames AS n FROM budgets WHERE period=?').get(key)?.n||0;
      if(used+amount>limit)throw new Error('Ranked verification free-tier budget reached');
      this.db.prepare(`INSERT INTO budgets VALUES(?,?) ON CONFLICT(period)
         DO UPDATE SET reserved_frames=reserved_frames+excluded.reserved_frames`).run(key,amount);
    }
  }
  reserve(frames,now){this.reserveMutationBudget(frames,now,'',this.dailyFrames,this.monthlyFrames);}
  reserveMutations(count,now){this.reserveMutationBudget(count,now,'writes:',this.dailyMutations,this.monthlyMutations);}
  claim(token,id,replay){
    const owner=this.owner(token),now=this.clock();
    // Cheap syntax, credentials, timing before any expensive verifier work.
    const ticket=this.ticket(owner,id);
    const trace=checkRun(ticket,replay,now);
    this.atomic(()=>{
      // A concurrent retry cannot claim an already-running ticket.
      this.ticket(owner,id);
      this.reserve(trace.frames,now);
      this.reserveMutations(2,now); // reserve claim and completion before expensive work
      const claim=this.db.prepare("UPDATE runs SET status='verifying' WHERE id=? AND player_id=? AND status='open'").run(id,owner);
      if(claim.changes!==1)throw fail();
    });
    return {owner,ticket,submittedAt:now,frames:trace.frames};
  }
  finish(claim,result){
    const {owner,ticket}=claim;
    if(!Number.isSafeInteger(result?.score)||result.score<0||result.frames!==claim.frames||
        ['rulesVersion','mode','car','weather','class'].some(k=>result[k]!==ticket[k]))throw new Error('Invalid verified record');
    this.atomic(()=>{
      const update=this.db.prepare("UPDATE runs SET status='complete' WHERE id=? AND player_id=? AND status='verifying'").run(ticket.id,owner);
      if(update.changes!==1)throw fail();
      if(result.score>0)this.db.prepare(`INSERT INTO records VALUES(?,?,?,?,?,?,?,?)
           ON CONFLICT(player_id,version,mode,car,weather,category) DO UPDATE SET
           score=excluded.score,achieved_at=excluded.achieved_at WHERE excluded.score>records.score`)
        .run(owner,result.rulesVersion,result.mode,result.car,result.weather,result.class,result.score,this.clock());
    });
  }
  reject(claim){
    const {owner,ticket}=claim;
    // Reserve survives failure to cap replay workload, even under abuse.
    this.db.prepare("UPDATE runs SET status='rejected' WHERE id=? AND player_id=? AND status='verifying'").run(ticket.id,owner);
  }
  async submit(token,id,replay){
    const claim=this.claim(token,id,replay);
    try{
      const result=await verifyReplay(claim.ticket,replay,{now:claim.submittedAt});
      this.finish(claim,result);
      return result;
    } catch(error) {this.reject(claim);throw error;}
  }
  top(choice,{limit=50}={}){
    const selected={mode:choice?.mode,car:choice?.car,weather:choice?.weather,class:'stock'};
    if(!validClass(selected)||!Number.isInteger(limit)||limit<1||limit>50)
      throw new Error('Unknown leaderboard');
    return this.db.prepare(`SELECT p.alias,r.score,r.achieved_at AS achievedAt
      FROM records r JOIN players p ON r.player_id=p.id
      WHERE r.version=? AND r.mode=? AND r.car=? AND r.weather=? AND r.category=?
      ORDER BY score DESC,achieved_at ASC,p.id ASC LIMIT ?`).all(RULES_VERSION,selected.mode,selected.car,selected.weather,selected.class,limit).map(row=>({...row}));
  }
  close(){this.db.close();}
}
