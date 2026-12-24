import {chooseCard} from './choose-selector-card.mjs';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const root=process.env.SWIM_URL||'http://127.0.0.1:4418/',exe=process.env.HIGHWAY_BROWSER;
const browser=await chromium.launch({executablePath:exe,headless:true,args:['--use-angle=metal']});
const errors=[];
try{
 const p=await browser.newPage({viewport:{width:1280,height:760},deviceScaleFactor:1});
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(root+'?seed=43&inspect=1');
 await p.locator('body.ready').waitFor({timeout:50000});
 await p.locator('#pause').click();
 await p.locator('#pause-home').click();
 assert(await p.locator('#home-mode').isVisible());
 await chooseCard(p,'#home-mode','data-choice','patrol');await p.locator('#home-play').click();
 await p.locator('body.ready').waitFor({timeout:50000});
 assert.equal(await p.locator('canvas').getAttribute('data-player-model'),'police');
 await p.locator('canvas[data-camera-shot="patrol-intro"]').waitFor();
 assert.equal((await p.evaluate(()=>window.__swimQA.snapshot())).patrol.elapsed,0);
 await p.locator('#patrol-target-marker').waitFor({state:'visible',timeout:7000});
 await p.locator('canvas[data-camera-shot="chase"]').waitFor();
 assert.equal((await p.evaluate(()=>window.__swimQA.snapshot())).patrol.elapsed,0);
 await p.getByText('Turn on lights & siren',{exact:true}).waitFor({state:'visible',timeout:3500});
 await p.keyboard.press('p');
 await p.waitForFunction(()=>document.querySelector('canvas').dataset.playerLightbar==='true');
 await p.getByText('Close on the marked Porsche',{exact:true}).waitFor({state:'visible',timeout:6000});
 await p.keyboard.down('w');
 await p.getByText('Suspect fleeing · Close the gap',{exact:true}).waitFor({timeout:15000});
 await p.keyboard.up('w');
 assert(!await p.locator('#capture-progress').isVisible(),'show the hold meter only during the stop');

 let s=await p.evaluate(()=>window.__swimQA.snapshot());assert(s.z>0);assert(s.traffic.some(c=>c.patrolTarget));assert.equal(s.mode,'patrol');assert.equal(s.carId,'police');assert.equal(s.pursuit,null);
 if(process.env.SWIM_SCREENSHOT)await p.screenshot({path:process.env.SWIM_SCREENSHOT});
 const skip=await browser.newPage();
 await skip.goto(root+'?seed=43&mode=patrol&inspect=1');
 await skip.locator('canvas[data-camera-shot="patrol-intro"]').waitFor({timeout:50000});
 if(process.env.SWIM_INTRO_SCREENSHOT)await skip.screenshot({path:process.env.SWIM_INTRO_SCREENSHOT});
 await skip.keyboard.down('w');
 await skip.locator('canvas[data-camera-shot="chase"]').waitFor({timeout:2500});
 await skip.keyboard.up('w');
 await skip.waitForFunction(()=>window.__swimQA.snapshot().state==='running'&&window.__swimQA.snapshot().patrol.elapsed>0);
 await skip.close();
 const reduced=await browser.newPage({reducedMotion:'reduce'});
 await reduced.goto(root+'?seed=43&mode=patrol');
 await reduced.getByText('Turn on lights & siren',{exact:true}).waitFor({timeout:50000});
 assert.equal(await reduced.locator('canvas').getAttribute('data-camera-shot'),'chase');
 await reduced.close();
 await p.locator('#pause').click();await p.locator('#pause-home').click();
 await p.waitForURL(u=>!u.searchParams.has('mode'));
 await p.locator('body.ready').waitFor({timeout:50000});
 assert.equal(await p.locator('canvas').getAttribute('data-player-model'),'porsche');
 // The dev-only inspect link starts driving for QA; reopen Home if necessary.
 if(!await p.locator('#drive-home').isVisible()){
  await p.locator('#pause').click();await p.locator('#pause-home').click();
 }
 const order=['endless','group','pursuit','patrol'];
 const selected=p.locator('#home-mode button[aria-pressed=true]');
 const start=order.indexOf(await selected.getAttribute('data-choice'));
 assert(start>=0);
 for(let i=start;i!==2;){
  await selected.focus();
  await p.keyboard.press(i<2?'ArrowRight':'ArrowLeft');
  i+=i<2?1:-1;
  await p.waitForFunction(choice=>document.querySelector('#home-mode button[aria-pressed=true]')?.dataset.choice===choice,order[i]);
 }
 await p.waitForFunction(()=>document.querySelector('#home-mode button[aria-pressed=true]')?.dataset.choice==='pursuit');
 await p.locator('#home-play').click();
 await p.locator('body.ready').waitFor({timeout:50000});
 let back=await p.evaluate(()=>window.__swimQA.snapshot());
 assert.equal(back.carId,'porsche');assert.equal(back.mode,'pursuit');assert(back.pursuit);assert.equal(back.patrol,null);
 assert.deepEqual(errors,[]);
 console.log('Desktop: real menu → police Charger + visible target marker + lights + movement → original escape mode with previous car, no page errors.');
}finally{await browser.close()}
