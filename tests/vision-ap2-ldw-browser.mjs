import assert from 'node:assert/strict';import fs from 'node:fs';import{chromium}from'playwright-core';
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});try{
 const p=await browser.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_VIDEO_DIR?{recordVideo:{dir:process.env.SWIM_VIDEO_DIR,size:{width:1280,height:720}}}:{})}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic=empty&markings=dashed&laneChange=1&inspect=1&seed=43');
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});await p.waitForFunction(()=>window.__swimQA.visionEvidence()?.status==='visible',{},{timeout:30000});
 await p.keyboard.down('w');await p.waitForFunction(()=>Number(document.querySelector('.vision-cluster-speed strong').textContent)>30,{},{timeout:30000});
 await p.keyboard.up('w');await p.keyboard.down('d');const trace=[];
 for(let i=0;i<20;i++){
  const s=await p.evaluate(()=>{const q=window.__swimQA,v=q.snapshot(),r=q.safetyReport(),a=q.visionEvidence(),c=q.visionCommand();return{t:v.time,x:v.x,yaw:v.yaw,mph:v.speed*2.237,impact:v.impacts,offset:a?.lane?.offsetNormalized,partial:a?.lane?.partial,partialSide:a?.lane?.partialSide,confidence:a?.lane?.confidence,heading:a?.lane?.headingNormalized,source:a?.sourceTime,ldw:r?.departure,brake:c.brake,steering:c.steer,status:document.querySelector('#vision-status').textContent,assist:document.querySelector('#vision-engage').getAttribute('aria-pressed')};});trace.push(s);
  if(s.ldw||Math.abs(s.x)>1.75)break;await p.waitForTimeout(55);
 }
 await p.keyboard.up('d');await p.waitForTimeout(120);await p.keyboard.down('s');await p.waitForTimeout(400);await p.keyboard.up('s');console.log(JSON.stringify({trace,errors}));if(process.env.SWIM_OUT){fs.mkdirSync(process.env.SWIM_OUT,{recursive:true});fs.writeFileSync(process.env.SWIM_OUT+'/trace.json',JSON.stringify({trace,errors}));await p.screenshot({path:process.env.SWIM_OUT+'/final.png'});}assert.deepEqual(errors,[]);assert(trace.some(s=>s.ldw&&s.assist==='false'&&s.steering!==0),'actual lane departure warning, no automatic steering');assert.equal(trace.at(-1).impact,0);await p.close();
}finally{await browser.close()}
