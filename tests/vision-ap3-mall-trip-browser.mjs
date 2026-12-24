// One continuous real browser drive: confirmed highway navigation, manual
// takeover, local intersections, and camera/sonar parking in the same world.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright-core';
const traffic=process.env.SWIM_TRAFFIC||'empty',seed=Number(process.env.SWIM_SEED||43);
const out=process.env.SWIM_OUT||'/tmp/swim-ap3-mall-trip';fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const p=await browser.newPage({viewport:{width:1280,height:720},recordVideo:process.env.SWIM_RECORD==='true'?{dir:out+'/video',size:{width:1280,height:720}}:undefined});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4336/fsd.html')+'?vision=1&ap=3&traffic='+ traffic+'&inspect=1&seed='+seed);
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
 // With normal traffic, preserve the actual spawn: a test pose might overlap a real NPC.
 if(traffic==='empty'&&!process.env.SWIM_MAP_START)await p.evaluate(()=>window.__swimQA.visionPose({z:100,x:3.7,yaw:0}));
 await p.locator('#vision-nav-map-open').click();
 if(process.env.SWIM_MAP_START)await p.locator('#vision-nav-map-start').selectOption(process.env.SWIM_MAP_START);
 await p.locator('#vision-nav-map-end').selectOption('mall');
 await p.locator('#vision-nav-map-apply').click();
 await p.locator('#vision-cruise-speed').fill(String(process.env.SWIM_SPEED_MPH||45));await p.locator('#vision-cruise-speed').press('Tab');
 try{await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled,{},{timeout:20000});}catch(e){await p.screenshot({path:out+'/start-failure.png'});const start=await p.evaluate(()=>({pose:window.__swimQA.snapshot(),evidence:window.__swimQA.visionEvidence(),radar:window.__swimQA.radarReport()}));fs.writeFileSync(out+'/start-failure.json',JSON.stringify({start,errors},null,2));throw e;}
 await p.locator('#vision-start-ap').click();await p.locator('#vision-nav-enable').click();
 const snap=()=>p.evaluate(()=>{const q=window.__swimQA,s=q.snapshot(),l=q.laneChange(),r=q.autoparkReport();return{x:s.x,z:s.z,yaw:s.yaw,t:s.time,speed:s.speed,impacts:s.impacts,route:s.route,parked:s.traffic.filter(a=>a.parkedDistrict||a.parkYaw!=null).length,trafficCount:s.traffic.filter(a=>!a.parkedDistrict&&a.parkYaw==null).length,nearTraffic:s.traffic.filter(a=>!a.parkedDistrict&&a.parkYaw==null&&Math.abs(a.z-s.z)<100&&Math.abs(a.x-s.x)<12).length,manual:document.body.dataset.visionLocal==='true',as:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cc:document.querySelector('#vision-cruise').getAttribute('aria-pressed'),active:l.active,laneStatus:l.status,signal:l.signal,nav:document.querySelector('#vision-nav-maneuver').textContent,parkingState:r?.state,plan:r?.plan};});
 const trace=[];let confirmed=0,completed=0,previousActive=false,handoff=null;
 for(let i=0;i<1800;i++){
  const s=await snap();trace.push({...s,phase:'highway'});if(i%100===0)console.log(JSON.stringify({phase:'highway',s,confirmed,completed}));
  if(previousActive&&!s.active&&s.laneStatus==='Lane change complete')completed++;previousActive=s.active;
  if(s.manual){
   // The navigation state is applied in the control tick, while accessibility
   // HUD state is refreshed at the next presentation tick. Verify both turn
   // off promptly, without pretending the first stale ARIA sample is final.
   const initial=s;await p.waitForFunction(()=>document.querySelector('#vision-engage').getAttribute('aria-pressed')==='false'&&document.querySelector('#vision-cruise').getAttribute('aria-pressed')==='false',{},{timeout:750});handoff=await snap();assert(handoff.t-initial.t<.35,'HUD handoff must reflect disengagement promptly');trace.push({...handoff,phase:'handoff'});break;}
  if(s.impacts||s.as!=='true'||s.cc!=='true')break;
  if(!s.active&&!s.signal&&await p.locator('#vision-nav-suggestion').isVisible()&&await p.locator('#vision-nav-accept').isEnabled()&&(await p.locator('#vision-nav-reason').textContent()).includes('follow route')){await p.locator('#vision-nav-accept').click();confirmed++;}
  await p.waitForTimeout(100);
 }
 fs.writeFileSync(out+'/highway-trace.json',JSON.stringify({handoff,confirmed,completed,trace,errors},null,2));if(!handoff){await p.screenshot({path:out+'/failure.png'});const failure=await p.evaluate(()=>{const q=window.__swimQA,b=q.visionCameraBundle();return{radar:q.radarReport(),ultrasonic:q.ultrasonicReport(),evidence:q.visionEvidence(),laneChange:q.laneChange(),command:q.visionCommand(),bundle:b?{time:b.time,frames:b.frames.map(f=>({...f,rgba:Array.from(f.rgba??[])}))}:null};});fs.writeFileSync(out+'/failure.json',JSON.stringify(failure));}
 assert(handoff,'must reach navigation handoff, not just disengage');assert.equal(handoff.impacts,0);assert.equal(handoff.as,'false');assert.equal(handoff.cc,'false');const westExit=handoff.x>9&&handoff.x<16&&handoff.z>1550;const eastExit=handoff.x>36&&handoff.x<46&&handoff.z>1450;assert(westExit||eastExit,'handoff must be on a physical mall-connected exit');assert(completed>=(westExit?1:2));await p.screenshot({path:out+'/handoff.png'});
 // Ordinary keyboard inputs through streets. Snapshot-based feedback is the
 // TEST DRIVER only, never a production controller input. No pose resets.
 const startX=westExit?12.2:41.1;const points=[[startX,1859],[startX+.7,1870],[startX+4.7,1875],[71,1875],[78,1875],[82.4,1879],[83,1886],[83,1913]];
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
 const parked=trace.at(-1);fs.writeFileSync(out+'/trace.json',JSON.stringify({handoff,arrived,selected,parked,confirmed,completed,exit:westExit?'west':'east',trace,errors},null,2));await p.screenshot({path:out+'/parked.png'});console.log(JSON.stringify({handoff,arrived,parked,confirmed,completed,exit:westExit?'west':'east',errors}));assert.equal(parked.parkingState,'complete');assert.equal(parked.impacts,0);assert(parked.plan?.camera?.observations>=3);assert(Math.abs(parked.x-91)<.7&&Math.abs(parked.z-1930)<1.1);assert.deepEqual(errors,[]);
 await p.close();
}finally{await browser.close();}
