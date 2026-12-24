import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const cdp=await p.context().newCDPSession(p);
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic='+(process.env.SWIM_TRAFFIC||'normal')+'&markings=dashed&laneChange=1&inspect=1&seed='+(process.env.SWIM_SEED||'43')+(process.env.SWIM_FLAGS||''));
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
 if(process.env.SWIM_WEATHER||process.env.SWIM_TIME)await p.evaluate(({weather,time})=>window.__swimQA.visionSetEnvironment({weather,time}),{weather:process.env.SWIM_WEATHER||'dry',time:process.env.SWIM_TIME||'day'});
 await p.locator('#vision-cruise-speed').fill(process.env.SWIM_MPH||'45');await p.locator('#vision-cruise-speed').press('Tab');await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled);await p.locator('#vision-start-ap').click();await p.waitForFunction(()=>Number(document.querySelector('.vision-cluster-speed strong').textContent)>30,{},{timeout:40000});
 if(process.env.SWIM_CPU_THROTTLE)await cdp.send('Emulation.setCPUThrottlingRate',{rate:Number(process.env.SWIM_CPU_THROTTLE)});
 await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:1000});await cdp.send('Profiler.start');
 const report=await p.evaluate(async()=>{
  const cams=[...document.querySelectorAll('#vision-sensors canvas')],counts=Object.fromEntries(cams.map(c=>[c.dataset.sensor,0])),observer=new MutationObserver(events=>{for(const e of events)counts[e.target.dataset.sensor]++;});
  cams.forEach(c=>observer.observe(c,{attributeFilter:['data-capture']}));const start=performance.now(),prior=window.__swimQA?.rendererPerf(),snapshot=window.__swimQA?.snapshot();let prev,frames=[];
  await new Promise(resolve=>{const loop=t=>{if(prev!==undefined)frames.push(t-prev);prev=t;if(t-start<10000)requestAnimationFrame(loop);else resolve();};requestAnimationFrame(loop);});
  observer.disconnect();const elapsed=(performance.now()-start)/1000,end=window.__swimQA?.rendererPerf(),v=window.__swimQA?.snapshot();frames.sort((a,b)=>a-b);
  return {seconds:elapsed,fps:frames.length/elapsed,frameP50:frames[Math.floor(frames.length*.5)],frameP95:frames[Math.floor(frames.length*.95)],cameras:Object.fromEntries(Object.entries(counts).map(([k,v])=>[k,v/elapsed])),renderer:prior&&{...end,draws:end.draws-prior.draws,readbacks:end.readbacks-prior.readbacks,bundles:end.bundles-prior.bundles},distance:v&&v.z-snapshot.z,mph:v?.speed*2.237,impacts:v?.impacts,active:document.querySelector('#vision-engage').getAttribute('aria-pressed')==='true'};
 });
 const {profile}=await cdp.send('Profiler.stop');
 if(process.env.SWIM_PROFILE)fs.writeFileSync(process.env.SWIM_PROFILE,JSON.stringify(profile));
 const nodes=new Map(profile.nodes.map(n=>[n.id,n]));let total=0;const costs=new Map();
 for(let i=0;i<profile.samples.length;i++){const n=nodes.get(profile.samples[i]),dt=profile.timeDeltas[i]/1000;total+=dt;const f=n.callFrame,key=[f.functionName||'(anonymous)',f.url.split('/').pop(),f.lineNumber+1].join(' ');costs.set(key,(costs.get(key)||0)+dt);}
 console.log(JSON.stringify({report,totalMs:total,hotspots:[...costs].sort((a,b)=>b[1]-a[1]).slice(0,25),errors}));
 assert(report.active);assert.deepEqual(errors,[]);assert(Object.values(report.cameras).every(n=>n>0));
}finally{await browser.close()}
