import assert from 'node:assert/strict';import{chromium}from'playwright-core';
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});try{
 const p=await browser.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_VIDEO_DIR?{recordVideo:{dir:process.env.SWIM_VIDEO_DIR,size:{width:1280,height:720}}}:{})}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic=empty&markings=dashed&laneChange=1&inspect=1&seed=43');await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
 await p.locator('#vision-scenario-button').click();await p.locator('[data-scenario=parking]').click();await p.locator('#vision-parking-shelf').waitFor();await p.waitForFunction(()=>window.__swimQA.ultrasonicReport()?.packet?.sensors?.length===12,{},{timeout:30000});
 const trace=[];
 for(const direction of ['forward','reverse']){
  const button=p.locator('[data-summon='+direction+']'),r=await button.boundingBox();await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.mouse.down();
  let done=false;
  for(let i=0;i<150;i++){
   const s=await p.evaluate(()=>{const q=window.__swimQA,v=q.snapshot(),s=q.summonReport();return {t:v.time,z:v.z,mph:v.speed*2.237,reverse:v.reverse,route:v.route,impacts:v.impacts,state:s?.state,range:s?.range,cameraStop:s?.cameraStop,camera:q.summonCameraObservation(),ui:document.querySelector('#vision-parking-status').textContent};});trace.push({...s,direction});
   if(s.state==='obstacle'&&s.mph<.3){done=true;break;}await p.waitForTimeout(100);
  }
  await p.mouse.up();assert(done,direction+' stop not verified');await p.waitForTimeout(350);
 }
 console.log(JSON.stringify({trace,errors}));assert.deepEqual(errors,[]);assert(trace.every(s=>s.route==='parking'&&s.impacts===0));assert(trace.some(s=>s.direction==='forward'&&s.z>1));assert(trace.some(s=>s.direction==='reverse'&&s.reverse&&s.z< -1));assert(Math.max(...trace.map(s=>s.mph))<3.5);
 await p.screenshot({path:'/private/tmp/ap2-summon.png'});await p.close();
}finally{await browser.close();}
