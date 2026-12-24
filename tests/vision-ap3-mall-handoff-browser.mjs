import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const b=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
const p=await b.newPage({viewport:{width:1280,height:720}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4336/fsd.html')+'?vision=1&ap=3&traffic=empty&inspect=1&seed=43');
await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
await p.evaluate(()=>window.__swimQA.visionPose({z:1490,x:40.7,yaw:0}));
await p.locator('#vision-nav-destination').selectOption('mall');
await p.waitForFunction(()=>document.querySelector('#vision-nav-maneuver').textContent==='Take over at exit',{},{timeout:10000});
assert.equal(await p.locator('#vision-nav-status').textContent(),'Local streets ahead · prepare to drive');
if(process.env.SWIM_OUT)await p.screenshot({path:process.env.SWIM_OUT});
await p.locator('#vision-nav-map-open').click();await p.locator('#vision-nav-map-start').selectOption('mall-start');await p.locator('#vision-nav-map-end').selectOption('mall');await p.locator('#vision-nav-map-apply').click();
await p.waitForFunction(()=>document.querySelector('#vision-nav-status').textContent==='Destination reached · parking available',{},{timeout:15000});assert(await p.locator('#vision-mall-park').isVisible());
assert.deepEqual(errors,[]);console.log('Mall handoff warning and arrival actions passed');await p.close();
}finally{await b.close();}
