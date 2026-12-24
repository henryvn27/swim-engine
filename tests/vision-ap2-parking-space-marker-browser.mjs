import assert from 'node:assert/strict';import {chromium} from 'playwright-core';
const b=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const [width,height]=(process.env.SWIM_VIEWPORT||'1280x720').split('x').map(Number);const p=await b.newPage({viewport:{width,height},...(process.env.SWIM_VIDEO_DIR?{recordVideo:{dir:process.env.SWIM_VIDEO_DIR,size:{width:1280,height:720}}}:{})}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic=empty&markings=dashed&laneChange=1&inspect=1&seed=43');
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});await p.locator('#vision-scenario-button').click();await p.locator('[data-scenario=parking]').click();await p.locator('#vision-parking-shelf').waitFor();
 await p.locator('[data-park-mode=perpendicular]').click();assert(await p.locator('#vision-parking-plan-overlay').isHidden());await p.locator('#vision-autopark-start').click();
 await p.waitForFunction(()=>!document.querySelector('#vision-parking-plan-overlay').hasAttribute('hidden')&&window.__swimQA.autoparkReport()?.plan?.camera&&document.querySelector('#vision-parking-evidence').textContent.includes('Camera + ultrasonic confirmed'),{},{timeout:60000});
 const data=await p.evaluate(()=>{const q=window.__swimQA,r=q.autoparkReport(),overlay=document.querySelector('#vision-parking-plan-overlay');return {state:r.state,plan:r.plan.camera,position:overlay.querySelector('.parking-space-marker').getAttribute('transform'),path:overlay.querySelector('.parking-space-highlight').getAttribute('d'),evidence:document.querySelector('#vision-parking-evidence').textContent,impacts:q.snapshot().impacts};});
 assert(data.plan.observations>=6);assert(data.path.startsWith('M'));assert(data.evidence.includes('Camera + ultrasonic confirmed'));assert.equal(data.impacts,0);assert.deepEqual(errors,[]);
 await p.screenshot({path:'/private/tmp/swim-parking-p-marker-'+width+'x'+height+'.png'});await p.waitForTimeout(2200);
 console.log(JSON.stringify({data,errors}));await p.close();
}finally{await b.close()}
