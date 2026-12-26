// Real rendered opposite-side fixtures, with one explicit initial QA pose
// only. All subsequent parking commands are ordinary visible UI.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import fs from 'node:fs';
const out=process.env.SWIM_OUT||'/tmp/swim-ap3-parking-sides';fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 for(const fixture of [
  {kind:'perpendicular',side:'left',x:85.5,z:1947,finalX:91,finalZ:1930,yaw:Math.PI},
  {kind:'parallel',side:'right',x:79.25,z:1980,finalX:75,finalZ:1965,yaw:Math.PI}
 ]){
 if(process.env.SWIM_KIND&&fixture.kind!==process.env.SWIM_KIND)continue;
 const p=await browser.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_RECORD==='true'?{recordVideo:{dir:out+'/video',size:{width:1280,height:720}}}:{})});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto((process.env.SWIM_URL||'http://127.0.0.1:5173/fsd.html')+'?vision=1&ap=3&traffic=normal&seed=43&inspect=1');
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});await p.locator('#vision-nav-map-open').click();await p.locator('#vision-nav-map-start').selectOption('mall-start');await p.locator('#vision-nav-map-end').selectOption('mall');await p.locator('#vision-nav-map-apply').click();await p.locator('#vision-mall-park').waitFor({timeout:30000});
 await p.evaluate(f=>window.__swimQA.visionPose({x:f.x,z:f.z,yaw:f.yaw}),fixture);
 await p.keyboard.down('s');await p.waitForTimeout(150);await p.keyboard.up('s');await p.waitForTimeout(500);
 const snap=()=>p.evaluate(()=>{const q=window.__swimQA,s=q.snapshot(),r=q.autoparkReport();return{x:s.x,z:s.z,yaw:s.yaw,t:s.time,speed:s.speed,route:s.route,impacts:s.impacts,parked:s.traffic.filter(a=>a.parkedDistrict||a.parkYaw!=null).map(a=>a.id).sort(),state:r?.state,plan:r?.plan,pose:r?.pose,advice:r?.advice,echoBins:r?.echoBins,signal:document.body.dataset.visionSignal,render:document.querySelector('#world').dataset.heroSignal};});
 const start=await snap();assert(start.parked.length>8);
 await p.locator('#vision-mall-park').click();await p.locator('[data-park-mode='+fixture.kind+']').click();await p.locator('[data-park-side='+fixture.side+']').click();
 const selected=await snap();await p.waitForTimeout(300);assert(Math.hypot((await snap()).x-selected.x,(await snap()).z-selected.z)<.2);
 await p.locator('#vision-autopark-start').click();
 const trace=[];for(let i=0;i<450;i++){const s=await snap();trace.push(s);if(['complete','blocked','no space','not centered','cancelled'].includes(s.state))break;await p.waitForTimeout(150);}
 const last=trace.at(-1);fs.writeFileSync(out+'/'+fixture.kind+'-'+fixture.side+'.json',JSON.stringify({fixture,start,selected,last,trace,errors},null,2));await p.screenshot({path:out+'/'+fixture.kind+'-'+fixture.side+'.png'});console.log(JSON.stringify({fixture,start,last,errors}));
 assert.equal(last.state,'complete');assert.equal(last.impacts,0);assert.equal(last.plan.direction,fixture.side);assert(last.plan.camera.observations>=3);assert(Math.abs(last.x-fixture.finalX)<1&&Math.abs(last.z-fixture.finalZ)<1.3);assert.deepEqual(last.parked,start.parked);assert(trace.some(s=>s.signal===fixture.side&&s.render===(fixture.side==='left'?'-1':'1')));assert.deepEqual(errors,[]);await p.close();
 }
}finally{await browser.close();}
