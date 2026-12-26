import assert from 'node:assert/strict';import fs from 'node:fs/promises';import{chromium}from'playwright-core';
const b=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const p=await b.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_VIDEO_DIR?{recordVideo:{dir:process.env.SWIM_VIDEO_DIR,size:{width:1280,height:720}}}:{})}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap='+(process.env.SWIM_AP||'2')+'&traffic=lead&leadSpeed=30&markings=dashed&laneChange=1&inspect=1&seed=43');await p.locator('#vision-drive-inputs').waitFor({timeout:90000});await p.locator('#vision-cruise-speed').fill('45');await p.locator('#vision-cruise-speed').press('Tab');await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled);await p.locator('#vision-start-ap').click();
 const trace=[];
 for(let i=0;i<100;i++){
  const s=await p.evaluate(()=>{const q=window.__swimQA,v=q.snapshot();return{z:v.z,mph:v.speed*2.237,impacts:v.impacts,track:q.frontTrackObservations(),radar:q.radarReport()?.association?.status};});trace.push(s);
  if(s.track?.some(x=>x.camera==='front-main')&&s.mph>15){await p.locator('#vision-sensors figure[data-camera=front-main]').click();await p.waitForTimeout(1200);if(process.env.SWIM_RAW_CAPTURE){const capture=await p.evaluate(()=>{const q=window.__swimQA,f=q.visionCameraBundle()?.frames?.find(f=>f.id==='front-main');return{frame:f?{...f,rgba:Array.from(f.rgba)}:null,association:q.radarReport()?.association,observations:q.frontTrackObservations(),ego:q.egoSensor(),snapshotTime:q.snapshot().time};});await fs.writeFile(process.env.SWIM_RAW_CAPTURE,JSON.stringify(capture));}await p.screenshot({path:'/private/tmp/ap2-front-lead-annotation.png'});await p.locator('#vision-sensors figure[data-camera=chase]').click();break;}await p.waitForTimeout(150);
 }
 console.log(JSON.stringify({trace,errors}));assert(trace.some(v=>v.track?.some(x=>x.camera==='front-main')),'No actual RGB-supported lead overlay');assert(trace.every(v=>v.impacts===0));assert.deepEqual(errors,[]);
 if(process.env.SWIM_FRONT_ONLY!=='true'){
 await p.locator('#vision-scenario-button').click();await p.locator('[data-scenario=parking]').click();await p.locator('#vision-parking-shelf').waitFor();await p.waitForTimeout(700);await p.locator('#vision-sensors figure[data-camera=rear]').click();
 const r=await p.locator('[data-summon=reverse]').boundingBox();await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.mouse.down();
 const rear=[];for(let i=0;i<100;i++){
  const v=await p.evaluate(()=>{const q=window.__swimQA,v=q.snapshot(),f=q.summonCameraFrame(),s=q.summonReport();return{z:v.z,mph:v.speed*2.237,impact:v.impacts,state:s?.state,range:s?.range,cameraStop:s?.cameraStop,observation:q.summonCameraObservation(),frame:f?{...f,rgba:Array.from(f.rgba)}:null,packet:q.ultrasonicReport()?.packet};});
  if(v.frame&&v.range!=null&&i%3===0)rear.push(v);if(v.state==='obstacle'&&v.mph<.3)break;await p.waitForTimeout(160);
 }
 await p.mouse.up();await fs.writeFile('/private/tmp/swim-ap2-rear-summon-debug.json',JSON.stringify(rear));console.log(JSON.stringify({rear:rear.map(({frame,packet,...s})=>s),errors}));await p.screenshot({path:'/private/tmp/ap2-rear-summon-annotation.png'});}
 await p.close();
}finally{await b.close()}
