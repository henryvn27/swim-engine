import assert from 'node:assert/strict';import {chromium} from 'playwright-core';
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const fixture=process.env.SWIM_PAINT||'gap',p=await browser.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_VIDEO_DIR?{recordVideo:{dir:process.env.SWIM_VIDEO_DIR,size:{width:1280,height:720}}}:{})}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic=empty&markings=dashed&laneChange=1&inspect=1&seed=43&paintFixture='+fixture+(process.env.SWIM_NARROW==='0'?'&ap2narrow=0':'')+(process.env.SWIM_PARTIAL==='0'?'&ap2partial=0':''));
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});await p.locator('#vision-cruise-speed').fill('45');await p.locator('#vision-cruise-speed').press('Tab');await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled);await p.locator('#vision-start-ap').click();
 const trace=[];
 for(let i=0;i<170;i++){
  const s=await p.evaluate(()=>{const q=window.__swimQA,v=q.snapshot();return{z:v.z,x:v.x,mph:v.speed*2.237,active:document.querySelector('#vision-engage').getAttribute('aria-pressed'),status:document.querySelector('#vision-status').textContent,evidence:q.visionEvidence()?.status,reason:q.visionEvidence()?.reason,ids:q.visionEvidence()?.lane?.sensorIds,partial:q.visionEvidence()?.lane?.partial,impact:v.impacts};});
  trace.push(s);
  if(s.active!=='true'){await p.keyboard.down('s');await p.waitForTimeout(800);await p.keyboard.up('s');break;}
  if(s.z>225)break;
  await p.waitForTimeout(100);
 }
 await p.screenshot({path:'/private/tmp/ap2-paint-'+fixture+'.png'});console.log(JSON.stringify({fixture,trace,errors}));assert.deepEqual(errors,[]);const last=trace.at(-1);assert.equal(last.impact,0);
 if(fixture==='gap'){assert(last.z>205,'traversed the paint dropout');assert(trace.every(s=>s.active==='true'));assert(Math.max(...trace.map(s=>Math.abs(s.x)))<1.2);}
 else{assert.equal(last.active,'false');assert(last.z<225,'handed over before leaving observed lane');assert.match(last.status,/Lost lane|steer manually/i);}
 await p.close();
}finally{await browser.close()}
