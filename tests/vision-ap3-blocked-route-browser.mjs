// Real physical simulated traffic blocks the requested route at first.
// QA state is for initial world fixture and outcome measurement only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright-core';
const out=process.env.SWIM_OUT||'/tmp/swim-ap3-blocked-route';fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const p=await b.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_RECORD==='true'?{recordVideo:{dir:out+'/video',size:{width:1280,height:720}}}:{})}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:4333/fsd.html?vision=1&ap=3&traffic=empty&inspect=1&seed=43');
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
 await p.evaluate(()=>window.__swimQA.visionPose({z:850,x:22.4,yaw:0}));
 await p.waitForFunction(()=>window.__swimQA.visionEvidence()?.status==='visible',{},{timeout:15000});
 await p.locator('#vision-cruise-speed').fill('40');await p.locator('#vision-cruise-speed').press('Tab');
 await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled,{},{timeout:15000});await p.locator('#vision-start-ap').click();
 await p.waitForFunction(()=>window.__swimQA.snapshot().speed*2.237>=23,{},{timeout:15000});
 const id=await p.evaluate(()=>window.__swimQA.spawnBranchTrackTarget({lane:5,gap:0,mph:40}));
 await p.locator('#vision-nav-enable').click();
 await p.locator('#vision-nav-suggestion').waitFor({timeout:15000});
 assert.equal(await p.evaluate(()=>window.__swimQA.laneChange().signal),null);
 await p.locator('#vision-nav-accept').click();
 const trace=[];let commenced=false,finished=false,arrival=false,firstSignalTime=null,firstCrossTime=null,screenshot=false;
 for(let i=0;i<1100;i++){
  const s=await p.evaluate((id)=>{const q=window.__swimQA,v=q.snapshot(),l=q.laneChange(),r=q.radarReport(),c=q.laneChangeClearance('right'),actor=v.traffic.find(a=>a.id===id);return {t:v.time,z:v.z,x:v.x,mph:v.speed*2.237,impacts:v.impacts,as:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cc:document.querySelector('#vision-cruise').getAttribute('aria-pressed'),signal:l.signal,active:l.active,status:l.status,front:c.front,side:c.side,actorGap:actor?actor.z-v.z:null,actorX:actor?.x,nearestLead:r?.association?.lead?.rangeM??null,radar:r?.association?.status,radarReason:r?.association?.reason,radarLimit:r?.association?.speedLimitMph,nav:document.querySelector('#vision-nav-maneuver').textContent,navStatus:document.querySelector('#vision-nav-status').textContent};},id);
  trace.push(s);if(i%100===0)fs.writeFileSync(out+'/progress.json',JSON.stringify(s));
  if(s.signal==='right')firstSignalTime??=s.t;
  if(s.active&&!commenced){commenced=true;firstCrossTime=s.t;await p.screenshot({path:out+'/crossing.png'});}
  if(!screenshot&&s.signal==='right'&&!s.active&&(s.side==='occupied'||s.front!=='clear')){screenshot=true;await p.screenshot({path:out+'/blocked.png'});}
  if(commenced&&!s.active&&s.status==='Lane change complete')finished=true;
  if(s.z>=1540&&s.x>36&&s.nav==='Route complete'){arrival=true;break;}
  if(s.impacts||s.as!=='true'||s.cc!=='true'||s.z>1580||s.z>1330&&!finished)break;
  await p.waitForTimeout(100);
 }
 const last=trace.at(-1);fs.writeFileSync(out+'/trace.json',JSON.stringify({trace,errors,firstSignalTime,firstCrossTime,commenced,finished,arrival},null,2));await p.screenshot({path:out+'/final.png'});
 console.log(JSON.stringify({last,errors,firstSignalTime,firstCrossTime,commenced,finished,arrival,blockedSamples:trace.filter(s=>s.signal==='right'&&!s.active&&(s.side==='occupied'||s.front!=='clear')).length}));
 await p.close();
 assert.deepEqual(errors,[]);assert(trace.some(s=>s.signal==='right'&&!s.active&&(s.side==='occupied'||s.front!=='clear')),'actual target must block the request');
 assert(firstCrossTime-firstSignalTime>=.45,'queued confirmation should wait');assert(commenced&&finished&&arrival&&last.impacts===0&&last.as==='true'&&last.cc==='true','must physically merge after blocker passes and exit');
}finally{await b.close();}
