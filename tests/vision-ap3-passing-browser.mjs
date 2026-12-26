// AP3 driver-confirmed speed-based passing, using a physical slower lead
// on the straight connector. Actor truth is recorded only for QA outcomes.
import assert from 'node:assert/strict';import fs from 'node:fs';import {chromium} from 'playwright-core';
const out=process.env.SWIM_OUT||'/tmp/swim-ap3-passing';fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const p=await b.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_RECORD==='true'?{recordVideo:{dir:out+'/video',size:{width:1280,height:720}}}:{})}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:4333/fsd.html?vision=1&ap=3&traffic=empty&inspect=1&seed=43');
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
 await p.evaluate(()=>window.__swimQA.visionPose({z:15,x:3.7,yaw:0}));
 await p.waitForFunction(()=>window.__swimQA.visionEvidence()?.status==='visible',{},{timeout:15000});
 const id=await p.evaluate(()=>window.__swimQA.spawnBranchTrackTarget({lane:3,gap:32,mph:28}));
 await p.locator('#vision-nav-destination').selectOption('connector-through');
 await p.locator('#vision-cruise-speed').fill('60');await p.locator('#vision-cruise-speed').press('Tab');
 await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled,{},{timeout:15000});await p.locator('#vision-start-ap').click();
 await p.locator('#vision-nav-enable').click();
 const trace=[];let confirmed=false,commenced=false,finished=false,passed=false,observedLead=false;
 for(let i=0;i<650;i++){
  const s=await p.evaluate((id)=>{const q=window.__swimQA,v=q.snapshot(),l=q.laneChange(),r=q.radarReport(),actor=v.traffic.find(a=>a.id===id);return {t:v.time,z:v.z,x:v.x,mph:v.speed*2.237,impacts:v.impacts,as:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cc:document.querySelector('#vision-cruise').getAttribute('aria-pressed'),signal:l.signal,active:l.active,status:l.status,actorGap:actor?actor.z-v.z:null,actorX:actor?.x,nearestLead:r?.association?.lead?.rangeM??null,radar:r?.association?.status,reason:document.querySelector('#vision-nav-reason').textContent,suggestion:!document.querySelector('#vision-nav-suggestion').hidden};},id);
  trace.push(s);if(i%100===0)fs.writeFileSync(out+'/progress.json',JSON.stringify(s));
  if(s.radar==='tracked'&&s.nearestLead!==null)observedLead=true;
  if(s.suggestion&&s.reason.includes('pass slower traffic')&&!confirmed){assert.equal(s.signal,null);assert(!s.active);assert(observedLead);await p.screenshot({path:out+'/recommendation.png'});await p.locator('#vision-nav-accept').click();confirmed=true;}
  if(s.active){assert(confirmed);if(!commenced){commenced=true;await p.screenshot({path:out+'/passing.png'});}}
  if(commenced&&!s.active&&s.status==='Lane change complete')finished=true;
  if(finished&&s.actorGap!==null&&s.actorGap<-10&&Math.abs(s.x-s.actorX)>2.6){passed=true;break;}
  if(s.impacts||s.as!=='true'||s.cc!=='true'||s.z>650)break;
  await p.waitForTimeout(100);
 }
 const last=trace.at(-1);fs.writeFileSync(out+'/trace.json',JSON.stringify({trace,errors,confirmed,commenced,finished,passed,observedLead},null,2));await p.screenshot({path:out+'/final.png'});
 console.log(JSON.stringify({last,errors,confirmed,commenced,finished,passed,observedLead}));
 await p.close();assert.deepEqual(errors,[]);assert(confirmed&&commenced&&finished&&passed&&observedLead&&last.impacts===0&&last.as==='true'&&last.cc==='true','must actually pass a slower physical vehicle after driver confirmation');
}finally{await b.close();}
