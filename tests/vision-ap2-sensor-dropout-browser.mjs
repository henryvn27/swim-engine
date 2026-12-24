import assert from 'node:assert/strict';import{chromium}from'playwright-core';
const b=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const p=await b.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_VIDEO_DIR?{recordVideo:{dir:process.env.SWIM_VIDEO_DIR,size:{width:1280,height:720}}}:{})}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic=empty&markings=dashed&laneChange=1&inspect=1&seed=43');
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});await p.locator('#vision-cruise-speed').fill('65');await p.locator('#vision-cruise-speed').press('Tab');await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled);await p.locator('#vision-start-ap').click();await p.waitForFunction(()=>Number(document.querySelector('.vision-cluster-speed strong').textContent)>55,{},{timeout:30000});
 const read=()=>p.evaluate(()=>{const q=window.__swimQA,v=q.snapshot();return{t:v.time,z:v.z,x:v.x,mph:v.speed*2.237,impacts:v.impacts,as:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cc:document.querySelector('#vision-cruise').getAttribute('aria-pressed'),status:document.querySelector('#vision-status').textContent,evidence:q.visionEvidence()?.status,gas:q.visionCommand().throttle};});
 const before=await read();await p.evaluate(()=>window.__swimQA.visionCameraPause());const trace=[];
 for(let i=0;i<40;i++){const v=await read();trace.push(v);if(v.as==='false')break;await p.waitForTimeout(80)}
 const last=trace.at(-1);console.log(JSON.stringify({before,trace,errors}));assert.equal(before.as,'true');assert.equal(last.as,'false');assert(last.t-before.t<2);assert.equal(last.impacts,0);assert.equal(last.gas,0);assert.deepEqual(errors,[]);await p.close();
}finally{await b.close();}
