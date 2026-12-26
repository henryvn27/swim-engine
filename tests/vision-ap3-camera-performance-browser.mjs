import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const b=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const p=await b.newPage({viewport:process.env.SWIM_PHONE==='true'?{width:390,height:844}:{width:1280,height:720},isMobile:process.env.SWIM_PHONE==='true',hasTouch:process.env.SWIM_PHONE==='true',...(process.env.SWIM_VIDEO_DIR?{recordVideo:{dir:process.env.SWIM_VIDEO_DIR,size:{width:1280,height:720}}}:{})});const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=3&traffic=normal&inspect=1&seed=43&time='+ (process.env.SWIM_TIME||'day')+'&weather='+ (process.env.SWIM_WEATHER||'dry')+(process.env.SWIM_PERF==='legacy'?'&ap2perf=legacy':''));
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
 await p.evaluate(()=>window.__swimQA.visionPose({z:0,x:3.7,yaw:0}));
 if(process.env.SWIM_CPU){const client=await p.context().newCDPSession(p);await client.send('Emulation.setCPUThrottlingRate',{rate:Number(process.env.SWIM_CPU)});}
 await p.waitForFunction(()=>[...document.querySelectorAll('#vision-sensors canvas')].length===8&&[...document.querySelectorAll('#vision-sensors canvas')].every(x=>Number(x.dataset.capture)>0),{},{timeout:30000});
 await p.locator('#vision-cruise-speed').fill('45');await p.locator('#vision-cruise-speed').press('Tab');await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled);await p.locator('#vision-start-ap').click();
 await p.waitForFunction(()=>Number(document.querySelector('.vision-cluster-speed strong').textContent)>30,{},{timeout:30000});
 const report=await p.evaluate(async()=>{
  const counts={},timestamps=[],canvases=[...document.querySelectorAll('#vision-sensors canvas')];
  const start=performance.now(),startSnapshot=window.__swimQA.snapshot(),startPerf=window.__swimQA.rendererPerf();canvases.forEach(c=>counts[c.dataset.sensor]=0);
  const observer=new MutationObserver(events=>{for(const e of events)counts[e.target.dataset.sensor]++;});canvases.forEach(c=>observer.observe(c,{attributeFilter:['data-capture']}));
  let previous=null;
  await new Promise(resolve=>{const loop=t=>{if(previous!==null)timestamps.push(t-previous);previous=t;if(t-start<8000)requestAnimationFrame(loop);else resolve();};requestAnimationFrame(loop);});
  observer.disconnect();const elapsed=(performance.now()-start)/1e3,t=window.__swimQA.snapshot();const endPerf=window.__swimQA.rendererPerf(),perf={draws:endPerf.draws-startPerf.draws,readbacks:endPerf.readbacks-startPerf.readbacks,bundles:endPerf.bundles-startPerf.bundles,physicalNpcs:endPerf.physicalNpcs,totalNpcs:endPerf.totalNpcs,pixelRatio:endPerf.pixelRatio,lodDistance:endPerf.lodDistance};const sorted=timestamps.toSorted((a,b)=>a-b);return {perf,elapsed,frames:timestamps.length,medianMs:sorted[Math.floor(sorted.length*.5)],p95Ms:sorted[Math.floor(sorted.length*.95)],updates:Object.fromEntries(Object.entries(counts).map(([k,v])=>[k,v/elapsed])),distance:t.z-startSnapshot.z,mph:t.speed*2.237,impacts:t.impacts,active:document.querySelector('#vision-engage').getAttribute('aria-pressed'),ids:window.__swimQA.visionCameraBundle().frames.map(f=>f.id)};
 });
 console.log(JSON.stringify({variant:process.env.SWIM_PERF||"optimized",phone:process.env.SWIM_PHONE==='true',cpu:Number(process.env.SWIM_CPU||1),time:process.env.SWIM_TIME||'day',weather:process.env.SWIM_WEATHER||'dry',report,errors}));assert.deepEqual(errors,[]);assert.equal(Object.keys(report.updates).length,8);assert(Object.values(report.updates).every(x=>x>0));assert.deepEqual(report.ids.sort(),['front-main','front-narrow','front-wide']);assert(report.distance>30);assert.equal(report.impacts,0);assert.equal(report.active,'true');
 await p.screenshot({path:process.env.SWIM_SCREENSHOT||'/private/tmp/swim-ap3-eight-driving.png'});await p.close();
}finally{await b.close();}
