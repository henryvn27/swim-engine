import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright-core';
const engine=process.env.SWIM_ENGINE||'chromium';
const url=process.env.SWIM_URL||'http://127.0.0.1:4346/games/swim-fsd/';
const browser=await {chromium,webkit}[engine].launch({headless:true,executablePath:process.env.SWIM_BROWSER,...(engine==='chromium'?{args:['--use-angle=metal']}:{})});
try{
 for(const [name,viewport,touch] of [['desktop',{width:1280,height:720},false],['phone',{width:390,height:844},true],['landscape',{width:844,height:390},true]]){
  const p=await browser.newPage({viewport,hasTouch:touch}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  console.log(engine,name,'loading AP1');await p.goto(url+'?vision=1&inspect=1');
  await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
  assert.equal(await p.evaluate(()=>typeof window.__swimQA),'undefined');
  assert.equal(await p.locator('#vision-sensors figure').count(),1);
  await p.locator('#vision-era').click();await p.locator('#vision-era-hw2').click();
  console.log(engine,name,'switching AP2');await p.waitForURL(/ap=2/);await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
  assert.equal(await p.evaluate(()=>typeof window.__swimQA),'undefined');
  assert.equal(await p.locator('#vision-title').textContent(),'Enhanced Autopilot');
  await p.waitForFunction(()=>[...document.querySelectorAll('#vision-sensors canvas')].every(el=>Number(el.dataset.capture)>0),{},{timeout:30000});
  const before=await p.locator('#vision-sensors canvas').evaluateAll(els=>els.map(e=>Number(e.dataset.capture)));
  assert.equal(before.length,8);
  console.log(engine,name,'starting drive');await p.locator('#vision-start-ap').click();await p.waitForTimeout(3000);
  const after=await p.locator('#vision-sensors canvas').evaluateAll(els=>els.map(e=>Number(e.dataset.capture)));
  assert(after.every((n,i)=>n>before[i]),'all eight live previews update while driving');
  for(const view of ['front-wide','rear']){await p.locator('#vision-sensors figure[data-camera='+view+']').click();assert.equal(await p.locator('#vision-sensors').getAttribute('data-primary-view'),view);await p.locator('#vision-sensors figure[data-camera=chase]').click();}
  console.log(engine,name,'opening parking');await p.locator('#vision-scenario-button').click();await p.locator('[data-scenario=parking]').click();
  await p.locator('#vision-parking-shelf').waitFor({timeout:30000});
  await p.keyboard.down('w');await p.waitForFunction(()=>Number(document.querySelector('#vision-parking-speed').textContent)>0,{},{timeout:20000});await p.keyboard.up('w');
  assert.equal(await p.locator('#vision-parking-status').textContent(),'Manual driving');
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({engine,name,debug:false,feeds:8,updated:after.map((n,i)=>n-before[i]),manualParking:true,errors}));
  await p.close();
 }
}finally{await browser.close()}
