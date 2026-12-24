import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {chromium,devices} from 'playwright-core';
const url=process.env.SWIM_URL||'http://127.0.0.1:4178/games/swim/';
const b=await chromium.launch({executablePath:'/Applications/Ardia.app/Contents/MacOS/Ardia',args:['--use-angle=metal'],env:{...process.env,ARDIA_DATA_DIR:mkdtempSync('/tmp/swim-startup-ardia-')}});
let failures=0;
try{
 for(const mode of ['mobile','background-fault','starter-fault','player-fault']){
 const c=await b.newContext(mode==='mobile'?{...devices['Pixel 7 landscape'],deviceScaleFactor:1}:{viewport:{width:1200,height:800}});
 const p=await c.newPage();
 try{
  await p.addInitScript(()=>{new MutationObserver(()=>{if(!window.swimReady && document.body?.classList.contains('ready'))window.swimReady=performance.now()}).observe(document,{attributes:true,subtree:true,attributeFilter:['class']})});
  if(mode==='background-fault')await p.route('**/*ambulance*.glb',r=>r.abort());
  if(mode==='starter-fault')await p.route('**/packed-model3-surface-lamps-reviewed-*.glb',r=>r.abort());
  if(mode==='player-fault')await p.route('**/packed-porsche-*.glb',r=>r.abort());
  if(mode==='mobile'&&process.env.THROTTLE==='1'){
    const n=await c.newCDPSession(p);await n.send('Network.enable');await n.send('Network.emulateNetworkConditions',{offline:false,latency:60,downloadThroughput:12e6/8,uploadThroughput:4e6/8});
  }
  const response=await p.goto(url+'?seed=62',{waitUntil:'domcontentloaded'});assert.equal(response.status(),200);
  if(mode==='player-fault'){await p.locator('#loading-retry').waitFor({timeout:18000});assert.match(await p.locator('#loading-status').textContent(),/Player car failed/);console.log(mode,'explicit retry retained');continue;}
  await p.waitForFunction(()=>document.body.classList.contains('ready')||!document.querySelector('#loading-retry').hidden,null,{timeout:40000});
  assert(await p.locator('body.ready').count(),mode+': '+await p.locator('#loading-status').textContent());
  const stats=await p.evaluate(()=>({ms:Math.round(window.swimReady),bytes:performance.getEntriesByType('resource').filter(e=>e.responseEnd<=window.swimReady).reduce((n,e)=>n+e.transferSize,0),assets:performance.getEntriesByType('resource').filter(e=>e.responseEnd<=window.swimReady&&e.name.endsWith('.glb')).map(e=>e.name.split('/').pop()),traffic:document.querySelector('canvas').dataset.visibleTraffic}));
  console.log(mode,JSON.stringify(stats));
  if(mode==='mobile')assert(stats.bytes<13e6,'startup exceeded 13 MB');
  assert(stats.traffic?.includes('suv'),'starter car of this lane did not render');
  await p.keyboard.down('w');await p.waitForFunction(()=>+document.querySelector('#speed').textContent>8);await p.keyboard.up('w');
 }catch(e){failures++;console.error(mode,e.message)}finally{await c.close()}
 }
}finally{await b.close()}
if(failures)process.exitCode=1;
