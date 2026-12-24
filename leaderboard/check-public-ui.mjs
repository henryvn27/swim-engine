// Disposable HTTPS loopback. Secure cookies are tested, never disabled.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'vite';
import {chromium,webkit} from 'playwright-core';
import {LeaderboardService} from './service.mjs';
import {createRankedHandler} from './api.mjs';
const kind=process.argv[2],prefix='/api/swim-ranked-public/';
const type={chromium,webkit}[kind];
assert(type&&process.env.SWIM_TEST_KEY&&process.env.SWIM_TEST_CERT);
process.env.VITE_SWIM_RANKED='true';
process.env.VITE_SWIM_PUBLIC_RANKED='true';
const preset={mode:'endless',car:'porsche',weather:'dry'};
const ledger=new LeaderboardService({maxPlayers:12}),starts=[],submissions=[];
const server=await createServer({server:{host:'127.0.0.1',port:0,https:{
 key:readFileSync(process.env.SWIM_TEST_KEY),cert:readFileSync(process.env.SWIM_TEST_CERT),
}},plugins:[{name:'public-ranked-qa',configureServer(vite){
  vite.middlewares.use(async(req,res,next)=>{
   if(!req.url.startsWith(prefix))return next();
   try {
    const origin='https://127.0.0.1:'+vite.httpServer.address().port;
    const headers=new Headers(Object.entries(req.headers).filter(([key])=>!key.startsWith(':')));
    const chunks=[];for await(const chunk of req)chunks.push(chunk);
    const result=await createRankedHandler({service:ledger,origin,allowWrites:true,publicEnrollment:true,cookieSessions:true,cookieName:'__Secure-swim-ranked-public',prefix:prefix.slice(0,-1),preset,statusProbe:false})(
      new Request(origin+req.url,{method:req.method,headers,...(chunks.length?{body:Buffer.concat(chunks)}:{})})
    );
    const response=await result.text();
    if(req.url===prefix+'start')starts.push({status:result.status,request:JSON.parse(Buffer.concat(chunks)),response:JSON.parse(response)});
    if(req.url===prefix+'submit')submissions.push({status:result.status,request:JSON.parse(Buffer.concat(chunks)),response:JSON.parse(response)});
    res.statusCode=result.status;for(const [key,value] of result.headers)res.setHeader(key,value);res.end(response);
   }catch (e) {console.error(String(e));res.statusCode=500;res.end('Local verification failed');}
  });
}}]});
let browser;
try {
 await server.listen();const url='https://127.0.0.1:'+server.httpServer.address().port;
 browser=await type.launch({headless:true,executablePath:process.env.SWIM_BROWSER,...kind==='chromium'?{args:['--use-angle=metal']}:{ }});
 const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:kind==='webkit'?820:1180,height:kind==='webkit'?1180:750},hasTouch:kind==='webkit'});
 await context.addInitScript(()=>{
   if(sessionStorage.getItem('ranked-test-seeded'))return;
   sessionStorage.setItem('ranked-test-seeded','yes');
   localStorage.setItem('swim.profile.v2',JSON.stringify({version:3,selected:'tesla',weather:'rain',timeOfDay:'sunset',owned:['porsche','tesla','crv'],upgrades:{tesla:{power:2,brakes:1,tires:1},porsche:{power:2}},equipped:{tesla:true,porsche:true}}));
   localStorage.setItem('swim-route-v1','rural');
   localStorage.setItem('swim.last-drive-mode.v1','group');
 });
 const p=await context.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(String(e)));
 const get=async pathname=>(await context.request.get(url+prefix+pathname)).status();
 assert.equal(await get('board'),200);
 await p.goto(url+'/?seed=43');await p.waitForSelector('body.ready',{timeout:48000});
 const board=p.getByRole('button',{name:'Leaderboard',exact:true});
 await board.click();await p.waitForFunction(()=>document.querySelector('#ranked-status').textContent!=='Checking access…');
 assert.equal(await p.locator('#ranked-status').textContent(),'');
 assert.equal(await p.getByLabel('Invite code').count(),0);
 assert.equal(await get('session'),401);
 await p.getByLabel('Public nickname').fill('Loopback Racer');
 await p.getByRole('button',{name:'Join ranked'}).click();
 assert.equal(await get('session'),401);
 await p.getByRole('checkbox').check();await p.getByRole('button',{name:'Join ranked'}).click();
 const start=p.getByRole('button',{name:'Start ranked',exact:true});await start.waitFor();
 assert.equal(await get('session'),200);
 const cookies=await context.cookies();
 const c=cookies.find(x=>x.name==='__Secure-swim-ranked-public');
 assert.equal(c?.secure,true);assert.equal(c?.httpOnly,true);assert.equal(c?.path,prefix.slice(0,-1));
 await p.reload();await p.waitForSelector('body.ready',{timeout:48000});await board.click();await start.waitFor();
 await p.getByText('Playing as Loopback Racer').waitFor();
 async function casual(){
   await p.waitForSelector('body.ready:not([data-ranked-drive])',{timeout:48000});
   await p.waitForFunction(()=>{const canvas=document.querySelector('#world'),field=id=>document.querySelector('#home-'+id).dataset.selected;return canvas.dataset.playerModel==='tesla'&&canvas.dataset.weather==='rain'&&field('world')==='rural'&&field('weather')==='rain'&&field('time')==='sunset'&&field('mode')==='group';},undefined,{timeout:20000});
   return p.evaluate(()=>['swim.profile.v2','swim-route-v1','swim.last-drive-mode.v1','nightline-best'].map(key=>localStorage.getItem(key)));
 }
 const before=await casual(),submit=p.locator('.swim-rank-finish');
 const restored=JSON.parse(before[0]);
 assert.equal(restored.selected,'tesla');assert.equal(restored.upgrades.tesla.power,2);assert.equal(restored.equipped.tesla,true);
 assert.equal(restored.upgrades.porsche.power,2);assert.equal(restored.equipped.porsche,true);
 async function begin(){
   await start.click();
   await submit.waitFor({timeout:48000});
   await p.waitForFunction(()=>{const canvas=document.querySelector('#world');return document.body.dataset.route==='connector'&&document.body.dataset.driveMode==='endless'&&canvas.dataset.playerModel==='porsche'&&canvas.dataset.weather==='dry';});
   assert.deepEqual(starts.at(-1).request,preset);
   assert.equal(starts.at(-1).response.class,'stock');
   assert.equal(starts.at(-1).status,201);
   assert.match(await p.locator('#alltime-best').getAttribute('title'),/911.*Stock/);
 }
 async function accelerate(){
   await p.keyboard.down('w');await p.waitForFunction(()=>+document.querySelector('#speed').textContent>32,undefined,{timeout:22000});await p.keyboard.up('w');
 }
 async function goBack(){
   await p.getByRole('button',{name:'Back to game'}).click();
   assert.deepEqual(await casual(),before);
 }
 async function reopen(){
   await board.click();await start.waitFor();
 }
 await begin();
 await accelerate();
 await submit.click();
 await p.getByText(/Score saved: [1-9]/).waitFor({timeout:26000});
 await p.getByRole('list',{name:'Verified best streaks'}).getByText('Loopback Racer').waitFor();
 assert.equal(submissions.length,1);
 assert.equal(submissions[0].status,200);
 await goBack();
 await reopen();
 await begin();
 await accelerate();
 // A real steer into traffic or the barrier ends the ranked attempt and saves without clicking Submit.
 await p.keyboard.down('w');await p.keyboard.down('d');
 await p.getByText(/Score saved: [1-9]/).waitFor({timeout:26000});
 await p.keyboard.up('d');await p.keyboard.up('w');
 assert.equal(submissions.length,2);
 assert.equal(submissions[1].status,200);
 assert(submissions[1].response.impacts>0);
 assert.equal(submissions[1].response.frames,submissions[1].request.replay.segments.reduce((n,s)=>n+s[0],0));
 await goBack();
 await reopen();
 await begin();
 await p.keyboard.press('Escape');
 await p.getByRole('button',{name:'Discard run'}).click();
 assert.deepEqual(await casual(),before);
 assert.equal(submissions.length,2);
 const result=ledger.top(preset);assert.equal(result.length,1);assert(result[0].score>0);
 const anonymous=await browser.newContext({ignoreHTTPSErrors:true});
 const anon=await anonymous.request.get(url+prefix+'board');
 assert.deepEqual((await anon.json()).records,result);
 await anonymous.close();
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({engine:kind,score:result[0].score,secureCookie:true,requiresConsent:true,anonymousScoreRead:true,sessionSurvivedReload:true,autoSavedOnImpact:true,discardDidNotSubmit:true,casualSettingsRestored:true}));
}finally{await browser?.close();await server.close();ledger.close();}
