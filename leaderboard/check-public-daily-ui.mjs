// Real game + HTTPS public endpoints, disposable Blob/CAS fixture. Never production.
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync} from 'node:fs';
import {createServer} from 'vite';
import {chromium,webkit} from 'playwright-core';
import {BlobBackedLeaderboard,createInitialBlob,PUBLIC_LEDGER_PATH} from './blob-ledger.mjs';
import {createRankedHandler} from './api.mjs';
import {currentDailyRound} from './daily-replay.mjs';

const kind=process.argv[2]||'chromium',type={chromium,webkit}[kind],prefix='/api/swim-ranked-public';
assert(type&&process.env.SWIM_TEST_KEY&&process.env.SWIM_TEST_CERT);
process.env.VITE_SWIM_RANKED='true';process.env.VITE_SWIM_PUBLIC_RANKED='true';
class BlobPreconditionFailedError extends Error {}
const files=new Map(),sdk={BlobPreconditionFailedError,
 async get(path){const f=files.get(path);return f&&{statusCode:200,blob:{size:f.bytes.length,etag:String(f.etag)},stream:new Response(f.bytes).body};},
 async put(path,bytes,{allowOverwrite,ifMatch}){const f=files.get(path);if(f&&(!allowOverwrite||String(f.etag)!==ifMatch))throw new BlobPreconditionFailedError();files.set(path,{bytes:Buffer.from(bytes),etag:(f?.etag||0)+1});}
};
await createInitialBlob(sdk,{ledgerPath:PUBLIC_LEDGER_PATH});
const initial=Date.now(),clock=()=>Date.parse('2026-12-24T11:00:00Z')+Date.now()-initial;
const ledger=new BlobBackedLeaderboard({sdk,clock,ledgerPath:PUBLIC_LEDGER_PATH}),sent=[],starts=[],joins=[];
const server=await createServer({server:{host:'127.0.0.1',port:0,...(process.env.SWIM_QA_ASSETS?{fs:{allow:[process.cwd(),process.env.SWIM_QA_ASSETS]}}:{}),https:{
 key:readFileSync(process.env.SWIM_TEST_KEY),cert:readFileSync(process.env.SWIM_TEST_CERT),
}},plugins:[{name:'public-daily-qa',configureServer(vite){
 vite.middlewares.use(async(req,res,next)=>{
  if(!req.url.startsWith(prefix+'/'))return next();
  try{
   const origin='https://127.0.0.1:'+vite.httpServer.address().port,headers=new Headers(Object.entries(req.headers).filter(([k])=>!k.startsWith(':')));
   const chunks=[];for await(const chunk of req)chunks.push(chunk);
   const api=createRankedHandler({service:ledger,origin,prefix,cookieName:'__Secure-swim-ranked-public',allowWrites:true,publicEnrollment:true,cookieSessions:true,dailyRanked:true,clock,statusProbe:false});
   const result=await api(new Request(origin+req.url,{method:req.method,headers,...(chunks.length?{body:Buffer.concat(chunks)}:{})}));
   const body=await result.text();
   if(req.url===prefix+'/players')joins.push({status:result.status,body:JSON.parse(body)});
   if(req.url===prefix+'/daily-start')starts.push({status:result.status,body:JSON.parse(body)});
   if(req.url===prefix+'/daily-save')sent.push({status:result.status,body:JSON.parse(body)});
   res.statusCode=result.status;for(const [k,v] of result.headers)res.setHeader(k,v);res.end(body);
  }catch(error){console.error(error);res.statusCode=500;res.end('Test service failed');}
 });
}}]});
let browser;
try{
 await server.listen();const url='https://127.0.0.1:'+server.httpServer.address().port;
 browser=await type.launch({headless:true,executablePath:process.env.SWIM_BROWSER,...kind==='chromium'?{args:['--use-angle=metal']}:{ }});
 const options={ignoreHTTPSErrors:true,viewport:{width:kind==='webkit'?820:1200,height:kind==='webkit'?1180:800},hasTouch:kind==='webkit'};
 const context=await browser.newContext(options),p=await context.newPage(),errors=[];
 p.on('pageerror',error=>errors.push(String(error)));
 const proof=process.env.SWIM_DAILY_PROOF;
 if(proof)mkdirSync(proof,{recursive:true});
 const shot=(page,name)=>proof?page.screenshot({path:proof+'/'+kind+'-'+name+'.png'}):null;
 async function compact(page){
  const view=page.viewportSize();
  for(const id of ['#home-play','#daily-play-private','#daily-publish-note','#daily-inline-board']){
   const bounds=await page.locator(id).boundingBox();
   assert(bounds&&bounds.y>=0&&bounds.y+bounds.height<=view.height,id+' remains visible in compact viewport');
   assert(bounds.x>=0&&bounds.x+bounds.width<=view.width,id+' has no horizontal clipping');
  }
  assert.equal(await page.locator('#daily-title').textContent(),'Daily Swim');
  assert.equal(await page.locator('#daily-brief').evaluate(e=>e.scrollWidth>e.clientWidth+1),false,'No horizontal overflow');
  assert.equal(await page.locator('#daily-local-status').getAttribute('role'),'status');
  assert.equal(await page.locator('#drive-home').getByRole('heading').count(),2);
  assert(!await page.locator('#daily-history').getAttribute('open'));
 }
 const round=currentDailyRound(clock());
 await p.clock.setFixedTime(new Date(clock()));
 await p.addInitScript(()=>{
  Object.defineProperty(navigator,'share',{configurable:true,value:async input=>{window.lastShared=input.url;}});
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.lastCopied=text;}}});
 });
 let offline=false;
 await p.route('**'+prefix+'/**',route=>offline?route.abort():route.continue());
 await p.goto(url+'/?challenge=daily');await p.waitForSelector('body.ready',{timeout:48000});
 await p.getByRole('heading',{name:'Daily Swim',exact:true}).waitFor();
 assert(!await p.locator('#home-links').isVisible());
 assert.equal(await p.locator('#drive-home').getByRole('dialog').count(),0);
 assert.match(await p.locator('#daily-publish-note').textContent(),/public leaderboard/);
 await compact(p);await shot(p,'briefing');
 await p.setViewportSize({width:390,height:844});await compact(p);await shot(p,'phone-briefing');
 await p.setViewportSize({width:320,height:568});await compact(p);await shot(p,'small-phone-briefing');
 await p.setViewportSize({width:844,height:390});await compact(p);await shot(p,'landscape-briefing');
 await p.setViewportSize({width:390,height:844});
 const largeText=await p.addStyleTag({content:'html{font-size:24px}'});
 assert.equal(await p.locator('#daily-brief').evaluate(e=>e.scrollWidth>e.clientWidth+1),false,'Enlarged text reflows instead of horizontally clipping');
 await p.locator('#daily-play-private').scrollIntoViewIfNeeded();
 assert(await p.locator('#daily-play-private').isVisible());
 await shot(p,'large-text-briefing');await largeText.evaluate(e=>e.remove());
 await p.setViewportSize(options.viewport);
 await p.locator('#home-play').focus();await p.keyboard.press('Tab');
 assert.equal(await p.evaluate(()=>document.activeElement.id),'daily-play-private','Public and private actions share natural keyboard order');
 const driveAndCrash=async(page=p)=>{
  const p=page;
  await p.keyboard.down('w');await p.waitForFunction(()=>+document.querySelector('#speed').textContent>36,undefined,{timeout:22000});
  await p.keyboard.down('d');await p.getByRole('heading',{name:/^[1-9][\d,]* points$/}).waitFor({timeout:30000});
  await p.keyboard.up('d');await p.keyboard.up('w');
  return Number((await p.locator('#title').textContent()).replace(/[^0-9]/g,''));
 };
 await p.getByRole('button',{name:'Play privately'}).click();
 const privateScore=await driveAndCrash();
 await p.locator('#daily-copy').click();
 const privateCopy=await p.evaluate(()=>window.lastCopied);
 assert.match(privateCopy,/Local result · not verified on the leaderboard/);
 assert(privateCopy.endsWith(url+'/games/swim/daily'),'Private result uses the generic route only');
 assert.equal(joins.length,0);assert.equal(sent.length,0,'Private copying never submits');
 await p.locator('#daily-back').click();
 await p.getByRole('button',{name:'Start Daily Swim'}).waitFor();
 assert(privateScore>0);assert.equal(joins.length,0);assert.equal(sent.length,0);
 await p.getByRole('button',{name:'Start Daily Swim'}).click();
 assert.equal(await p.locator('body').getAttribute('data-seed'),String(round.seed));
 const publicScore=await driveAndCrash();
 await p.locator('#daily-copy').click();
 const pendingCopy=await p.evaluate(()=>window.lastCopied);
 assert.match(pendingCopy,/Public result pending verification/);
 assert(pendingCopy.endsWith(url+'/games/swim/daily'),'Unverified result uses the generic route only');
 assert.equal(sent.length,0,'Copying a pending result never submits');
 await p.getByRole('button',{name:'Try again'}).click();
 await p.locator('#pause').click();await p.locator('#pause-restart').click();
 assert.equal(sent.length,0,'Retries never upload');assert.equal(joins.length,0);
 await p.locator('#pause').click();await p.locator('#pause-daily').click();
 await p.getByRole('button',{name:'Start Daily Swim'}).waitFor();
 assert.equal(sent.length,1);assert.equal(sent[0].status,200);
 assert.equal(joins.length,1);assert.match(joins[0].body.alias,/^Swimmer [a-z0-9]{7}$/);
 assert.equal(sent[0].body.score,publicScore);
 assert.equal((await (await context.request.get(url+prefix+'/daily-status')).json()).publicBest,publicScore);
 await p.locator('#daily-standings').getByText(joins[0].body.alias,{exact:true}).waitFor();
 await p.setViewportSize({width:320,height:568});await compact(p);await shot(p,'verified-small-phone');
 await p.setViewportSize(options.viewport);
 await p.getByRole('button',{name:'Share verified Daily result'}).click();
 assert.equal(await p.locator('#daily-share').textContent(),'Share result');
 assert.equal(await p.evaluate(()=>window.lastShared),url+'/games/swim/daily/'+round.key+'/'+encodeURIComponent(joins[0].body.alias.toLowerCase()));
 assert.equal(sent.length,1,'Sharing a verified score never submits again');
 await p.locator('#home-exit-daily').click();await p.waitForURL(u=>!u.searchParams.has('challenge'));
 assert.equal(sent.length,1,'Leaving the Daily page itself does not upload again');
 const anon=await browser.newContext(options),r=await anon.newPage();await r.clock.setFixedTime(new Date(clock()));
 await r.goto(url+'/?challenge=daily');await r.locator('#daily-standings').getByText(joins[0].body.alias,{exact:true}).waitFor();
 assert.equal(joins.length,1);assert.equal(sent.length,1);
 // An explicitly public attempt may be retried after an offline exit, but
 // never in the background or merely from visiting/reloading the Daily page.
 await r.getByRole('button',{name:'Start Daily Swim'}).click();
 await driveAndCrash(r);
 await r.route('**'+prefix+'/**',route=>route.abort());
 await r.locator('#daily-exit').click();await r.waitForURL(u=>!u.searchParams.has('challenge'));
 assert(await r.evaluate(()=>localStorage.getItem('swim.daily.public-candidate.v2')));
 assert.equal(sent.length,1);
 await r.unrouteAll();
 await r.goto(url+'/?challenge=daily');
 await r.getByRole('button',{name:'Retry leaderboard save'}).waitFor();
 await r.setViewportSize({width:320,height:568});await compact(r);await shot(r,'retry-small-phone');
 await r.setViewportSize(options.viewport);
 assert.equal(sent.length,1);
 await r.getByRole('button',{name:'Retry leaderboard save'}).click();
 await r.locator('#daily-local-status').filter({hasText:/^On leaderboard$/}).waitFor();
 assert.equal(sent.length,2);assert.equal(sent[1].status,200);
 assert(!await r.evaluate(()=>localStorage.getItem('swim.daily.public-candidate.v2')));
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({engine:kind,globalCourse:round.name,verifiedScore:publicScore,privateScore,closedFlowsNoWrites:true,publicBestPostedOnDailyReturn:true,generatedAlias:true}));
}finally{await browser?.close();await server.close();}
