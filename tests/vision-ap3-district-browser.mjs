// Actual browser test of the mall destination, a normal user-selected start,
// physical parking-space actors and in-place user parking. QA is measurement
// only after the explicit map start; no state is injected into the controller.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import fs from 'node:fs';
const out=process.env.SWIM_OUT||'/tmp/swim-ap3-district-browser';fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const p=await browser.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_RECORD==='true'?{recordVideo:{dir:out+'/video',size:{width:1280,height:720}}}:{})});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4336/fsd.html')+'?vision=1&ap=3&traffic=normal&seed=43&inspect=1');
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
 await p.locator('#vision-nav-map-open').click();await p.locator('#vision-nav-map-end').selectOption('mall');
 assert.equal(await p.locator('#vision-nav-map-apply').isEnabled(),true);
 await p.screenshot({path:out+'/route-to-mall.png'});
 await p.locator('#vision-nav-map-start').selectOption('mall-start');await p.locator('#vision-nav-map-end').selectOption('mall');
 await p.locator('#vision-nav-map-apply').click();
 await p.locator('#vision-mall-park').waitFor({timeout:30000});
 const snap=()=>p.evaluate(()=>{const q=window.__swimQA,s=q.snapshot(),r=q.autoparkReport();return{x:s.x,z:s.z,yaw:s.yaw,t:s.time,speed:s.speed,route:s.route,impacts:s.impacts,traffic:s.traffic.length,parked:s.traffic.filter(a=>a.parkedDistrict||a.parkYaw!=null).length,state:r?.state,plan:r?.plan,signal:document.body.dataset.visionSignal,render:document.querySelector('#world').dataset.heroSignal,as:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cc:document.querySelector('#vision-cruise').getAttribute('aria-pressed')};});
 const start=await snap();assert.equal(start.route,'navigation');assert(Math.abs(start.x-83)<.2&&Math.abs(start.z-1913)<.2);assert.equal(start.as,'false');assert.equal(start.cc,'false');assert(start.parked>8);
 await p.screenshot({path:out+'/mall-arrival.png'});
 await p.locator('#vision-mall-park').click();await p.locator('#vision-parking-shelf').waitFor();const selected=await snap();
 assert.equal(selected.route,'navigation');assert(Math.hypot(start.x-selected.x,start.z-selected.z)<.35,'parking entry must not teleport');assert(selected.t>=start.t&&selected.t-start.t<2,'parking entry must preserve simulation clock');
 assert.equal(selected.parked,start.parked,'physical neighborhood must remain unchanged');
 await p.locator('#vision-autopark-start').click();
 const trace=[];for(let i=0;i<450;i++){const s=await snap();trace.push(s);if(['complete','blocked','no space','not centered','cancelled'].includes(s.state))break;await p.waitForTimeout(150);}
 const last=trace.at(-1);fs.writeFileSync(out+'/trace.json',JSON.stringify({start,selected,trace,errors},null,2));await p.screenshot({path:out+'/mall-park-final.png'});
 console.log(JSON.stringify({start,selected,last,errors,signalValues:[...new Set(trace.map(s=>s.render))]}));
 assert.equal(last.state,'complete');assert.equal(last.impacts,0);assert(last.plan?.camera?.observations>=3);assert(Math.abs(last.x-91)<.65&&Math.abs(last.z-1930)<1.1);assert.deepEqual(errors,[]);
 assert(trace.some(s=>s.signal==='right'&&s.render==='1'));await p.waitForFunction(()=>document.body.dataset.visionSignal==='off',{},{timeout:3000});
 await p.locator('#vision-parking-back').click();const end=await snap();assert.equal(end.route,'navigation');assert(Math.hypot(end.x-last.x,end.z-last.z)<.35);
 await p.close();
}finally{await browser.close();}
