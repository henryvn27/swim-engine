import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const p=await browser.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_VIDEO_DIR?{recordVideo:{dir:process.env.SWIM_VIDEO_DIR,size:{width:1280,height:720}}}:{})}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic=empty&markings=dashed&laneChange=1&inspect=1&seed=43');
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});await p.locator('#vision-scenario-button').click();await p.locator('[data-scenario=parking]').click();await p.locator('#vision-parking-shelf').waitFor();
 await p.locator('[data-park-mode=perpendicular]').click();await p.locator('#vision-autopark-start').click();
 const tile=p.locator('#vision-sensors figure[data-parking-scan=detected]').first();await tile.waitFor({timeout:45000});
 const id=await tile.getAttribute('data-camera');const shape=await tile.locator('.parking-line-measured').getAttribute('d');assert(shape?.startsWith('M'));assert.equal(await tile.locator('.parking-line-outline').getAttribute('d'),shape);
 await p.screenshot({path:'/private/tmp/swim-parking-annotations-tiles.png'});await tile.click();
 await p.waitForFunction(()=>document.querySelector('#vision-primary-overlay .parking-line-measured')?.getAttribute('d')?.startsWith('M'),{},{timeout:20000});
 const measured=await p.evaluate(()=>{const q=window.__swimQA,obs=q.parkingCameraEvidence?.()??[],overlay=document.querySelector('#vision-primary-overlay .vision-parking-overlay'),r=overlay.getBoundingClientRect();return {label:document.querySelector('#vision-primary-label').textContent,ratio:r.width/r.height,path:overlay.querySelector('.parking-line-measured').getAttribute('d'),impacts:q.snapshot().impacts};});
 assert(Math.abs(measured.ratio-16/9)<.02);assert(measured.label.includes('paint candidate'));assert.equal(measured.impacts,0);
 await p.waitForTimeout(500);await p.screenshot({path:'/private/tmp/swim-parking-annotations-primary.png'});await p.waitForTimeout(1500);
 console.log(JSON.stringify({id,measured,errors}));assert.deepEqual(errors,[]);await p.close();
}finally{await browser.close();}
