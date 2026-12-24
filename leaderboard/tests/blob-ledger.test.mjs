import assert from 'node:assert/strict';
import test from 'node:test';
import { BlobBackedLeaderboard, createInitialBlob } from '../blob-ledger.mjs';
import { ReplayRecorder } from '../protocol.mjs';

class BlobPreconditionFailedError extends Error {}
// Adapter double models the provider's documented consistent read & CAS only;
// no actual cloud store is created or touched by these tests.
class MemoryBlob {
  constructor(){this.data=null;this.etag=0;this.BlobPreconditionFailedError=BlobPreconditionFailedError;}
  async get(path,opts) {
    assert.equal(opts.access,'private');assert.equal(opts.useCache,false);
    return this.data&&{ statusCode:200, blob:{size:this.data.length,etag:String(this.etag)},stream:new Response(this.data).body };
  }
  async put(path,body,opts) {
    assert.equal(opts.access,'private');assert.equal(opts.addRandomSuffix,false);
    if((opts.allowOverwrite===false&&this.data)||(opts.allowOverwrite&&opts.ifMatch!==String(this.etag)))
      throw new BlobPreconditionFailedError();
    this.etag++; this.data=Buffer.from(body);
    return {etag:String(this.etag)};
  }
}
test('an absent cloud ledger fails closed instead of silently starting a new board',async()=>{
  const sdk=new MemoryBlob(),s=new BlobBackedLeaderboard({sdk});
  await assert.rejects(()=>s.top({mode:'endless',car:'porsche',weather:'dry'}),/missing/i);
  assert.equal(sdk.data,null);
});
test('atomic cloud ledger survives separate instances and prevents concurrent double validation',async()=>{
  let time=1_800_000_000_000;
  const sdk=new MemoryBlob();
  await createInitialBlob(sdk);
  await assert.rejects(()=>createInitialBlob(sdk));
  const a=new BlobBackedLeaderboard({sdk,clock:()=>time}),b=new BlobBackedLeaderboard({sdk,clock:()=>time});
  const guest=await a.createPlayer('TestGuest');
  const ticket=await b.start(guest.token,{mode:'endless',car:'porsche',weather:'dry'});
  const recorder=new ReplayRecorder(ticket.rulesVersion);
  for(let i=0;i<240;i++)recorder.add({throttle:1});
  time+=5000;
  const concurrent=await Promise.allSettled([a.submit(guest.token,ticket.id,recorder.export()),b.submit(guest.token,ticket.id,recorder.export())]);
  assert.equal(concurrent.filter(p=>p.status==='fulfilled').length,1);
  assert.equal(concurrent.filter(p=>p.status==='rejected').length,1);
  const score=concurrent.find(p=>p.status==='fulfilled').value.score;
  const board=await new BlobBackedLeaderboard({sdk,clock:()=>time}).top({mode:'endless',car:'porsche',weather:'dry'});
  if(score>0)assert.deepEqual(board,[{alias:'TestGuest',score,achievedAt:time}]);
  await assert.rejects(()=>b.submit(guest.token,ticket.id,recorder.export()),/Run not available/);
});
