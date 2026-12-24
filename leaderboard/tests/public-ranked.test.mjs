import assert from 'node:assert/strict';
import test from 'node:test';
import { createRankedHandler } from '../api.mjs';
import { BlobBackedLeaderboard, createInitialBlob, PUBLIC_LEDGER_PATH } from '../blob-ledger.mjs';
import { ReplayRecorder } from '../protocol.mjs';

class BlobPreconditionFailedError extends Error {}
const sdk={
  blobs:new Map(),
  BlobPreconditionFailedError,
  async get(path){
    this.reads=(this.reads||0)+1;
    const b=this.blobs.get(path);
    return b&&{statusCode:200,blob:{etag:String(b.version),size:b.bytes.length},stream:new Response(b.bytes).body};
  },
  async put(path,buffer,{allowOverwrite,ifMatch}){
    const b=this.blobs.get(path);
    if((!allowOverwrite&&b)||(allowOverwrite&&String(b?.version)!==ifMatch))throw new BlobPreconditionFailedError();
    this.blobs.set(path,{bytes:Buffer.from(buffer),version:(b?.version||0)+1});
  }
};

const origin='https://henryvanness.com';
const preset={mode:'endless',car:'porsche',weather:'dry'};
const prefix='/api/swim-ranked-public';
function req(route,body,headers={}){
 return new Request(origin+route,body?{method:'POST',headers:{origin,'content-type':'application/json',...headers},body:JSON.stringify(body)}:{headers});
}
test('public opt-in writes and reads only its own ledger; existing private sessions and names are unchanged',async()=>{
 let now=1_800_000_000_000;
 const clock=()=>now;
 await createInitialBlob(sdk);
 const privateService=new BlobBackedLeaderboard({sdk,clock});
 await privateService.createPlayer('Private Name');
 await createInitialBlob(sdk,{ledgerPath:PUBLIC_LEDGER_PATH});
 await assert.rejects(()=>createInitialBlob(sdk,{ledgerPath:PUBLIC_LEDGER_PATH}),BlobPreconditionFailedError);
 const service=new BlobBackedLeaderboard({sdk,clock,ledgerPath:PUBLIC_LEDGER_PATH,maxPlayers:1});
 const publicConfig={service,origin,allowWrites:true,publicEnrollment:true,cookieSessions:true,preset};
 assert.throws(()=>createRankedHandler(publicConfig),/isolated enrollment/);
 const api=createRankedHandler({...publicConfig,prefix,cookieName:'__Secure-swim-ranked-public'});
 const privateApi=createRankedHandler({service:privateService,origin,allowWrites:true,registrationCode:'fixture-invite',cookieSessions:true,privateBoard:true,preset,statusProbe:false});
 assert.equal((await privateApi(req('/api/swim-ranked/board'))).status,401);
 const before=sdk.reads;
 const extra=await api(req(prefix+'/board?mode=endless&x=one'));
 assert.equal(extra.status,400);
 assert.equal((await api(req(prefix+'/board?x=two'))).status,400);
 assert.equal(sdk.reads,before);
 assert.match(extra.headers.get('cache-control'),/private, no-store/);
 assert.deepEqual((await (await api(req(prefix+'/board'))).json()).records,[]);
 assert.equal((await api(req(prefix+'/players',{alias:'Public Racer',publish:false}))).status,400);
 const join=await api(req(prefix+'/players',{alias:'Public Racer',publish:true}));
 assert.equal(join.status,201);
 assert.match(join.headers.get('set-cookie'),/^__Secure-swim-ranked-public=.*; Path=\/api\/swim-ranked-public;.+HttpOnly; Secure; SameSite=Strict$/);
 const cookie=join.headers.get('set-cookie').split(';')[0];
 assert.equal((await privateApi(req('/api/swim-ranked/session',null,{cookie}))).status,401);
 assert.equal((await api(req(prefix+'/players',{alias:'Second Public',publish:true}))).status,429);
 const start=await api(req(prefix+'/start',preset,{cookie}));
 assert.equal(start.status,201);
 const ticket=await start.json(), recorder=new ReplayRecorder(ticket.rulesVersion);
 for(let i=0;i<360;i++)recorder.add({throttle:1});
 now+=6500;
 const submitted=await api(req(prefix+'/submit',{runId:ticket.id,replay:recorder.export()},{cookie}));
 assert.equal(submitted.status,200);
 const {score}=await submitted.json();
 assert(score>0);
 const board=await api(req(prefix+'/board'));
 assert.match(board.headers.get('cache-control'),/s-maxage=60/);
 assert.match(board.headers.get('vercel-cdn-cache-control'),/s-maxage=60/);
 assert.equal(board.headers.get('set-cookie'),null);
 assert.equal(board.headers.get('vary'),null);
 const publicRecords=(await board.json()).records;
 assert.deepEqual(publicRecords,[{alias:'Public Racer',score,achievedAt:now}]);
 assert.deepEqual(await privateService.top(preset),[]);
 const personal=await api(req(prefix+'/session',null,{cookie}));
 assert.equal(personal.status,200);
 assert.match(personal.headers.get('cache-control'),/private, no-store/);
 assert.equal(personal.headers.get('vercel-cdn-cache-control'),null);
 assert.equal((await api(req(prefix+'/session'))).status,401);
});
