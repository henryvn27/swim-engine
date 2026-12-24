import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium,webkit} from 'playwright-core';
import {DailyAttempt,dailySeed,dailyChallenge} from '../src/daily-swim.js';
import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
const engine=process.argv[2]??'chromium';
const base=process.env.SWIM_URL??'http://127.0.0.1:4516/';
const evidence=process.env.SWIM_EVIDENCE??'/private/tmp/swim-daily-polish-evidence';
await mkdir(evidence,{recursive:true});
const browser=await {chromium,webkit}[engine].launch({headless:true,executablePath:process.env.SWIM_BROWSER,...engine==='chromium'?{args:['--use-angle=metal']}:{ }});
const day='2026-12-22';
const record=async()=>{
 await initRigidPhysics();
 const sim=new RigidSimulation(dailySeed(day),'porsche'),attempt=new DailyAttempt(day);
 for(let i=0;i<420&&!attempt.complete;i++){sim.step({throttle:.85});attempt.step(sim.snapshot());}
 sim.car.dispose();
 return {key:day,challenge:dailyChallenge(day).name,best:attempt.best,frames:attempt.frames};
};
const monitor=p=>{const errors=[];p.on('pageerror',e=>errors.push(String(e)));return errors;};
async function enter(options,{rate=1,seedRecord=null,inspect=false}={}){
 const context=await browser.newContext(options);
 await context.addInitScript(({rate,seedRecord})=>{
  const now=performance.now.bind(performance),baseTime=now(),frame=window.requestAnimationFrame.bind(window);
  if(rate!==1){
   const scale=t=>baseTime+(t-baseTime)*rate;
   Object.defineProperty(performance,'now',{value:()=>scale(now())});
   window.requestAnimationFrame=cb=>frame(t=>cb(scale(t)));
  }
  if(seedRecord){
   localStorage.setItem('swim.daily.v1',JSON.stringify(seedRecord));
   localStorage.setItem('swim.daily.ghost.v1','off'); // An old preference must not hide the ghost.
  }
 },{rate,seedRecord});
 const p=await context.newPage(),errors=monitor(p),ghostLoads=[];
 p.on('response',r=>{if(/daily-ghost-porsche.*\.glb$/.test(r.url()))ghostLoads.push(r.status());});
 await p.clock.setFixedTime(new Date(day+'T16:00:00Z'));
 await p.goto(base+'?challenge=daily'+(inspect?'&inspect=1':''));
 await p.locator('body.ready').waitFor({timeout:65000});
 assert.match(await p.locator('#daily-conditions').textContent(),/90 sec or first crash/);
 return {context,p,errors,ghostLoads};
}
try{
 if(process.env.SWIM_GHOST_ONLY!=='1'&&process.env.SWIM_TOUCH_ONLY!=='1'){
 const desktop=await enter({viewport:{width:1280,height:760}},{rate:3});
 const {p}=desktop;
 await p.locator('#home-play').click();
 await p.keyboard.down('w');await p.waitForFunction(speedAt=>Number(document.querySelector('#speed').textContent)>speedAt,19);await p.keyboard.up('w');
 await p.keyboard.down('s');await p.waitForFunction(()=>Number(document.querySelector('#speed').textContent)<2);await p.keyboard.up('s');
 assert.equal(await p.locator('#panel').isVisible(),false);
 await p.locator('#desc').filter({hasText:'Time’s up'}).waitFor({timeout:110000});
 const timed=await p.evaluate(()=>JSON.parse(localStorage.getItem('swim.daily.v1')));
 assert.equal(timed?.frames?.at(-1)[0],90);
 assert.equal(timed.endReason,'time');
 assert.ok(timed.best>0);
 assert.deepEqual(desktop.ghostLoads,[]);
 await p.screenshot({path:evidence+'/'+engine+'-timeout.png'});
 await p.getByRole('button',{name:'Try again'}).click();
 assert.equal(await p.locator('#daily-clock').textContent(),'1:30');
 await p.keyboard.down('w');await p.keyboard.down('d');
 await p.locator('#desc').filter({hasText:'Crashed'}).waitFor({timeout:26000});
 await p.keyboard.up('w');await p.keyboard.up('d');
 const crashCopy=await p.locator('#title').textContent();
 assert.match(crashCopy,/\bpoints/);
 assert.equal(await p.locator('#daily-hud').isVisible(),false);
 await p.screenshot({path:evidence+'/'+engine+'-crash.png'});
 assert.deepEqual(desktop.errors,[]);
 await desktop.context.close();
 }
 if(process.env.SWIM_GHOST_PROOF==='1'||process.env.SWIM_GHOST_ONLY==='1'){
  const seeded=await record();assert.ok(seeded.frames.length>=50);
  const ghost=await enter({viewport:{width:1280,height:760}},{seedRecord:seeded,inspect:true});
  const g=ghost.p;
  assert.equal(await g.locator('#daily-ghost-toggle').count(),0);
  await g.locator('#home-play').click();
  await g.keyboard.down('w');await g.waitForFunction(speedAt=>Number(document.querySelector('#speed').textContent)>speedAt,13);await g.keyboard.up('w');
  await g.waitForFunction(()=>JSON.parse(document.querySelector('#world').dataset.dailyGhost??'{}').visible);
  const trace=await g.evaluate(async()=>{
   const canvas=document.querySelector('#world'),samples=[];
   for(let i=0;i<28;i++){await new Promise(requestAnimationFrame);samples.push(JSON.parse(canvas.dataset.dailyGhost));}
   return samples.filter(a=>a.visible);
  });
  assert(trace.length>=12);
  let betweenSteps=0,reverse=0;for(let i=1;i<trace.length;i++){
   if(trace[i].runTime===trace[i-1].runTime&&trace[i].pose.z>trace[i-1].pose.z+1e-7)betweenSteps++;
   if(trace[i].pose.z<trace[i-1].pose.z-1e-5)reverse++;
  }
  assert.equal(reverse,0);
  assert(trace.every(s=>s.time<=s.runTime+.00001&&s.runTime-s.time<=1/60+.00001));
  assert(ghost.ghostLoads.some(n=>n===200));
  await g.screenshot({path:evidence+'/'+engine+'-ghost-motion.png'});
  console.log(JSON.stringify({engine,visualFrames:trace.length,betweenSteps,reverse,modelLoaded:ghost.ghostLoads}));
  assert.deepEqual(ghost.errors,[]);await ghost.context.close();
 }
 if(process.env.SWIM_GHOST_ONLY!=='1'){
 const touch=await enter({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 await touch.p.locator('#home-play').tap();
 const gas=touch.p.locator('#touch [data-input=throttle]');
 await gas.dispatchEvent('pointerdown',{pointerId:1,pointerType:'touch'});
 await touch.p.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>3);
 await gas.dispatchEvent('pointerup',{pointerId:1,pointerType:'touch'});
 await touch.p.keyboard.press('Escape');
 assert(await touch.p.locator('#pause-menu').isVisible());
 if(engine==='chromium'){
  await touch.p.locator('#pause-resume').tap();
  const gasBox=await gas.boundingBox(),steerBox=await touch.p.locator('#touch [data-input=right]').boundingBox();
  const cdp=await touch.context.newCDPSession(touch.p);
  const point=(b,id)=>({x:b.x+b.width/2,y:b.y+b.height/2,id});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(gasBox,0),point(steerBox,1)]});
  await touch.p.locator('#desc').filter({hasText:'Crashed'}).waitFor({timeout:38000});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await touch.p.screenshot({path:evidence+'/'+engine+'-touch-crash.png'});
 }
 assert.deepEqual(touch.errors,[]);await touch.context.close();
 console.log(engine,'90s exact, real crash result, one-click retry, touch controls and pause PASS');
 }
}finally{await browser.close();}
