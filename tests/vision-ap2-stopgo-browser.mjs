import assert from 'node:assert/strict';import {chromium} from 'playwright-core';
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const seed=process.env.SWIM_SEED||'43',traffic=process.env.SWIM_TRAFFIC||'normal',p=await browser.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_VIDEO_DIR?{recordVideo:{dir:process.env.SWIM_VIDEO_DIR,size:{width:1280,height:720}}}:{})});const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic='+traffic+'&markings=dashed&laneChange=1&inspect=1&seed='+seed);
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});await p.locator('#vision-cruise-speed').fill('45');await p.locator('#vision-cruise-speed').press('Tab');await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled);await p.locator('#vision-start-ap').click();await p.waitForFunction(()=>Number(document.querySelector('.vision-cluster-speed strong').textContent)>30,{},{timeout:30000});
 await p.locator('#vision-scenario-button').click();await p.locator('[data-scenario=stopgo]').click();
 const trace=[];
 for(let i=0;i<220;i++){
  const s=await p.evaluate(()=>{const q=window.__swimQA,v=q.snapshot(),e=q.visionEvent(),c=v.traffic.find(t=>t.id===e?.actorId);return{t:v.time,id:e?.actorId,event:e?.status,stop:e?.stoppedAt,resume:e?.resumeAt,leadMph:c?.speed*2.237,gap:c?.z-v.z,mph:v.speed*2.237,impact:v.impacts,steering:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cruise:document.querySelector('#vision-cruise').getAttribute('aria-pressed'),status:document.querySelector('#vision-status').textContent};});trace.push(s);
  if(s.event==='complete'&&s.mph>3||s.impact>0)break;await p.waitForTimeout(150);
 }
 console.log(JSON.stringify({seed,traffic,trace,errors}));assert.deepEqual(errors,[]);const last=trace.at(-1),actor=trace.filter(s=>s.id===last.id);assert.equal(last.event,'complete');assert(actor.some(s=>s.leadMph<.8)&&actor.some(s=>s.resume>=0&&s.leadMph>6),'actual stopped lead resumed');assert(actor.some(s=>s.mph<1),'ego stopped behind lead');assert(last.mph>3,'ego resumed');assert.equal(last.impact,0);assert.equal(last.cruise,'true');
 await p.screenshot({path:'/private/tmp/ap2-stopgo.png'});await p.close();
}finally{await browser.close();}
