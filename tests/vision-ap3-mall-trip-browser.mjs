// One continuous real browser drive: confirmed highway navigation, manual
// takeover, local intersections, and camera/sonar parking in the same world.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright-core';
const out=process.env.SWIM_OUT||'/tmp/swim-ap3-mall-trip';fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const p=await browser.newPage({viewport:{width:1280,height:720},recordVideo:process.env.SWIM_RECORD==='true'?{dir:out+'/video',size:{width:1280,height:720}}:undefined});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4336/fsd.html')+'?vision=1&ap=3&traffic='+ (process.env.SWIM_TRAFFIC||'empty')+'&inspect=1&seed=43');
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
 await p.evaluate(()=>window.__swimQA.visionPose({z:100,x:3.7,yaw:0}));
 await p.locator('#vision-nav-map-open').click();
 await p.locator('#vision-nav-map-end').selectOption('mall');
 await p.locator('#vision-nav-map-apply').click();
 await p.locator('#vision-cruise-speed').fill('45');await p.locator('#vision-cruise-speed').press('Tab');
 await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled,{},{timeout:20000});
 await p.locator('#vision-start-ap').click();await p.locator('#vision-nav-enable').click();
 const snap=()=>p.evaluate(()=>{const q=window.__swimQA,s=q.snapshot(),l=q.laneChange(),r=q.autoparkReport();return{x:s.x,z:s.z,yaw:s.yaw,t:s.time,speed:s.speed,impacts:s.impacts,route:s.route,parked:s.traffic.filter(a=>a.parkedDistrict||a.parkYaw!=null).length,manual:document.body.dataset.visionLocal==='true',as:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cc:document.querySelector('#vision-cruise').getAttribute('aria-pressed'),active:l.active,laneStatus:l.status,signal:l.signal,nav:document.querySelector('#vision-nav-maneuver').textContent,parkingState:r?.state,plan:r?.plan};});
 const trace=[];let confirmed=0,completed=0,previousActive=false,handoff=null;
 for(let i=0;i<1800;i++){
  const s=await snap();trace.push({...s,phase:'highway'});if(i%100===0)console.log(JSON.stringify({phase:'highway',s,confirmed,completed}));
  if(previousActive&&!s.active&&s.laneStatus==='Lane change complete')completed++;previousActive=s.active;
  if(s.manual){handoff=s;break;}
  if(s.impacts||s.as!=='true'||s.cc!=='true')break;
  if(!s.active&&!s.signal&&await p.locator('#vision-nav-suggestion').isVisible()&&await p.locator('#vision-nav-accept').isEnabled()&&(await p.locator('#vision-nav-reason').textContent()).includes('follow route')){await p.locator('#vision-nav-accept').click();confirmed++;}
  await p.waitForTimeout(100);
 }
 if(!handoff){fs.writeFileSync(out+'/trace.json',JSON.stringify({trace,errors},null,2));await p.screenshot({path:out+'/failure.png'});}
 assert(handoff,'must reach navigation handoff, not just disengage');assert.equal(handoff.impacts,0);assert.equal(handoff.as,'false');assert.equal(handoff.cc,'false');assert(handoff.x>36&&handoff.z>1450);assert(completed>=2);await p.screenshot({path:out+'/handoff.png'});
 // Ordinary keyboard inputs through streets. Snapshot-based feedback is the
 // TEST DRIVER only, never a production controller input. No pose resets.
 const points=[[41.1,1859],[41.8,1870],[45.8,1875],[71,1875],[78,1875],[82.4,1879],[83,1886],[83,1913]];
 let index=0,held=new Set();async function keys(next){for(const k of held)if(!next.has(k))await p.keyboard.up(k);for(const k of next)if(!held.has(k))await p.keyboard.down(k);held=next;}
 const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
 for(let i=0;i<3000;i++){
  const s=await snap(),[x,z]=points[index],d=Math.hypot(x-s.x,z-s.z),err=wrap(Math.atan2(x-s.x,z-s.z)-s.yaw);trace.push({...s,phase:'manual',index,d,err});if(i%75===0)console.log(JSON.stringify({phase:'manual',s,index,d,err}));if(s.impacts)break;
  if(d<1.8&&index<points.length-1){index++;continue;}
  if(index===points.length-1&&d<1.2){await keys(new Set(['s']));await p.waitForTimeout(400);await keys(new Set());break;}
  const target=Math.abs(err)>.45?2.6:index===0?8:4.5,next=new Set();if(s.speed<target-.30)next.add('w');else if(s.speed>target+.65)next.add('s');if(Math.abs(err)>.025)next.add(err>0?'d':'a');await keys(next);await p.waitForTimeout(75);
 }
 await keys(new Set());const arrived=await snap();assert.equal(arrived.impacts,0);assert.equal(arrived.route,'navigation');assert(arrived.z>1910&&arrived.z<1916&&Math.abs(arrived.x-83)<1.8);assert(arrived.parked>8);assert(arrived.t>handoff.t);await p.locator('#vision-mall-park').waitFor({timeout:10000});await p.screenshot({path:out+'/mall.png'});
 await p.locator('#vision-mall-park').click();const selected=await snap();assert(Math.hypot(selected.x-arrived.x,selected.z-arrived.z)<.6);assert.equal(selected.route,'navigation');assert.equal(selected.parked,arrived.parked);assert(selected.t>=arrived.t);
 await p.locator('#vision-autopark-start').click();
 for(let i=0;i<600;i++){const s=await snap();trace.push({...s,phase:'parking'});if(['complete','blocked','no space','not centered'].includes(s.parkingState))break;await p.waitForTimeout(150);}
 const parked=trace.at(-1);fs.writeFileSync(out+'/trace.json',JSON.stringify({handoff,arrived,selected,parked,confirmed,completed,trace,errors},null,2));await p.screenshot({path:out+'/parked.png'});console.log(JSON.stringify({handoff,arrived,parked,confirmed,completed,errors}));assert.equal(parked.parkingState,'complete');assert.equal(parked.impacts,0);assert(parked.plan?.camera?.observations>=3);assert(Math.abs(parked.x-91)<.7&&Math.abs(parked.z-1930)<1.1);assert.deepEqual(errors,[]);
 await p.close();
}finally{await browser.close();}
