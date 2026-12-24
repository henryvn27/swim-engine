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
 const snap=()=>p.evaluate(()=>{const q=window.__swimQA,s=q.snapshot(),r=q.autoparkReport();return{x:s.x,z:s.z,yaw:s.yaw,t:s.time,speed:s.speed,route:s.route,impacts:s.impacts,traffic:s.traffic.length,parked:s.traffic.filter(a=>a.parkedDistrict||a.parkYaw!=null).map(a=>a.id).sort(),state:r?.state,plan:r?.plan,pose:r?.pose,echoBins:r?.echoBins,cameraLines:r?.cameraLines?.length,cam:q.parkingCameraEvidence()?.map(f=>({id:f.id,time:f.time,rowAngle:f.rowAngle,rowPaintCount:f.rowPaintCount,rowParallel:f.rowParallel,rowDominant:f.rowDominant,lateralPaint:f.lateralPaint})),advice:r?.advice,exitTravel:r?.exitTravel,signal:document.body.dataset.visionSignal,render:document.querySelector('#world').dataset.heroSignal,as:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cc:document.querySelector('#vision-cruise').getAttribute('aria-pressed')};});
 const start=await snap();assert.equal(start.route,'navigation');assert(Math.abs(start.x-83)<.2&&Math.abs(start.z-1913)<.2);assert.equal(start.as,'false');assert.equal(start.cc,'false');assert(start.parked.length>8);
 await p.screenshot({path:out+'/mall-arrival.png'});
 await p.locator('#vision-mall-park').click();await p.locator('#vision-parking-shelf').waitFor();const selected=await snap();
 assert.equal(selected.route,'navigation');assert(Math.hypot(start.x-selected.x,start.z-selected.z)<.35,'parking entry must not teleport');assert(selected.t>=start.t&&selected.t-start.t<2,'parking entry must preserve simulation clock');
 assert.deepEqual(selected.parked,start.parked,'physical neighborhood must remain unchanged');
 await p.locator('#vision-autopark-start').click();
 const trace=[];for(let i=0;i<450;i++){const s=await snap();trace.push(s);if(['complete','blocked','no space','not centered','cancelled'].includes(s.state))break;await p.waitForTimeout(150);}
 const last=trace.at(-1);fs.writeFileSync(out+'/trace.json',JSON.stringify({start,selected,trace,errors},null,2));await p.screenshot({path:out+'/mall-park-final.png'});
 console.log(JSON.stringify({start,selected,last,errors,signalValues:[...new Set(trace.map(s=>s.render))]}));
 assert.equal(last.state,'complete');assert.equal(last.impacts,0);assert(last.plan?.camera?.observations>=3);assert(Math.abs(last.x-91)<.65&&Math.abs(last.z-1930)<1.1);assert.deepEqual(errors,[]);
 assert(trace.some(s=>s.signal==='right'&&s.render==='1'));await p.waitForFunction(()=>document.body.dataset.visionSignal==='off',{},{timeout:3000});
 await p.locator('[data-park-mode=parallel]').click();const switched=await snap();assert(Math.hypot(switched.x-last.x,switched.z-last.z)<.35);
 await p.waitForTimeout(500);const ready=await snap();assert(Math.hypot(ready.x-switched.x,ready.z-switched.z)<.12);
 await p.locator('#vision-autopark-start').click();
 if(process.env.SWIM_INTERRUPT==='true'){
  await p.waitForFunction(()=>window.__swimQA.autoparkReport()?.state==='exiting space'&&window.__swimQA.snapshot().speed>.4,{},{timeout:15000});
  await p.evaluate(()=>window.__swimQA.visionCameraPause());
  await p.waitForFunction(()=>window.__swimQA.autoparkReport()?.state==='sensor unavailable',{},{timeout:5000});
  const lost=await snap(),command=await p.evaluate(()=>window.__swimQA.visionCommand());assert.equal(command.throttle,0);assert(command.brake>.5);
  await p.waitForTimeout(1200);const stopped=await snap();assert(stopped.speed<.12);
  await p.keyboard.down('d');await p.waitForTimeout(200);await p.keyboard.up('d');
  await p.waitForTimeout(250);const status=await p.locator('#vision-parking-status').textContent();assert.equal(status,'Manual driving');
  const manual=await snap(),m=await p.evaluate(()=>window.__swimQA.visionCommand());assert.equal(m.throttle,0);assert(!m.parkingControl);assert.equal(manual.impacts,0);assert.deepEqual(manual.parked,last.parked);
  fs.writeFileSync(out+'/interruption.json',JSON.stringify({last,lost,command,stopped,manual,m,status},null,2));await p.screenshot({path:out+'/interruption.png'});console.log('INTERRUPTION PASS',JSON.stringify({lost,command,stopped,manual,m,status}));await p.close();
 }else{
 const again=[];for(let i=0;i<900;i++){const s=await snap();again.push(s);if(i%25===0)console.log('RE-PARK',JSON.stringify(s));if(['complete','blocked','no space','not centered','cancelled'].includes(s.state))break;await p.waitForTimeout(150);}
 const end=again.at(-1);fs.writeFileSync(out+'/repark-trace.json',JSON.stringify({start,selected,last,switched,ready,end,again,errors},null,2));await p.screenshot({path:out+'/repark-final.png'});
 console.log('RE-PARK FINAL',JSON.stringify(end));
 assert(again.some(s=>s.state==='exiting space'));assert(again.some(s=>s.state==='scanning'));assert.equal(end.route,'navigation');assert.equal(end.state,'complete');assert.equal(end.impacts,0);assert(end.plan?.camera?.observations>=3);assert(Math.abs(end.x-75)<1&&Math.abs(end.z-1965)<1.5);assert.deepEqual(end.parked,last.parked);assert(end.t>last.t);
 await p.close();}
}finally{await browser.close();}
