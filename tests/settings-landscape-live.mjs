import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const base=process.env.SWIM_URL || 'http://127.0.0.1:4402/';
const browser=await chromium.launch({executablePath:process.env.HIGHWAY_BROWSER,headless:true,args:['--use-angle=metal']});
let errors=[];

try {
 for(const [name,viewport,hasTouch] of [['landscape',{width:844,height:390},true]]){
  const page=await browser.newPage({viewport,hasTouch,deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(base+'?seed=43&mode=endless');
  page.on('requestfailed', r=>console.error('request failed',r.url(),r.failure()));
  page.on('response',r=>{if(r.status()>=400) console.error('HTTP',r.status(),r.url());});
  try {await page.locator('body.ready').waitFor({timeout:50000});} catch(e) {console.error('loading:',await page.locator('#loading-status').textContent(),errors); throw e;}
  await page.locator('#pause').click();
  await page.getByRole('button',{name:/^Settings/}).click();
  const settings=page.getByRole('dialog',{name:'Settings',exact:true});
  assert(await settings.getByRole('heading',{name:'Display',exact:true}).isVisible());
  assert(await settings.getByRole('heading',{name:'Audio',exact:true}).isVisible());
  assert.equal(await settings.getByRole('tab').count(),0);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'world-back');
  assert.equal(await page.locator('#world-settings [data-route],#world-settings [data-weather]').count(),0);
  await page.getByRole('button',{name:'Lite',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'Lite',exact:true}).getAttribute('aria-pressed'),'true');
  await page.getByRole('button',{name:'Calm',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'Calm',exact:true}).getAttribute('aria-pressed'),'true');
  assert.equal(await page.getByRole('button',{name:'Pine County',exact:true}).count(),0);
  const resume=await page.locator('#world-resume').boundingBox();
  assert(resume.y>=0 && resume.y+resume.height<=viewport.height, 'Resume button out of view');
  if(process.env.SWIM_SCREENSHOTS)await page.screenshot({path:process.env.SWIM_SCREENSHOTS+'/'+name+'-settings.png'});
  await page.keyboard.press('Escape');
  assert(await page.getByRole('dialog',{name:'Paused',exact:true}).isVisible());
  assert.equal(await page.evaluate(()=>document.activeElement.id),'world-button');
  await page.getByRole('button',{name:/^Settings/}).click();
  await settings.getByRole('button',{name:'Controls',exact:true}).click();
  assert(await page.getByRole('dialog',{name:'How to drive',exact:true}).isVisible());
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'settings-guide');
  await settings.getByRole('button',{name:'Rear view',exact:true}).click();
  assert.equal(await page.locator('#rearview').getAttribute('aria-pressed'),'true');
  await page.locator('#world-resume').click();
  assert.equal(await page.locator('#pause-menu').isVisible(),false);
  assert.equal(await page.locator('#world-settings').isVisible(),false);
  console.log(name,'settings, settings effects, escape/back, focus, resume passed');
  await page.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
