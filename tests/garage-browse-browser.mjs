import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright-core';
const engine=process.argv[2]||'chromium';
const browser=await {chromium,webkit}[engine].launch({headless:true,executablePath:process.env.SWIM_BROWSER,...engine==='chromium'?{args:['--use-angle=metal']}:{ }});
try{
 for(const [label,viewport,touch] of [['desktop',{width:1280,height:760},false],['narrow-phone',{width:320,height:640},true],['landscape',{width:844,height:390},true]]){
  const page=await browser.newPage({viewport,hasTouch:touch});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto((process.env.SWIM_URL||'http://127.0.0.1:4498/')+'?seed=43');
  await page.locator('body.ready').waitFor({timeout:65000});
  await page.locator('#home-garage').click();
  const dialog=page.getByRole('dialog',{name:'Garage'}),rail=dialog.getByRole('group',{name:'Browse cars'});
  const card=id=>rail.locator('[data-player-car='+id+']');
  assert(await rail.isVisible());
  assert.equal(await rail.evaluate(row=>row.scrollWidth>row.clientWidth),true);
  assert.match(await card('porsche').innerText(),/Current car/);
  assert.match(await card('tesla').innerText(),/Owned/);
  assert.match(await card('odyssey').innerText(),/Locked.*450/s);
  await card('tesla').click();await page.locator('canvas[data-garage-preview="tesla"]').waitFor();
  assert.equal(await card('tesla').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('canvas').getAttribute('data-player-model'),'porsche');
  assert.equal(await page.locator('canvas').getAttribute('data-garage-angle'),'-2.36');
  await rail.locator('[data-player-car=odyssey]').click();
  await page.locator('canvas[data-garage-preview="odyssey"]').waitFor();
  assert(await dialog.getByRole('button',{name:/Unlock/}).isDisabled());
  assert.deepEqual(await page.locator('#swim-confirm').isVisible(),false);
  await card('tesla').click();
  await page.locator('canvas[data-garage-preview="tesla"]').waitFor();
  const select=dialog.getByRole('button',{name:'Use this car',exact:true});
  const bounds=await select.boundingBox();assert(bounds.y>=0&&bounds.y+bounds.height<=viewport.height);
  if(process.env.SWIM_GARAGE_PROOF)await page.screenshot({path:process.env.SWIM_GARAGE_PROOF+'/'+engine+'-'+label+'.png'});
  await Promise.all([page.waitForNavigation(),select.click()]);
  await page.locator('body.ready').waitFor({timeout:65000});
  assert.equal(await page.locator('#swim-confirm').isVisible(),false);
  assert.equal(await page.locator('canvas').getAttribute('data-player-model'),'tesla');
  await page.locator('#home-garage').click();
  assert.match(await card('tesla').innerText(),/Current car/);
  await page.locator('#orbit-left').click();
  const customAngle=await page.locator('canvas').getAttribute('data-garage-angle');assert.notEqual(customAngle,'-2.36');
  await card('porsche').click();await page.locator('canvas[data-garage-preview="porsche"]').waitFor();
  assert.equal(await page.locator('canvas').getAttribute('data-garage-angle'),customAngle);
  await card('tesla').click();
  await page.locator('#garage-appearance').click();assert(await rail.isVisible());
  await page.locator('#garage-performance').click();assert(await rail.isVisible());
  await page.locator('#garage-back').click();
  await page.locator('#home-play').click();
  if(touch){const gas=page.locator('#touch [data-input=throttle]');await gas.dispatchEvent('pointerdown',{pointerId:1,pointerType:'touch'});await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>0);await gas.dispatchEvent('pointerup',{pointerId:1,pointerType:'touch'});}
  else{await page.keyboard.down('w');await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>0);await page.keyboard.up('w');}
  assert.equal(await page.locator('canvas').getAttribute('data-player-model'),'tesla');
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(engine,label,'browse/preview/locked/select/tuning/drive PASS');
 }
}finally{await browser.close()}
