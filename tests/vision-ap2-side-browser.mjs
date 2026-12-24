import assert from 'node:assert/strict';import {chromium} from 'playwright-core';
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const traffic=process.env.SWIM_TRAFFIC||'normal',seed=process.env.SWIM_SEED||'43',p=await browser.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_VIDEO_DIR?{recordVideo:{dir:process.env.SWIM_VIDEO_DIR,size:{width:1280,height:720}}}:{})}),err=[];p.on('pageerror',e=>err.push(e.message));
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic='+traffic+'&markings=dashed&laneChange=1&inspect=1&seed='+seed);
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});await p.locator('#vision-cruise-speed').fill('45');await p.locator('#vision-cruise-speed').press('Tab');await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled);await p.locator('#vision-start-ap').click();await p.waitForFunction(()=>Number(document.querySelector('.vision-cluster-speed strong').textContent)>30,{},{timeout:30000});
 await p.locator('#vision-scenario-button').click();await p.locator('[data-scenario=side]').click();
 const trace=[];
 for(let i=0;i<180;i++){
  const sample=await p.evaluate(()=>{const q=window.__swimQA,v=q.snapshot(),e=q.visionEvent(),c=v.traffic.find(t=>t.id===e?.actorId),o=q.ultrasonicReport()?.occupancy;return{t:v.time,id:e?.actorId,event:e?.status,spawned:e?.spawned,gap:c?.z-v.z,side:c?.x-v.x,sonar:o,mph:v.speed*2.237,impacts:v.impacts,steering:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cruise:document.querySelector('#vision-cruise').getAttribute('aria-pressed')};});trace.push(sample);
  if(sample.event==='complete'||sample.impacts>0)break;await p.waitForTimeout(150);
 }
 console.log(JSON.stringify({seed,traffic,trace,err}));const end=trace.at(-1),actor=trace.filter(v=>v.id===end.id);assert.deepEqual(err,[]);assert.equal(end.event,'complete');assert(actor.some(v=>Math.abs(v.gap)<4&&Math.abs(Math.abs(v.side)-3.7)<.6&&(v.side>0?v.sonar?.right:v.sonar?.left)?.state==='occupied'),'physical adjacent car detected by actual simulated ultrasound');assert.equal(end.impacts,0);await p.screenshot({path:'/private/tmp/ap2-side.png'});await p.close();
}finally{await browser.close();}
