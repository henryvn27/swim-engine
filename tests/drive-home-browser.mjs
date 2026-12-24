import {chooseCard} from './choose-selector-card.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const root=process.env.SWIM_URL||'http://127.0.0.1:4469/';
const browser=await chromium.launch({executablePath:process.env.HIGHWAY_BROWSER,headless:true,args:['--use-angle=metal']});
try{
 for(const [name,viewport,touch] of [['desktop',{width:1280,height:760},false],['ipad',{width:820,height:1180},true],['phone',{width:390,height:844},true]]){
  const page=await browser.newPage({viewport,hasTouch:touch});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(root+'?seed=43');const play=page.getByRole('button',{name:'Drive now',exact:true});await play.waitFor({timeout:65000});assert(await play.isEnabled());assert.equal(await page.locator('#home-play:focus-visible').count(),0);await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'home-play');
  if(name==='desktop'){await page.keyboard.down('w');await page.waitForTimeout(170);await page.keyboard.up('w');assert.deepEqual(await page.locator('#speed').textContent(),'0');assert(await play.isVisible());}
  await page.screenshot({path:'/tmp/swim-home-'+name+'.png'});
  if(name!=='desktop')await page.getByRole('button',{name:'Controls',exact:true}).click();
  if(name!=='desktop'){assert(await page.locator('.touch-controls-note').isVisible());await page.locator('#world-back').click();}
  if(name==='phone'){await page.getByRole('button',{name:'Garage',exact:true}).click();assert(await page.getByRole('dialog',{name:'Garage',exact:true}).isVisible());await page.screenshot({path:'/tmp/swim-garage-phone.png'});await page.locator('#garage-back').click();assert(await play.isVisible());}
  if(name==='desktop'){await page.keyboard.press('Enter');await page.keyboard.down('ArrowUp');await page.waitForTimeout(1200);await page.keyboard.up('ArrowUp');await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>0,{},{timeout:10000});}
  else{await page.locator('#home-world [data-choice=rural]').click();await chooseCard(page,'#home-mode','data-choice','group');assert.match(await page.locator('#home-setup-note').textContent(),/Stay together/);await page.locator('#home-play').click();assert.equal(await page.locator('body').getAttribute('data-route'),'rural');assert.equal(await page.locator('body').getAttribute('data-drive-mode'),'group');assert(!await page.locator('.score').isVisible());}
  assert(!await play.isVisible());await page.locator('#pause').click();await page.locator('#pause-home').click();assert(await play.isVisible());assert.deepEqual(errors,[]);console.log(name,'PASS');await page.close();
 }
 const direct=await browser.newPage();await direct.goto(root+'?seed=43&mode=patrol');await direct.locator('body.ready').waitFor({timeout:65000});assert(!await direct.locator('#drive-home').isVisible());assert.equal(await direct.locator('body').getAttribute('data-drive-mode'),'patrol');console.log('patrol deep link PASS');
}finally{await browser.close()}
