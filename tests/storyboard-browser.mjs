import {chooseCard} from './choose-selector-card.mjs';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright-core';
const base=process.env.SWIM_URL||'http://127.0.0.1:4463/';
const browser=await chromium.launch({executablePath:process.env.HIGHWAY_BROWSER,headless:true,args:['--use-angle=metal']});
const proof=process.env.SWIM_EVIDENCE||'/tmp/swim-menu-proof';await mkdir(proof,{recursive:true});
try{
 for(const [label,viewport,touch] of [['desktop',{width:1440,height:900},false],['phone',{width:390,height:844},true],['landscape',{width:844,height:390},true]]){
  const p=await browser.newPage({viewport,hasTouch:touch,isMobile:touch}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  const q=id=>p.locator('#'+id);
  await p.goto(base+'?seed=43');await p.locator('body.ready').waitFor({timeout:65000});
  assert(await q('home-mode').isVisible(),'Game modes are visible on the title screen');
  assert.match(await q('home-play').textContent(),/Drive now/);
  assert.equal(await p.locator('#home-context, #home-play svg, #home-links button svg, #home-daily svg').count(),0);
  assert.equal(await q('home-play').evaluate(el=>getComputedStyle(el,'::before').backgroundColor),'rgb(157, 34, 36)');
  for(const b of await p.locator('#home-links button:visible, #home-daily:visible').all()){
   assert.equal(await b.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(238, 234, 224)');
   assert.ok((await b.boundingBox()).height>=44);
  }
  await p.screenshot({path:proof+'/'+label+'-title.png'});
  if(label==='desktop'){await p.locator('#home-world [data-choice=connector]').press('ArrowRight');assert.equal(await q('home-world').getAttribute('data-selected'),'rural');}
  else await p.locator('#home-world [data-choice=rural]').click();await chooseCard(p,'#home-mode','data-choice','group');await p.locator('#home-weather [data-choice=rain]').click();
  assert.equal(await p.locator('body').getAttribute('data-route'),'connector');await p.screenshot({path:proof+'/'+label+'-setup.png'});
  await q('home-play').click();
  await p.waitForFunction(()=>document.body.dataset.driveMode==='group'&&document.body.dataset.route==='rural');
  await q('pause').click();
  assert.equal(await q('pause-resume').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(157, 34, 36)');
  await p.screenshot({path:proof+'/'+label+'-pause.png'});
  assert.deepEqual(await p.locator('#pause-menu button[id]:visible').evaluateAll(b=>b.map(x=>x.id)),['pause-resume','pause-restart','world-button','pause-controls','pause-home']);
  await q('world-button').click();assert.deepEqual(await p.locator('#settings-options h3').allTextContents(),['Display','Audio']);assert.equal(await p.locator('#world-settings [data-weather]').count(),0);
  assert.equal(await p.evaluate(()=>document.activeElement.id),'world-back');await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.id),'world-resume');await p.keyboard.press('Escape');assert.equal(await p.evaluate(()=>document.activeElement.id),'world-button');
  await q('pause-home').click();assert(!(await q('swim-confirm').isVisible()));
  await q('home-garage').click();assert(await q('garage-cars').isVisible());await chooseCard(p,'#garage-cars','data-player-car','odyssey');assert.match(await q('garage-car-name').textContent(),/Odyssey/);await p.locator('canvas[data-garage-preview=odyssey]').waitFor();assert.equal(await p.locator('canvas').getAttribute('data-player-model'),'porsche');
  assert.equal(await q('garage-cars').evaluate(el=>el.classList.contains('swiper-coverflow')),true);
  assert.equal(await p.locator('#garage-cars [data-player-car=odyssey]').getAttribute('aria-pressed'),'true');
  await p.screenshot({path:proof+'/'+label+'-cars.png'});
  await chooseCard(p,'#garage-cars','data-player-car','porsche');await q('garage-appearance').click();assert.equal(await q('garage-offer').isVisible(),false);assert(await q('garage-cars').isVisible());await p.screenshot({path:proof+'/'+label+'-garage.png'});await q('garage-back').click();assert.equal(await p.evaluate(()=>document.activeElement.id),'home-garage');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);await p.close();console.log(label+' storyboard flow passed');
 }
}finally{await browser.close()}
