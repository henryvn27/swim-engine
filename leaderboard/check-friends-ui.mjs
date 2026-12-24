// Disposable HTTPS loopback. Secure cookies are tested, never disabled.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'vite';
import {chromium,webkit} from 'playwright-core';
import {LeaderboardService} from './service.mjs';
import {createRankedHandler} from './api.mjs';
const kind=process.argv[2],prefix='/api/swim-ranked/';
const type={chromium,webkit}[kind];
assert(type&&process.env.SWIM_BROWSER&&process.env.SWIM_TEST_KEY&&process.env.SWIM_TEST_CERT);
process.env.VITE_SWIM_RANKED='true';
process.env.VITE_SWIM_FRIENDS_BETA='true';
const code='loopback-only-sample-invite';
const preset={mode:'endless',car:'porsche',weather:'dry'};
const ledger=new LeaderboardService({maxPlayers:12});
const server=await createServer({server:{host:'127.0.0.1',port:0,https:{
 key:readFileSync(process.env.SWIM_TEST_KEY),cert:readFileSync(process.env.SWIM_TEST_CERT),
}},plugins:[{name:'friends-beta-qa',configureServer(vite){
  vite.middlewares.use(async(req,res,next)=>{
   if(!req.url.startsWith(prefix))return next();
   try {
    const origin='https://127.0.0.1:'+vite.httpServer.address().port;
    const headers=new Headers(Object.entries(req.headers).filter(([key])=>!key.startsWith(':')));
    const chunks=[];for await(const chunk of req)chunks.push(chunk);
    const result=await createRankedHandler({service:ledger,origin,allowWrites:true,registrationCode:code,cookieSessions:true,privateBoard:true,preset,statusProbe:false})(
      new Request(origin+req.url,{method:req.method,headers,...(chunks.length?{body:Buffer.concat(chunks)}:{})})
    );
    res.statusCode=result.status;for(const [key,value] of result.headers)res.setHeader(key,value);res.end(await result.text());
   }catch (e) {console.error(String(e));res.statusCode=500;res.end('Local verification failed');}
  });
}}]});
let browser;
try {
 await server.listen();const url='https://127.0.0.1:'+server.httpServer.address().port;
 browser=await type.launch({headless:true,executablePath:process.env.SWIM_BROWSER,...kind==='chromium'?{args:['--use-angle=metal']}:{ }});
 const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:kind==='webkit'?820:1180,height:kind==='webkit'?1180:750},hasTouch:kind==='webkit'});
 const p=await context.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(String(e)));
 const get=async pathname=>(await context.request.get(url+prefix+pathname)).status();
 assert.equal(await get('board?mode=endless&car=porsche&weather=dry'),401);
 await p.goto(url+'/?seed=43');await p.waitForSelector('body.ready',{timeout:48000});
 const board=p.getByRole('button',{name:'Leaderboard',exact:true});
 await board.click();await p.waitForFunction(()=>document.querySelector('#ranked-status').textContent!=='Checking access…');
 assert.equal(await p.locator('#ranked-status').textContent(),'');
 await p.getByLabel('Invite code').waitFor();
 assert.equal(await get('session'),401);
 await p.getByLabel('Display name').fill('Loopback Racer');
 await p.getByLabel('Invite code').fill('wrong-test-code');
 await p.getByRole('button',{name:'Join ranked'}).click();
 await p.getByText(/Check the invite code/).waitFor();
 assert.equal(await get('session'),401);
 await p.getByLabel('Invite code').fill(code);await p.getByRole('button',{name:'Join ranked'}).click();
 const start=p.getByRole('button',{name:'Start ranked drive'});await start.waitFor();
 assert.equal(await get('session'),200);
 const cookies=await context.cookies();
 const c=cookies.find(x=>x.name==='__Secure-swim-ranked');
 assert.equal(c?.secure,true);assert.equal(c?.httpOnly,true);assert.equal(c?.path,prefix.slice(0,-1));
 await p.reload();await p.waitForSelector('body.ready',{timeout:48000});await board.click();await start.waitFor();
 await p.getByText('Playing as Loopback Racer').waitFor();
 await start.click();
 const submit=p.getByRole('button',{name:'Submit ranked run'});await submit.waitFor();
 await p.keyboard.down('w');await p.waitForFunction(()=>+document.querySelector('#speed').textContent>32,undefined,{timeout:22000});await p.keyboard.up('w');
 await submit.click();await p.getByText(/Verified streak: [1-9]/).waitFor({timeout:26000});
 await p.getByRole('list',{name:'Verified best streaks'}).getByText('Loopback Racer').waitFor();
 const result=ledger.top(preset);assert.equal(result.length,1);assert(result[0].score>0);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({engine:kind,score:result[0].score,secureCookie:true,wrongInviteRejected:true,boardGated:true,sessionSurvivedReload:true}));
}finally{await browser?.close();await server.close();ledger.close();}
