import assert from 'node:assert/strict';import {chromium} from 'playwright-core';
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const p=await browser.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_VIDEO_DIR?{recordVideo:{dir:process.env.SWIM_VIDEO_DIR,size:{width:1280,height:720}}}:{})});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic=empty&markings=dashed&laneChange=1&inspect=1&seed=43');await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
 await p.locator('#vision-scenario-button').click();await p.locator('[data-scenario=parking]').click();await p.locator('#vision-parking-shelf').waitFor();
 const modes=process.env.SWIM_PARK_MODE?[process.env.SWIM_PARK_MODE]:['parallel','perpendicular'];
 for(const mode of modes){
  await p.locator('[data-park-mode='+mode+']').click();await p.locator('#vision-autopark-start').click();
  const trace=[];let complete=false;for(let i=0;i<300;i++){
   const s=await p.evaluate(()=>{const q=window.__swimQA,v=q.snapshot(),r=q.autoparkReport();return {t:v.time,x:v.x,z:v.z,mph:v.speed*2.237,yaw:v.yaw,impacts:v.impacts,r,ui:document.querySelector('#vision-parking-status').textContent};});
   if(i%6===0||s.r?.state==='complete')trace.push(s);
   if(s.r?.state==='complete'){complete=true;break;}
   if(['blocked','not centered','no space'].includes(s.r?.state))break;
   await p.waitForTimeout(300);
  }
  console.log(JSON.stringify({mode,trace,errors}));assert(complete,mode+' failed');assert(trace.every(s=>s.impacts===0));const s=trace.at(-1);assert(Math.abs(s.x-(mode==='parallel'?-8:8))<.85&&Math.abs(s.z)<1.1);assert.deepEqual(errors,[]);assert((await p.locator('#vision-parking-evidence').textContent()).includes('Camera + ultrasonic confirmed'));
  await p.screenshot({path:'/private/tmp/ap2-autopark-'+mode+'.png'});await p.waitForTimeout(800);
 }
 await p.close();
}finally{await browser.close()}
