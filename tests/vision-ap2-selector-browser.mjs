import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright-core';
const engine=process.env.SWIM_ENGINE||'chromium';
const browser=await {chromium,webkit}[engine].launch({headless:true,executablePath:process.env.SWIM_BROWSER,...(engine==='chromium'?{args:['--use-angle=metal']}:{})});
try{
 for(const [name,viewport,touch] of [['desktop',{width:1280,height:720},false],['phone',{width:390,height:844},true],['landscape',{width:844,height:390},true]]){
  const p=await browser.newPage({viewport,hasTouch:touch}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&traffic=empty&markings=dashed&laneChange=1&inspect=1&seed=43');
  await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
  assert.equal(await p.locator('#vision-sensors figure').count(),1);
  await p.locator('#vision-era').click();assert(await p.locator('#vision-era-hw2').isVisible());
  await p.locator('#vision-era-hw2').click();await p.waitForURL(/ap=2/);await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
  await p.waitForFunction(()=>window.__swimQA.visionCameraBundle()?.frames.length===3&&window.__swimQA.visionEvidence()?.status==='visible'&&window.__swimQA.visionEvidence()?.lane?.sensorIds?.includes('front-wide'),{},{timeout:30000});
  const m=await p.evaluate(()=>{const items=[...document.querySelectorAll('#vision-sensors figure'),document.querySelector('#vision-radar'),document.querySelector('#vision-ultrasonic')];return {title:document.querySelector('#vision-title').textContent,widePaths:[...document.querySelectorAll('#vision-wide-overlay path')].map(x=>x.getAttribute('d')),boxes:items.map(el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})}});
  console.log(JSON.stringify({engine,name,...m}));assert.equal(m.title,'Enhanced Autopilot');assert(m.widePaths.every(Boolean));assert.equal(m.boxes.length,10);
  for(const b of m.boxes)assert(b.x>=0&&b.y>=0&&b.x+b.w<=viewport.width+1&&b.y+b.h<=viewport.height+1);
  for(const b of m.boxes.slice(1))assert(Math.abs(b.h-m.boxes[0].h)<3,'all sensor tiles equal height');
  await p.waitForFunction(()=>[...document.querySelectorAll('#vision-sensors canvas')].every(el=>Number(el.dataset.capture)>0),{},{timeout:30000});
  const bundle=await p.evaluate(()=>({ids:window.__swimQA.visionCameraBundle().frames.map(f=>f.id),hashes:window.__swimQA.cameraHashes()}));assert.deepEqual(bundle.ids.sort(),['front-main','front-narrow','front-wide']);assert.equal(new Set(bundle.hashes).size,8);
  await p.locator('#vision-sensors figure[data-camera=front-wide]').click();assert.equal(await p.locator('#vision-sensors').getAttribute('data-primary-view'),'front-wide');assert(await p.locator('#vision-primary-overlay #vision-wide-overlay').isVisible());
  await p.locator('#vision-sensors figure[data-camera=chase]').click();assert.equal(await p.locator('#vision-sensors').getAttribute('data-primary-view'),'chase');
  await p.locator('#vision-sensors figure[data-camera=rear]').click();assert.equal(await p.locator('#vision-sensors').getAttribute('data-primary-view'),'rear');await p.locator('#vision-sensors figure[data-camera=chase]').click();
  await p.screenshot({path:'/private/tmp/ap2-selector-'+engine+'-'+name+'.png'});
  await p.locator('#vision-era').click();await p.locator('#vision-era-early').click();await p.waitForURL(url=>!url.searchParams.has('ap'));await p.locator('#vision-drive-inputs').waitFor({timeout:90000});assert.equal(await p.locator('#vision-sensors figure').count(),1);assert.deepEqual(errors,[]);await p.close();
 }
}finally{await browser.close()}
