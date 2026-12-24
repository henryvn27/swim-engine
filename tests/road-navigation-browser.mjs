import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright-core';
import {chooseCard} from './choose-selector-card.mjs';

const home=process.env.SWIM_URL||'http://127.0.0.1:4591/';
const engine=process.env.SWIM_ENGINE||'chromium';
const browser=await {chromium,webkit}[engine].launch({
 executablePath:process.env.SWIM_BROWSER,headless:true,...engine==='chromium'?{args:['--use-angle=metal']}:{}
});
const ready=p=>p.locator('body.ready').waitFor({timeout:50000});
const waitForArt=page=>page.waitForFunction(()=>document.documentElement.dataset.roadHandoff&&document.querySelector('#road-handoff')?.naturalWidth>0);
async function documentSwap(page,button,pattern){
 await Promise.all([page.waitForURL(pattern,{waitUntil:'commit'}),button.press('Enter')]);
}
try{
 const page=await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:2});
 const errors=[];page.on('pageerror',err=>errors.push(err.message));
 await page.goto(home+'?seed=43');await ready(page);
 const ordinary=await page.evaluate(()=>performance.timeOrigin);
 await page.locator('#home-play').press('Enter');
 assert.equal(await page.evaluate(()=>performance.timeOrigin),ordinary,'Endless starts in the same tab/document');
 await page.locator('#pause').press('Enter');
 await page.locator('#pause-home').press('Enter');

 let release,blocked=true;
 const gate=new Promise(r=>{release=r;});
 await page.route(url=>url.pathname.endsWith('.glb'),async route=>{
  if(blocked&&route.request().frame().url().includes('challenge=daily'))await gate;
  await route.continue();
 });
 const started=Date.now();
 await documentSwap(page,page.locator('#home-daily'),/challenge=daily/);
 await waitForArt(page);
 const artAt=Date.now();
 const image=await page.locator('#road-handoff').evaluate(el=>({width:el.naturalWidth,height:el.naturalHeight,bytes:el.src.length}));
 assert(image.width>=1600&&image.width<=1920,'hold at least CSS-resolution road artwork, not a stretched thumbnail');
 assert(image.width*image.height<=2_102_000&&image.bytes<=640_000,'carry a bounded image');
 await page.locator('html[data-road-handoff="waiting"] #loading-status').waitFor({state:'visible'});
 assert.equal(await page.locator('body.ready').count(),0,'genuine wait is announced before models are available');
 blocked=false;release();
 await ready(page);
 assert.equal(await page.locator('#home-play').textContent(),'Play ');
 await page.locator('#road-handoff').waitFor({state:'detached'});
 assert(!await page.locator('#loading').isVisible());
 const readyAt=Date.now();
 console.log(engine,'Daily key-nav previous frame',artAt-started,'ms, page interactive',readyAt-started,'ms, handoff',image,'(held asset test, not a bandwidth benchmark)');
 await page.goBack({waitUntil:'domcontentloaded'});await ready(page);
 assert(!page.url().includes('challenge=daily'));
 assert(await page.locator('#home-play').isVisible());
 assert(!await page.locator('#road-handoff').isVisible(),'in-tab browser Back cannot restore a stale still');

 console.log(engine,'browser Back ready');
 await chooseCard(page,'#home-mode','data-choice','patrol');
 console.log(engine,'Patrol selected');
 await documentSwap(page,page.locator('#home-play'),/mode=patrol/);
 await ready(page);
 assert.equal(await page.locator('#world').getAttribute('data-player-model'),'police');
 console.log(engine,'Patrol ready');
 await page.locator('#pause').press('Enter');
 await documentSwap(page,page.locator('#pause-home'),url=>!url.searchParams.has('mode'));
 await ready(page);
 assert(await page.locator('#home-play').isVisible());
 assert.deepEqual(errors,[]);
 console.log(engine,'Patrol returned to menu');
 await documentSwap(page,page.locator('#home-daily'),/challenge=daily/);
 await ready(page);
 await documentSwap(page,page.locator('#home-exit-daily'),url=>!url.searchParams.has('challenge'));
 await ready(page);
 assert(await page.locator('#home-play').isVisible());
 console.log(engine,'Daily Back to main menu ready');
 await page.close();

 for(const reducedMotion of ['reduce','no-preference']){
  const fallback=reducedMotion==='no-preference';
  const other=await browser.newPage({reducedMotion});
  if(fallback)await other.addInitScript(()=>{
   const original=Storage.prototype.setItem;
   Storage.prototype.setItem=function(k,v){if(k==='swim.road-handoff.v2')throw new DOMException('Disabled','SecurityError');return original.call(this,k,v);};
  });
  await other.goto(home);await ready(other);
  await documentSwap(other,other.locator('#home-daily'),/challenge=daily/);
  await ready(other);
  assert(!await other.locator('#road-handoff').isVisible());
  assert(await other.locator('#home-play').isVisible());
  await other.close();
 }

 const error=await browser.newPage();
 await error.goto(home);await ready(error);
 await error.route(/packed-porsche[^/]*\.glb(?:\?|$)/,async route=>{
  if(route.request().resourceType()!=='script'&&route.request().frame().url().includes('challenge=daily'))await route.abort();
  else await route.continue();
 });
 await documentSwap(error,error.locator('#home-daily'),/challenge=daily/);
 await error.getByRole('button',{name:'Try again'}).waitFor({state:'visible',timeout:35000});
 assert.match(await error.locator('#loading-status').textContent(),/failed to load/i);
 assert(!await error.locator('#road-handoff').isVisible());
 await error.locator('#loading-retry').focus();
 assert.equal(await error.evaluate(()=>document.activeElement.id),'loading-retry');
 await error.close();
 console.log(engine,'PASS keyboard, Daily/Back, Patrol/Back to menu, no-motion and storage fallback, accessible retry');
}finally{await browser.close();}
