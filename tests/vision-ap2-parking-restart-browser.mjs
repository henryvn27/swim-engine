import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const b=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
const base=process.env.SWIM_URL||'http://127.0.0.1:4359/fsd.html';
try {
 for(const method of ['keyboard','pause','summon']){
  const p=await b.newPage({viewport:{width:1280,height:720}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base+'?vision=1&ap=2');await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
  await p.locator('#vision-scenario-button').click();await p.locator('[data-scenario=parking]').click();await p.locator('#vision-parking-shelf').waitFor();
  const read=()=>p.evaluate(()=>({status:document.querySelector('#vision-parking-status').textContent,speed:Number(document.querySelector('#vision-parking-speed').textContent),button:document.querySelector('#vision-autopark-start').textContent,evidence:document.querySelector('#vision-parking-evidence').textContent,seed:document.body.dataset.seed,gas:Number(document.querySelector('#vision-input-gas').getAttribute('aria-valuenow')),brake:Number(document.querySelector('#vision-input-brake').getAttribute('aria-valuenow')),summon:[...document.querySelectorAll('[data-summon]')].map(e=>e.getAttribute('aria-pressed')),overlay:!document.querySelector('#vision-parking-plan-overlay').hasAttribute('hidden'),paused:!document.querySelector('#pause-menu').hidden}));
  if(method==='summon'){
   const r=await p.locator('[data-summon=forward]').boundingBox();await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.mouse.down();
  }else{
   await p.locator('[data-park-mode=parallel]').click();await p.locator('#vision-autopark-start').click();
   await p.waitForFunction(()=>['Space confirmed · positioning','Preparing to reverse','Reversing into space','Straightening'].includes(document.querySelector('#vision-parking-status').textContent),{},{timeout:60000});
  }
  await p.waitForFunction(()=>Number(document.querySelector('#vision-parking-speed').textContent)>0,{},{timeout:30000});
  const before=await read();if(method==='pause'){await p.locator('#pause').click();await p.locator('#pause-restart').click();}else await p.keyboard.press('r');
  const after=[];for(let i=0;i<12;i++){await p.waitForTimeout(200);after.push(await read());}
  if(method==='summon')await p.mouse.up();console.log(JSON.stringify({method,before,after,errors}));
  assert.notEqual(before.seed,after[0].seed,'restart physically resets run');assert.deepEqual(errors,[]);
  assert(after.every(s=>s.status==='Ready'&&s.speed===0&&s.gas===0&&s.summon.every(v=>v==='false')&&!s.overlay&&!s.paused),'restart with no new input must remain stationary and relinquish old parking authority');
  if(method!=='summon')assert(after.every(s=>s.button==='Find space & park'));
  // A restart is not a permanent disable: a fresh explicit request moves.
  if(method==='summon'){
   const r=await p.locator('[data-summon=forward]').boundingBox();await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.mouse.down();
  }else await p.locator('#vision-autopark-start').click();
  await p.waitForFunction(()=>Number(document.querySelector('#vision-parking-speed').textContent)>0,{},{timeout:30000});
  if(method==='summon')await p.mouse.up();
  console.log(JSON.stringify({method,freshRequest:await read()}));
  await p.close();
 }
 for(const ap of [1,2]){
  const p=await b.newPage({viewport:{width:1280,height:720}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base+'?vision=1&ap='+ap);await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
  await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled,{},{timeout:30000});
  await p.locator('#vision-start-ap').click();await p.waitForFunction(()=>Number(document.querySelector('#vision-cluster-speed').textContent)>5,{},{timeout:30000});
  const seed=await p.locator('body').getAttribute('data-seed');await p.keyboard.press('r');await p.waitForTimeout(1000);
  assert.notEqual(await p.locator('body').getAttribute('data-seed'),seed);assert.equal(await p.locator('#vision-engage').getAttribute('aria-pressed'),'false');assert.equal(await p.locator('#vision-cruise').getAttribute('aria-pressed'),'false');assert.equal(await p.locator('#vision-cluster-speed').textContent(),'0');assert.equal(await p.locator('#vision-input-gas').getAttribute('aria-valuenow'),'0');assert.deepEqual(errors,[]);
  console.log(JSON.stringify({ap,roadRestart:true,errors}));await p.close();
 }
}finally{await b.close()}
