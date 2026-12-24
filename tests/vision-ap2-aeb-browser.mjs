import assert from 'node:assert/strict';import{chromium}from'playwright-core';
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});try{
 const p=await browser.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_VIDEO_DIR?{recordVideo:{dir:process.env.SWIM_VIDEO_DIR,size:{width:1280,height:720}}}:{})}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic=lead&leadLane=2&leadSpeed=10&markings=dashed&laneChange=1&inspect=1&seed=43');
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});await p.waitForFunction(()=>window.__swimQA.visionCameraBundle()?.frames.length===3,{},{timeout:30000});
 if(process.env.SWIM_CPU_THROTTLE){const session=await p.context().newCDPSession(p);await session.send('Emulation.setCPUThrottlingRate',{rate:Number(process.env.SWIM_CPU_THROTTLE)});}
 await p.keyboard.down('w');const trace=[];let trigger=null;
 for(let i=0;i<150;i++){
  const s=await p.evaluate(()=>{const q=window.__swimQA,v=q.snapshot(),r=q.safetyReport(),a=q.radarReport()?.association,c=q.visionCommand();return{t:v.time,mph:v.speed*2.237,impact:v.impacts,association:a?.status,reason:a?.reason,gap:a?.lead?.rangeM,rate:a?.lead?.rangeRateMps,aeb:r?.emergency,brake:c.brake,throttle:c.throttle,status:document.querySelector('#vision-status').textContent,cruise:document.querySelector('#vision-cruise').getAttribute('aria-pressed'),steer:document.querySelector('#vision-engage').getAttribute('aria-pressed')};});
  trace.push(s);if(s.aeb&&trigger===null)trigger=s.t;
  if(s.impact>0||trigger!==null&&s.t-trigger>2.0)break;await p.waitForTimeout(75);
 }
 await p.keyboard.up('w');await p.waitForTimeout(1000);const last=trace.at(-1);const final=await p.evaluate(()=>window.__swimQA.snapshot());console.log(JSON.stringify({trace,final:{impacts:final.impacts,speed:final.speed},errors}));assert.equal(final.impacts,0);assert.deepEqual(errors,[]);assert(trace.some(s=>s.aeb&&s.throttle===0&&s.brake===1&&s.cruise==='false'),'independent emergency braking overrode commanded gas');assert.equal(last.impact,0);assert(trace.some(s=>s.status==='Emergency braking'),'visible warning');await p.screenshot({path:'/private/tmp/ap2-aeb.png'});await p.close();
}finally{await browser.close()}
