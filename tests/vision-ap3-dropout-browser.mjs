import assert from 'node:assert/strict';import {chromium} from 'playwright-core';
const b=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const p=await b.newPage({viewport:{width:1280,height:720}}),errors=[];p.on('pageerror',e=>errors.push(e.stack||e.message));
 await p.goto('http://127.0.0.1:4333/fsd.html?vision=1&ap=3&traffic=empty&inspect=1&seed=43');
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
 await p.evaluate(()=>window.__swimQA.visionPose({z:100,x:3.7,yaw:0}));
 await p.waitForFunction(()=>window.__swimQA.visionEvidence()?.status==='visible',{},{timeout:15000});
 await p.locator('#vision-cruise-speed').fill('40');await p.locator('#vision-cruise-speed').press('Tab');
 await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled);await p.locator('#vision-start-ap').click();
 await p.locator('#vision-nav-enable').click();await p.locator('#vision-nav-suggestion').waitFor({timeout:15000});
 assert.equal(await p.evaluate(()=>window.__swimQA.laneChange().signal),null);await p.locator('#vision-nav-accept').click();
 await p.waitForFunction(()=>window.__swimQA.laneChange().active&&window.__swimQA.snapshot().x>4.45,{},{timeout:20000});
 const read=()=>p.evaluate(()=>{const q=window.__swimQA,v=q.snapshot(),l=q.laneChange();return{t:v.time,z:v.z,x:v.x,mph:v.speed*2.237,impacts:v.impacts,as:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cc:document.querySelector('#vision-cruise').getAttribute('aria-pressed'),active:l.active,signal:l.signal,nav:document.querySelector('#vision-nav-status').textContent,evidence:q.visionEvidence()?.status,gas:q.visionCommand().throttle};});
 const before=await read();await p.evaluate(()=>window.__swimQA.visionCameraPause());const trace=[];
 for(let i=0;i<40;i++){const s=await read();trace.push(s);if(s.as==='false'&&!s.active)break;await p.waitForTimeout(80);}
 const last=trace.at(-1);console.log(JSON.stringify({before,last,trace,errors}));
 assert(before.active&&before.as==='true'&&before.x>4.45);assert.equal(last.as,'false');assert.equal(last.cc,'false');assert(!last.active&&!last.signal);assert(last.t-before.t<2);assert.equal(last.impacts,0);assert.equal(last.gas,0);assert.deepEqual(errors,[]);await p.close();
}finally{await b.close();}
