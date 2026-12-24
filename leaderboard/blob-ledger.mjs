// Serverless storage adapter: a small *dedicated private* SQLite snapshot in
// Vercel Blob. Every mutation uses a freshest read and ETag CAS. No tokens or
// private-store URL are serialized to players. Provision explicitly before use.
import { mkdtempSync,writeFileSync,readFileSync,rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { LeaderboardService } from './service.mjs';
import { verifyReplay } from './replay.mjs';
import { verifyDailyReplay } from './daily-replay.mjs';
import { startDaily,claimDaily,claimOfflineDaily,dailyAllowance,dailyStatus,finishDaily,rejectDaily,topDaily } from './daily-ledger.mjs';

const PATH='swim-ranked-v1/ledger.sqlite';
export const PUBLIC_LEDGER_PATH='swim-ranked-public-v1/ledger.sqlite';
const MAX_LEDGER_BYTES=512*1024;
const RETRIES=3;

async function withTmp(snapshot,options,operation,writes=false){
  const directory=mkdtempSync(join(tmpdir(),'swim-ranked-'));
  const path=join(directory,'ledger.sqlite');
  let service;
  try{
    if(snapshot)writeFileSync(path,snapshot,{mode:0o600});
    service=new LeaderboardService({...options,path});
    const value=await operation(service);
    service.close();service=null;
    return {value,...writes?{bytes:readFileSync(path)}:{}};
  } finally {
    if(service)service.close();
    rmSync(directory,{recursive:true,force:true});
  }
}

export async function createInitialBlob(sdk,{ledgerPath=PATH}={}){
  validatePath(ledgerPath);
  const {bytes}=await withTmp(null,{},()=>null,true);
  // Explicit bootstrap only. Never overwrite an existing ledger, and never
  // perform this operation automatically on GET or a public POST.
  return sdk.put(ledgerPath,bytes,{access:'private',allowOverwrite:false,addRandomSuffix:false,contentType:'application/x-sqlite3'});
}

function validatePath(value){
  if(value!==PATH&&value!==PUBLIC_LEDGER_PATH)throw new Error('Invalid ranked ledger path');
}

export class BlobBackedLeaderboard{
  constructor({sdk,clock=Date.now,ledgerPath=PATH,...options}){
    if(!sdk?.get||!sdk?.put||!sdk?.BlobPreconditionFailedError)throw new Error('Ranked storage adapter not configured');
    validatePath(ledgerPath);this.ledgerPath=ledgerPath;this.sdk=sdk;this.options={...options,clock};this.clock=clock;
  }
  async readSnapshot(){
    const result=await this.sdk.get(this.ledgerPath,{access:'private',useCache:false});
    if(!result||result.statusCode!==200||!result.stream||!result.blob?.etag)throw new Error('Ranked ledger missing or unavailable');
    if(result.blob.size>MAX_LEDGER_BYTES)throw new Error('Ranked storage budget reached');
    const bytes=Buffer.from(await new Response(result.stream).arrayBuffer());
    if(bytes.length<100||bytes.length>MAX_LEDGER_BYTES)throw new Error('Invalid or oversized ranked ledger');
    // Verify SQLite signature; never treat arbitrary/unavailable blob as fresh.
    if(bytes.subarray(0,16).toString()!=='SQLite format 3\0')throw new Error('Invalid ranked ledger');
    return {etag:result.blob.etag,bytes};
  }
  async read(operation){
    const {bytes}=await this.readSnapshot();
    return (await withTmp(bytes,this.options,operation)).value;
  }
  async mutate(operation){
    for(let attempt=0;attempt<RETRIES;attempt++){
      const {etag,bytes}=await this.readSnapshot();
      const next=await withTmp(bytes,this.options,operation,true);
      if(next.bytes.length>MAX_LEDGER_BYTES)throw new Error('Ranked storage budget reached');
      try{
        await this.sdk.put(this.ledgerPath,next.bytes,{
          access:'private',addRandomSuffix:false,allowOverwrite:true,ifMatch:etag,contentType:'application/x-sqlite3',cacheControlMaxAge:60
        });
        return next.value;
      }catch(e){
        if(!(e instanceof this.sdk.BlobPreconditionFailedError)||attempt===RETRIES-1)throw e;
      }
    }
  }
  createPlayer(alias){return this.mutate(s=>s.createPlayer(alias));}
  start(token,choice){return this.mutate(s=>s.start(token,choice));}
  aliasFor(token){return this.read(s=>s.aliasFor(token));}
  top(choice,opts){return this.read(s=>s.top(choice,opts));}
  topFor(token,choice,opts){return this.read(s=>{s.aliasFor(token);return s.top(choice,opts);});}
  startDaily(token,key){this.assertPublicDaily();return this.mutate(s=>startDaily(s,token,key));}
  topDaily(round){this.assertPublicDaily();return this.read(s=>topDaily(s,round));}
  dailyAllowance(token){this.assertPublicDaily();return this.read(s=>dailyAllowance(s,token));}
  dailyStatus(token){this.assertPublicDaily();return this.read(s=>dailyStatus(s,token));}
  submitOfflineDaily(token,key,replay,expectedScore){
    this.assertPublicDaily();
    return this.verifyClaim(this.mutate(s=>claimOfflineDaily(s,token,key,replay,expectedScore)),replay,expectedScore);
  }
  submitDaily(token,id,replay){
    this.assertPublicDaily();
    return this.verifyClaim(this.mutate(s=>claimDaily(s,token,id,replay)),replay);
  }
  async verifyClaim(pending,replay,expectedScore){
    const claim=await pending;
    let result;
    try{
      result=await verifyDailyReplay(claim.ticket,replay,{now:claim.submittedAt});
      if(expectedScore!==undefined&&result.score!==expectedScore)throw new Error('Invalid replay: local and verified scores differ');
    }
    catch(error){await this.mutate(s=>rejectDaily(s,claim));throw error;}
    const improved=await this.mutate(s=>finishDaily(s,claim,result));
    if(expectedScore!==undefined&&!improved)throw new Error('Daily score did not improve');
    return result;
  }
  assertPublicDaily(){if(this.ledgerPath!==PUBLIC_LEDGER_PATH)throw new Error('Daily round unavailable');}
  async submit(token,id,replay){
    // CAS persists one-use claim and reserves the full budget FIRST. Physics
    // never happens inside CAS retries; a concurrent caller cannot run it twice.
    const claim=await this.mutate(s=>s.claim(token,id,replay));
    let result;
    try{result=await verifyReplay(claim.ticket,replay,{now:claim.submittedAt});}
    catch(error){await this.mutate(s=>s.reject(claim));throw error;}
    // If storage fails after verification, remain fail-closed. A previously
    // claimed record must never re-enter verification on a retry.
    await this.mutate(s=>s.finish(claim,result));
    return result;
  }
}
