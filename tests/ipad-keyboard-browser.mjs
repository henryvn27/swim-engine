import assert from 'node:assert/strict';
import { webkit, chromium, devices } from 'playwright-core';
const engine=process.env.SWIM_ENGINE==='chromium'?chromium:webkit;
const browser=await engine.launch(engine===chromium?{executablePath:process.env.HIGHWAY_BROWSER,headless:true,args:['--use-angle=metal']}:{headless:true});
try{
 const portrait=process.env.SWIM_PORTRAIT==='yes';
 const page=await browser.newPage({...devices[portrait?'iPad (gen 7)':'iPad (gen 7) landscape'],viewport:portrait?{width:820,height:1180}:{width:1180,height:820},deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const url=process.env.SWIM_URL||'http://127.0.0.1:4422/';
 await page.goto(url+'?seed=43&inspect=1');await page.locator('body.ready').waitFor({timeout:55000});
 // No pointer action before the first keyboard input.
 await page.keyboard.down('w');await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>=12);await page.keyboard.up('w');
 const modified=await page.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'r',code:'KeyR',metaKey:true,cancelable:true,bubbles:true})));
 assert(modified,'Do not steal Safari’s Command-R or reset a run');
 await page.keyboard.down('ArrowUp');await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>=22);await page.keyboard.up('ArrowUp');
 await page.keyboard.down('ArrowRight');
 await page.waitForFunction(()=>window.__swimQA.snapshot().steering>0.08);await page.keyboard.up('ArrowRight');
 await page.keyboard.down('ArrowDown');await page.waitForFunction(()=>window.__swimQA.snapshot().braking>0.7);await page.keyboard.up('ArrowDown');
 await page.keyboard.press('Escape');assert(await page.getByRole('dialog',{name:'Paused'}).isVisible());
 const first=await page.evaluate(()=>document.activeElement.id);assert.equal(first,'pause-resume');
 await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'pause-restart');
 await page.keyboard.press('ArrowDown');assert.equal(await page.evaluate(()=>document.activeElement.id),'world-button');
 await page.keyboard.press('Enter');await page.getByRole('tab',{name:'Display'}).waitFor();
 await page.keyboard.press('ArrowRight');assert.equal(await page.getByRole('tab',{name:'Audio'}).getAttribute('aria-selected'),'true');
 await page.keyboard.press('ArrowRight');assert.equal(await page.getByRole('tab',{name:'Controls'}).getAttribute('aria-selected'),'true');
 await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>document.activeElement.id),'world-button');
 await page.keyboard.press('m');assert(!await page.locator('#pause-menu').isVisible());
 await page.keyboard.press('c');assert.equal(await page.locator('#camera').textContent(),'Hood');
 await page.keyboard.press('m');await page.keyboard.press('Shift+Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'pause-home');
 await page.keyboard.press('Enter');assert(await page.locator('#swim-confirm').isVisible());
 await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>document.activeElement.id),'pause-home');
 await page.keyboard.press('Escape');await page.keyboard.press('r');
 await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)===0);
 assert.deepEqual(errors,[]);
 console.log(engine.name(), portrait?'iPad portrait':'iPad landscape','keyboard-only throttle, braking, steering, camera, Settings, focus restoration, and restart');
}finally{await browser.close();}
