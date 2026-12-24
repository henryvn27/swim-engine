import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const b=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 for(const mobile of [false,true]){
  const p=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:720},isMobile:mobile,hasTouch:mobile});const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=3&traffic=empty&inspect=1&seed=43');
  await p.locator('#vision-drive-inputs').waitFor({timeout:90000});await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled,{},{timeout:15000});await p.locator('#vision-start-ap').click();
  await p.waitForFunction(()=>window.__swimQA.snapshot().speed>8,{},{timeout:15000});
  await p.locator('#vision-nav-map-open').click();
  const pin=p.getByRole('button',{name:'Destination: East freeway',exact:true});await pin.focus();
  const read=()=>p.evaluate(()=>({label:document.activeElement?.getAttribute('aria-label'),dialog:document.querySelector('#vision-nav-map-dialog').open,t:window.__swimQA.snapshot().time,z:window.__swimQA.snapshot().z,as:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cc:document.querySelector('#vision-cruise').getAttribute('aria-pressed'),command:window.__swimQA.visionCommand()}));
  const before=await read();await p.waitForFunction(t=>window.__swimQA.snapshot().time>t+2.4,before.t,{timeout:10000});
  const after=await read();assert(after.z>before.z+10);assert.equal(after.label,'Destination: East freeway');
  await p.keyboard.press('Enter');assert.equal(await p.locator('#vision-nav-map-end').inputValue(),'east-through');
  await p.keyboard.press('Escape');assert(!(await read()).dialog);assert.equal(await p.evaluate(()=>document.activeElement?.id),'vision-nav-map-open');
  await p.locator('#vision-nav-map-open').click();
  await p.evaluate(()=>window.__swimQA.visionCameraPause());
  await p.waitForFunction(()=>document.querySelector('#vision-engage').getAttribute('aria-pressed')==='false'&&!document.querySelector('#vision-nav-map-dialog').open,{},{timeout:8000});
  const loss=await read();
  // A real keyboard or touch brake must now reach the game immediately.
  if(mobile){
   const brake=p.locator('[data-input="brake"]:visible').first();const box=await brake.boundingBox();assert(box);
   const c=await p.context().newCDPSession(p);await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
   await p.waitForFunction(()=>window.__swimQA.visionCommand().brake>.9,{},{timeout:3000});await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{await p.keyboard.down('s');await p.waitForFunction(()=>window.__swimQA.visionCommand().brake>.9,{},{timeout:3000});await p.keyboard.up('s');}
  await p.locator('#vision-nav-map-open').click();assert.match(await p.locator('#vision-nav-map-drive-status').textContent(),/paused/);
  const frozen=await read();await p.waitForTimeout(1300);const still=await read();assert.equal(still.t,frozen.t);assert.equal(still.z,frozen.z);
  await p.locator('#vision-nav-map-close').click();await p.waitForFunction(t=>window.__swimQA.snapshot().time>t+.2,still.t,{timeout:4000});
  assert.deepEqual(errors,[]);console.log(JSON.stringify({mobile,before,after,loss,frozen,still,errors}));await p.close();
 }
}finally{await b.close();}
