import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright-core';
const root=process.env.SWIM_URL||'http://127.0.0.1:4486/';
const engine=process.argv[2]||'chromium';
const browser=await {chromium,webkit}[engine].launch({executablePath:process.env.SWIM_BROWSER,headless:true,...engine==='chromium'?{args:['--use-angle=metal']}:{ }});
try{
 for(const [name,viewport,touch] of [['desktop',{width:1280,height:760},false],['phone',{width:390,height:844},true],['landscape',{width:844,height:390},true]]){
  const page=await browser.newPage({viewport,hasTouch:touch});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(root+'?seed=43');await page.locator('body.ready').waitFor({timeout:65000});
  await page.getByRole('button',{name:'Drive now',exact:true}).click();
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(()=>Number.parseFloat(document.querySelector('#distance').textContent)>.01);
  await page.keyboard.up('ArrowUp');await page.locator('#pause').click();
  const menu=page.getByRole('dialog',{name:'Paused'}),group=name=>menu.getByRole('group',{name,exact:true});
  const world=group('World'),weather=group('Weather'),time=group('Time');
  const distance=await page.locator('#distance').textContent();
  const hit=async element=>touch?element.tap():element.click();
  for(const row of [world,weather,time]){
   assert(await row.isVisible(),'Conditions must be directly available in Pause');
   const bounds=await row.boundingBox();
   assert(bounds.x>=0&&bounds.x+bounds.width<=viewport.width&&bounds.y>=0&&bounds.y+bounds.height<=viewport.height);
  }
  const rain=weather.getByRole('button',{name:'Rain'}),night=time.getByRole('button',{name:'Night'});
  await hit(rain);await hit(night);
  assert.equal(await rain.getAttribute('aria-pressed'),'true');
  assert.equal(await night.getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#distance').textContent(),distance,'Weather or time must not reset the run');
  assert(!(await page.locator('#swim-confirm').isVisible()));
  const pine=world.getByRole('button',{name:'Pine County'});
  if(process.env.SWIM_PAUSE_PROOF)await page.screenshot({path:process.env.SWIM_PAUSE_PROOF+'/'+name+'.png'});
  await hit(pine);
  assert(!(await page.locator('#swim-confirm').isVisible()));
  assert.equal(await pine.getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('body').getAttribute('data-route'),'rural');
  assert(await menu.isVisible());
  assert.equal(await page.locator('#distance').textContent(),'0.00 mi');
  await menu.getByRole('button',{name:'Resume drive'}).click();
  assert(!(await menu.isVisible()));
  await page.locator('#pause').click();
  await menu.getByRole('button',{name:'Restart run'}).click();
  assert(!(await page.locator('#swim-confirm').isVisible()));
  assert(!(await menu.isVisible()));
  await page.locator('#pause').click();
  await menu.getByRole('button',{name:'Main menu'}).click();
  assert(!(await page.locator('#swim-confirm').isVisible()));
  assert(await page.getByRole('button',{name:'Drive now',exact:true}).isVisible());
  if(name==='desktop'){
   await page.goto(root+'?challenge=daily');await page.locator('body.ready').waitFor({timeout:65000});
   await page.getByRole('button',{name:'Start Daily Swim',exact:true}).click();
   await page.locator('#pause').click();
   assert(!(await page.locator('#pause-conditions').isVisible()));
  }
  assert.deepEqual(errors,[]);await page.close();console.log(engine,name,'pause condition access, immediate changes, direct restart and exit, resume PASS');
 }
}finally{await browser.close();}
