import assert from 'node:assert/strict';import fs from 'node:fs';import {chromium,webkit} from 'playwright-core';
const out=process.env.SWIM_OUT||'/tmp/swim-ap3-map-browser';fs.mkdirSync(out,{recursive:true});
const engine=process.env.SWIM_WEBKIT==='true'?webkit:chromium;
const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']}:{} )});
try{
 for(const [name,width,height,mobile] of [['desktop',1280,720,false],['phone',390,844,true],['landscape',844,390,true],['small-phone',320,568,true]]){
  const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=3&traffic=normal&inspect=1&seed=43');
  await p.locator('#vision-nav-map-open').waitFor({timeout:90000});await p.waitForFunction(()=>document.querySelector('#vision-nav-minimap .nav-map-location [visibility="visible"]'),{},{timeout:15000});
  await p.screenshot({path:out+'/'+name+'-mini.png'});
  await p.locator('#vision-nav-map-open').click();assert(await p.locator('#vision-nav-map-dialog').isVisible());
  const b=await p.locator('#vision-nav-map-dialog').boundingBox();assert(b.x>=0&&b.y>=0&&b.x+b.width<=width+1&&b.y+b.height<=height+1,name+' dialog clipped');
  await p.locator('#vision-nav-map-mode-start').click();
  await p.getByRole('button',{name:'Start: East freeway',exact:true}).click();
  assert.equal(await p.locator('#vision-nav-map-start').inputValue(),'east-start');
  await p.getByRole('button',{name:'Destination: Connector',exact:true}).click();
  assert(await p.locator('#vision-nav-map-apply').isDisabled());assert.match(await p.locator('#vision-nav-map-summary').textContent(),/No forward route/);
  await p.getByRole('button',{name:'Destination: Downtown',exact:true}).click();assert(await p.locator('#vision-nav-map-apply').isEnabled());
  await p.screenshot({path:out+'/'+name+'-expanded.png'});
  const before=await p.evaluate(()=>window.__swimQA.snapshot().z);
  assert(before<10,'choosing draft start never teleports before confirmation');
  await p.locator('#vision-nav-map-apply').click();await p.waitForFunction(()=>Math.abs(window.__swimQA.snapshot().z-900)<2,{},{timeout:10000});
  const spawn=await p.evaluate(()=>{const v=window.__swimQA.snapshot();return {z:v.z,x:v.x,speed:v.speed,traffic:v.traffic.length,as:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cc:document.querySelector('#vision-cruise').getAttribute('aria-pressed')};});
  assert(Math.abs(spawn.x-22.4)<.1&&spawn.speed<.01&&spawn.traffic>10&&spawn.as==='false'&&spawn.cc==='false');
  assert.equal(await p.locator('#vision-nav-destination').inputValue(),'downtown');assert(!(await p.locator('#vision-nav-map-dialog').isVisible()));
  await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled,{},{timeout:15000});
  await p.locator('#vision-nav-map-open').click();await p.locator('#vision-nav-map-close').click();assert(!(await p.locator('#vision-nav-map-dialog').isVisible()));
  if(name==='desktop'){
   await p.locator('#vision-start-ap').click();
   assert.equal(await p.locator('#vision-nav-enable').textContent(),'Start navigation');
   await p.locator('#vision-nav-map-open').click();
   assert.equal(await p.locator('#vision-nav-map-apply').textContent(),'Set route & navigate');
   await p.locator('#vision-nav-map-apply').click();
   assert.equal(await p.locator('#vision-nav-enable').getAttribute('aria-pressed'),'true');
   assert.equal(await p.evaluate(()=>window.__swimQA.laneChange().signal),null,'explicit navigation activation does not auto-confirm any lane change');
   await p.waitForFunction(()=>window.__swimQA.snapshot().z>905,{},{timeout:15000});
   // A destination-only change must not restart or silently disengage.
   await p.locator('#vision-nav-map-open').click();
   await p.getByRole('button',{name:'Destination: East freeway',exact:true}).click();
   assert.equal(await p.locator('#vision-nav-map-apply').textContent(),'Set destination');
   await p.locator('#vision-nav-map-apply').click();
   const v=await p.evaluate(()=>({z:window.__swimQA.snapshot().z,as:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cc:document.querySelector('#vision-cruise').getAttribute('aria-pressed')}));
   assert(v.z>905&&v.as==='true'&&v.cc==='true');
   assert.equal(await p.locator('#vision-nav-destination').inputValue(),'east-through');
   await p.screenshot({path:out+'/'+name+'-rerouted.png'});
  }
  assert.deepEqual(errors,[]);console.log(JSON.stringify({name,spawn,dialog:b,errors}));await p.close();
 }
}finally{await browser.close();}
