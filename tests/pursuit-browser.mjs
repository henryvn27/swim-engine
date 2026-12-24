import {chooseCard} from './choose-selector-card.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const root=process.env.SWIM_URL;
const browser=await chromium.launch({executablePath:process.env.SWIM_BROWSER,headless:true,args:['--use-angle=metal']});
try{
 for(const [route,touch] of [['connector',false],['rural',true]]){
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1280,height:760},hasTouch:touch});
  const errors=[];page.on('pageerror',x=>errors.push(x.message));
  await page.goto(root+'?seed=43');await page.locator('body.ready').waitFor({timeout:65000});
  if(touch) await page.locator('#home-world [data-choice=rural]').tap();

  await chooseCard(page,'#home-mode','data-choice','pursuit');
  await page.locator('#home-play').click();
  await page.waitForFunction(()=>document.body.dataset.driveMode==='pursuit'&&!document.querySelector('#pursuit-hud').hidden);
  assert.equal(await page.locator('body').getAttribute('data-route'),route);
  await page.waitForFunction(()=>document.querySelector('#pursuit-status').textContent!=='Speed trap',{},{timeout:18000});
  assert.deepEqual(errors,[]);
  console.log(route, (await page.locator('#pursuit-status').textContent()), 'Evade entry and visible pursuit HUD PASS');
  await page.close();
 }
}finally{await browser.close();}
