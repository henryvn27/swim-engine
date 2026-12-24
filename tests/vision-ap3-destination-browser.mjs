// Ordinary user-facing destination selection, physical driving and sticky
// arrival. Development pose only initializes the two distinct route tests.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const b=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 for(const [destination,start,x,arrival] of [['connector-through',400,0,500],['east-through',1200,22.4,1320]]){
  const p=await b.newPage({viewport:{width:1280,height:720}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:4333/fsd.html?vision=1&ap=3&traffic=empty&inspect=1&seed=43');
  await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
  await p.evaluate(({start,x})=>window.__swimQA.visionPose({z:start,x,yaw:0}),{start,x});
  await p.waitForFunction(()=>window.__swimQA.visionEvidence()?.status==='visible',{},{timeout:15000});
  await p.locator('#vision-nav-destination').selectOption(destination);
  await p.locator('#vision-cruise-speed').fill('40');await p.locator('#vision-cruise-speed').press('Tab');
  await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled);await p.locator('#vision-start-ap').click();
  await p.locator('#vision-nav-enable').click();
  const read=()=>p.evaluate(()=>{const q=window.__swimQA,v=q.snapshot();return{z:v.z,x:v.x,impacts:v.impacts,as:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cc:document.querySelector('#vision-cruise').getAttribute('aria-pressed'),enabled:document.querySelector('#vision-nav-enable').getAttribute('aria-pressed'),nav:document.querySelector('#vision-nav-maneuver').textContent,signal:q.laneChange().signal};});
  await p.waitForFunction(()=>document.querySelector('#vision-nav-maneuver').textContent==='Route complete',{},{timeout:30000});
  const arrived=await read();assert(arrived.z>=arrival-8);assert.equal(arrived.enabled,'false');assert.equal(arrived.signal,null);assert.equal(arrived.as,'true');assert.equal(arrived.cc,'true');
  await p.waitForFunction(z=>window.__swimQA.snapshot().z>=z+20,arrived.z,{timeout:15000});
  const last=await read();console.log(JSON.stringify({destination,arrived,last,errors}));assert.equal(last.nav,'Route complete');assert.equal(last.enabled,'false');assert.equal(last.as,'true');assert.equal(last.cc,'true');assert.equal(last.impacts,0);assert.deepEqual(errors,[]);await p.close();
 }
}finally{await b.close();}
