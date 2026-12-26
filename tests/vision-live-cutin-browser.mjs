import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright-core';
const engine=process.env.SWIM_ENGINE||'chromium';
const browser=await {chromium,webkit}[engine].launch({headless:true,executablePath:process.env.SWIM_BROWSER,...engine==='chromium'?{args:['--use-angle=metal']}:{}}); 
try{
 const seed=process.env.SWIM_SEED||'43', traffic=process.env.SWIM_TRAFFIC||'normal';
 const p=await browser.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_VIDEO_DIR?{recordVideo:{dir:process.env.SWIM_VIDEO_DIR,size:{width:1280,height:720}}}:{})});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&markings=dashed&laneChange=1&seed='+seed+'&traffic='+traffic+'&inspect=1'+(process.env.SWIM_AP?'&ap='+process.env.SWIM_AP:''));
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
 await p.locator('#vision-cruise-speed').fill('45');await p.locator('#vision-cruise-speed').press('Tab');
 await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled,{},{timeout:30000});
 await p.locator('#vision-start-ap').click();
 await p.waitForFunction(()=>Number(document.querySelector('#vision-shelf .vision-cluster-speed strong').textContent)>30,{},{timeout:30000});
 const initial=await p.evaluate(()=>window.__swimQA.snapshot().traffic.map(c=>c.id));
 await p.locator('#vision-scenario-button').click();
 await p.locator('[data-scenario=cutin]').click();
 const trace=[];
 for(let i=0;i<140;i++){
  const sample=await p.evaluate(()=>{const s=window.__swimQA.snapshot(),e=window.__swimQA.visionEvent();const c=s.traffic.find(v=>v.id===e?.actorId);const association=window.__swimQA.radarReport()?.association;const radar={status:association?.status,lead:association?.lead&&{rangeM:association.lead.rangeM,rangeRateMps:association.lead.rangeRateMps}};const command=window.__swimQA.visionCommand();return{t:s.time,status:e?.status,id:e?.actorId,spawned:e?.spawned,initialSide:e?.initialSide,x:c?.x,ego:s.x,gap:c?.z-s.z,bumperGap:c?.z-s.z-(c?.length+4.7)/2,radar,brake:command?.brake,steering:document.querySelector('#vision-engage')?.getAttribute('aria-pressed'),mph:s.speed*2.237,impacts:s.impacts,lane:c?.lane,target:e?.targetLane,ui:document.querySelector('#vision-event-status').textContent}});
  trace.push(sample);if(sample.status==='complete'&&trace.filter(s=>s.status==='complete').length>=15)break;await p.waitForTimeout(100);
 }
 const end=trace.at(-1),actor=trace.filter(s=>s.id===end.id);console.log(JSON.stringify({seed,traffic,initial,end,actor,errors}));
 assert.deepEqual(errors,[]);assert.equal(end.status,'complete');assert(actor.some(s=>s.initialSide>2.5),'actor was physically adjacent when the maneuver was requested');assert(actor.some(s=>Math.abs(s.x-s.ego)>.65),'observed actual lateral motion in the camera/physics loop');assert(Math.abs(end.x-end.ego)<1.1&&end.gap>4,'actual actor ahead in player lane');assert.equal(end.impacts,0);
 const close=actor.filter(s=>Math.abs(s.x-s.ego)<1.8&&s.bumperGap>0&&s.bumperGap<18);
 assert(close.length,'cut-in creates a genuinely short actual bumper gap, not a comfortable merge');
 assert(actor.some(s=>s.radar?.status==='tracked'&&s.radar.lead?.rangeM<25),'real radar/camera association tracks a nearby target');
 assert(actor.some(s=>s.brake>.03||s.mph<actor[0].mph-2),'cruise reacts to the challenge');
 assert.equal(end.steering,'true','Autosteer remains engaged through the cut-in');
 await p.waitForTimeout(1500);await p.close();
}finally{await browser.close()}
