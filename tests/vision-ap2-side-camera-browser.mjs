import assert from 'node:assert/strict';import {chromium} from 'playwright-core';
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const p=await browser.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_VIDEO_DIR?{recordVideo:{dir:process.env.SWIM_VIDEO_DIR,size:{width:1280,height:720}}}:{})}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic=empty&markings=dashed&laneChange=1&inspect=1&seed=43');await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
 await p.locator('#vision-cruise-speed').fill('45');await p.locator('#vision-cruise-speed').press('Tab');await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled);await p.locator('#vision-start-ap').click();await p.waitForFunction(()=>Number(document.querySelector('.vision-cluster-speed strong').textContent)>35,{},{timeout:30000});
 if(process.env.SWIM_SIDE_CASE==='clear'){
  const direction=process.env.SWIM_DIRECTION||'right';await p.locator('#vision-lane-'+direction).click();const trace=[];
  for(let i=0;i<150;i++){const s=await p.evaluate(d=>{const q=window.__swimQA,v=q.snapshot();return {t:v.time,x:v.x,impacts:v.impacts,camera:q.sideCameraEvidence(d),safety:q.safetyReport()?{emergency:q.safetyReport().emergency,departure:q.safetyReport().departure}:null,lane:q.laneChange(),status:document.querySelector('#vision-status').textContent};},direction);trace.push(s);if(s.status==='Lane change complete'||s.impacts>0)break;await p.waitForTimeout(160);}
  console.log(JSON.stringify({direction,trace,errors}));assert(trace.some(v=>v.camera?.status==='observed'));assert(trace.some(v=>v.status==='Lane change complete'));assert(trace.every(v=>v.impacts===0&&!v.safety?.emergency&&!v.safety?.departure));assert.deepEqual(errors,[]);
 }else{
  await p.locator('#vision-scenario-button').click();await p.locator('[data-scenario=side]').click();await p.waitForFunction(()=>window.__swimQA.visionEvent()?.actorId,{},{timeout:15000});
  const direction=await p.evaluate(()=>{const q=window.__swimQA,v=q.snapshot(),e=q.visionEvent(),c=v.traffic.find(a=>a.id===e.actorId);return c.x>v.x?'right':'left';});
  await p.locator('#vision-lane-'+direction).click();const trace=[];
  for(let i=0;i<100;i++){const s=await p.evaluate(d=>{const q=window.__swimQA,v=q.snapshot(),e=q.visionEvent(),a=v.traffic.find(c=>c.id===e?.actorId);return {t:v.time,x:v.x,impacts:v.impacts,actorGap:a?.z-v.z,actorSide:a?.x-v.x,camera:q.sideCameraEvidence(d),safety:q.safetyReport()?{emergency:q.safetyReport().emergency,departure:q.safetyReport().departure}:null,sonar:q.ultrasonicReport()?.occupancy?.[d]?.state,clearance:q.laneChangeClearance(d).side,lane:q.laneChange(),status:document.querySelector('#vision-status').textContent};},direction);trace.push(s);if(s.camera?.status==='occupied'&&s.sonar!=='occupied'&&s.clearance==='occupied'&&s.lane.signal===direction&&!s.lane.active){await p.waitForTimeout(1000);break;}if(s.impacts||s.lane.active)break;await p.waitForTimeout(130);}
  console.log(JSON.stringify({direction,trace,errors}));assert(trace.some(v=>v.camera?.status==='occupied'&&v.sonar!=='occupied'&&v.clearance==='occupied'&&!v.lane.active),'camera did not independently veto');assert(trace.every(v=>v.impacts===0&&!v.safety?.emergency&&!v.safety?.departure));assert.deepEqual(errors,[]);
 }
 await p.screenshot({path:'/private/tmp/ap2-side-camera-'+(process.env.SWIM_SIDE_CASE||'occupied')+'.png'});await p.close();
}finally{await browser.close()}
