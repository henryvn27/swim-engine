import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {createServer} from 'vite';
import {RULES_VERSION,verifyReplay} from './replay.mjs';
const server=await createServer({server:{host:'127.0.0.1',port:0}});
let b;
try{
 await server.listen();
 const url='http://127.0.0.1:'+server.httpServer.address().port+'/?inspect=1&seed=43';
 b=await chromium.launch({executablePath:process.env.HIGHWAY_BROWSER,headless:true,args:['--use-angle=metal']});
 for(const [car,weather] of [['porsche','dry'],['tesla','rain']]){
  const p=await b.newPage({viewport:{width:1050,height:690}});
  await p.addInitScript(([selected,weather])=>{if(!localStorage.getItem('swim.profile.v2'))localStorage.setItem('swim.profile.v2',JSON.stringify({version:2,selected,weather}));},[car,weather]);
  await p.goto(url);await p.waitForSelector('body.ready',{timeout:50000});
  await p.evaluate(v=>window.__swimQA.beginRecording(v),RULES_VERSION);
  await p.keyboard.down('w');await p.waitForFunction(()=>window.__swimQA.snapshot().time>6,undefined,{timeout:18000});await p.keyboard.up('w');
  await p.keyboard.down('s');await p.waitForFunction(()=>window.__swimQA.snapshot().time>7.5);await p.keyboard.up('s');
  const log=await p.evaluate(()=>window.__swimQA.finishRecording());
  const now=Date.now(),ticket={...log.settings,class:'stock',rulesVersion:RULES_VERSION,issuedAt:now-30_000,expiresAt:now+30_000};
  const result=await verifyReplay(ticket,log.replay,{now});
  assert(result.frames>400&&result.score>0);
  assert.deepEqual({best:result.score,score:result.currentStreak,impacts:result.impacts,frames:result.frames},log.browser);
  console.log(JSON.stringify({car,weather,...log.browser,segments:log.replay.segments.length}));
  await p.close();
 }
}finally{await b?.close();await server.close()}
