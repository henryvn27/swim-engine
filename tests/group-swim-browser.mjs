import {chooseCard} from './choose-selector-card.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const base=process.env.SWIM_URL||'http://127.0.0.1:4431/';
const browser=await chromium.launch({executablePath:process.env.HIGHWAY_BROWSER,headless:true,args:['--use-angle=metal']});
try{
 for(const [name,viewport,touch] of [['desktop',{width:1280,height:760},false],['phone',{width:390,height:844},true],['landscape',{width:844,height:390},true]]){
  const page=await browser.newPage({viewport,hasTouch:touch});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(base+'?seed=43');await page.locator('body.ready').waitFor({timeout:65000});
  assert(!(await page.locator('#group-hud').isVisible()));
  await chooseCard(page,'#home-mode','data-choice','group');
  assert.match(await page.locator('#home-setup-note').textContent(),/Follow four fast AI teammates/);
  if(name==='phone')await page.locator('#home-world [data-choice=rural]').click();
  await page.locator('#home-play').click();
  await page.waitForFunction(()=>document.body.dataset.driveMode==='group'&&!document.querySelector('#group-hud').hidden);
  assert.equal(await page.locator('#crew-count').textContent(),'5 / 5 together');
  assert(!(await page.locator('.score').isVisible()));
  assert.equal(await page.locator('body').getAttribute('data-route'),name==='phone'?'rural':'connector');
  if(touch){
   const pedal=await page.locator('[data-input="throttle"]').boundingBox();
   // Actual pointer dispatch, not a programmatic DOM click.
   await page.mouse.move(pedal.x+pedal.width/2,pedal.y+pedal.height/2);
   await page.mouse.down();
  }else await page.keyboard.down('w');
  await page.waitForFunction(()=>parseInt(document.querySelector('#crew-time').textContent)>0,{},{timeout:15000});
  if(touch)await page.mouse.up();else await page.keyboard.up('w');
  assert(Number(await page.locator('#speed').textContent())>20);
  assert(await page.locator('#crew-markers span:not([hidden])').count()>0);
  await page.screenshot({path:'/tmp/swim-group-'+name+'.png'});
  await page.locator('#pause').click();
  assert(!(await page.locator('#group-hud').isVisible()));
  await page.locator('#pause-home').click();await chooseCard(page,'#home-mode','data-choice','endless');await page.locator('#home-play').click();
  await page.waitForFunction(()=>document.body.dataset.driveMode==='endless');
  assert(!(await page.locator('#group-hud').isVisible()));
  assert(await page.locator('.score').isVisible());
  assert.deepEqual(errors,[]);
  console.log(name,'group launch, drive, visible crew, pause, return to Endless PASS');
  await page.close();
 }
}finally{await browser.close();}
