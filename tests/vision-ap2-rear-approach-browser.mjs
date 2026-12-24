// QA driver uses game state only to choose when to click the ordinary turn
// signal during a real traffic encounter. The driving controller sees pixels,
// radar and simulated ultrasonic returns, never the QA actor coordinates.
import assert from 'node:assert/strict';import {chromium} from 'playwright-core';
const b=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const p=await b.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_VIDEO_DIR?{recordVideo:{dir:process.env.SWIM_VIDEO_DIR,size:{width:1280,height:720}}}:{})}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic=empty&markings=dashed&laneChange=1&inspect=1&seed='+(process.env.SWIM_SEED||'43'));await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
 await p.locator('#vision-cruise-speed').fill('45');await p.locator('#vision-cruise-speed').press('Tab');await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled);await p.locator('#vision-start-ap').click();
 await p.waitForFunction(()=>{const q=window.__swimQA,v=q.snapshot();return v.speed*2.237>=40&&Math.abs(v.x)<.6},{},{timeout:40000});
 const side=process.env.SWIM_SIDE||'right',gap=Number(process.env.SWIM_REAR_GAP||-19),closing=Number(process.env.SWIM_REAR_CLOSING||4),id=await p.evaluate(({side,gap,closing})=>window.__swimQA.spawnRearApproach({direction:side,gap,closingMps:closing}),{side,gap,closing});const selected={side,gap,closing,id};
 await p.locator('#vision-lane-'+side).click();
 const trace=[];
 for(let i=0;i<120;i++){
  const s=await p.evaluate(({side,id})=>{const q=window.__swimQA,v=q.snapshot(),a=v.traffic.find(a=>a.id===id),c=q.sideCameraEvidence(side);return {t:v.time,actorGap:a?.z-v.z,actorSide:a?.x-v.x,closing:a?.speed-v.speed,camera:c,sonar:q.ultrasonicReport()?.occupancy?.[side]?.state,clearance:q.laneChangeClearance(side).side,status:document.querySelector('#vision-status').textContent,active:q.laneChange()?.active,impacts:v.impacts};},selected);
  trace.push(s);
  if(s.camera?.observations?.some(o=>o.camera.endsWith('repeater')&&o.occupied)&&s.actorGap<0&&s.sonar!=='occupied'&&s.clearance==='occupied'&&!s.active){await p.waitForTimeout(1000);break;}if(s.active||s.impacts>0)break;await p.waitForTimeout(130);
 }
 console.log(JSON.stringify({selected,trace,errors}));assert(trace.some(s=>s.camera?.observations?.some(o=>o.camera.endsWith('repeater')&&o.occupied)&&s.actorGap<0&&s.sonar!=='occupied'&&s.clearance==='occupied'&&!s.active),'No actual rearward camera veto proven');assert(trace.every(s=>s.impacts===0));assert.deepEqual(errors,[]);
 await p.screenshot({path:'/private/tmp/ap2-rear-approach.png'});await p.close();
}finally{await b.close()}
