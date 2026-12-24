import test from 'node:test';
import assert from 'node:assert/strict';
import {RankedClient} from '../client.mjs';
import {MAX_RANKED_FRAMES} from '../protocol.mjs';
const rulesVersion='f'.repeat(64),token='a'.repeat(64),id='d8400110-f24a-4411-8425-942c9a7c5115';
const choice={mode:'endless',car:'porsche',weather:'dry'};
test('ranked client uses one trusted fresh ticket and sends only actual inputs, no client score',async()=>{
 const writes=[];
 const client=new RankedClient({clock:()=>2000,fetcher:async(path,init)=>{
  const body=init.body&&JSON.parse(init.body);writes.push({path,...init,body});
  const value=path.endsWith('/status')?{available:true,writesEnabled:true,tickHz:60,rulesVersion,maxFrames:MAX_RANKED_FRAMES}
   :path.endsWith('/players')?{alias:'Test driver',token}
   :path.endsWith('/start')?{id,seed:43,...choice,rulesVersion,class:'stock',issuedAt:2000,expiresAt:30_000,maxFrames:MAX_RANKED_FRAMES}
   :{score:19,class:'stock',rulesVersion,frames:2};
  return Response.json(value);
 }});
 await client.info();await client.join('Test driver','one test invite');const ticket=await client.start(choice);
 assert.equal(ticket.seed,43);assert(client.step({throttle:.3}));assert(client.step({throttle:.3}));
 assert.equal((await client.finish()).score,19);await assert.rejects(()=>client.finish());assert(!client.step({}));
 const req=writes[3];assert.equal(req.headers.Authorization,'Bearer '+token);assert.match(req.path,/^\/api\/swim-ranked\/submit$/);
 assert.deepEqual(req.body,{runId:id,replay:{rulesVersion,segments:[[2,.3,0,0,0]]}});assert(!writes[0].headers.Authorization);assert(!writes[1].headers.Authorization);
});
