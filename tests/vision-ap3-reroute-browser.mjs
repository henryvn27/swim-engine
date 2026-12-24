// Test the actual developer-only AP3 UI and independently sensed lane-change
// through the physical freeway. QA pose is used only for initial conditions
// and measurement, never for the controller.
import assert from 'node:assert/strict';import fs from 'node:fs';import {chromium} from 'playwright-core';import {measuredLanePose,measuredLaneWidth} from '../src/vision-ap1-lane-change.js';
const full=true,start=Number(process.env.SWIM_START||350),lane=Number(process.env.SWIM_LANE_X||0),seed=Number(process.env.SWIM_SEED||43);
const out=process.env.SWIM_OUT||'/tmp/swim-ap3-reroute-browser';fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const p=await b.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_RECORD==='true'?{recordVideo:{dir:out+'/video',size:{width:1280,height:720}}}:{})}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:4333/fsd.html?vision=1&ap=3&traffic='+ (process.env.SWIM_TRAFFIC||'empty')+'&inspect=1&seed='+seed+(process.env.SWIM_TIME?'&time='+process.env.SWIM_TIME:'')+(process.env.SWIM_WEATHER?'&weather='+process.env.SWIM_WEATHER:''));
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
 assert.equal(await p.evaluate(()=>window.__swimQA.snapshot().route),'navigation');
 assert.equal(await p.locator('#vision-title').textContent(),'Navigate on Autopilot');
 await p.evaluate(({start,lane})=>window.__swimQA.visionPose({z:start,x:lane,yaw:0}),{start,lane});
 await p.waitForFunction(()=>window.__swimQA.visionEvidence()?.status==='visible',{},{timeout:15000});
 await p.locator('#vision-cruise-speed').fill(String(process.env.SWIM_SPEED_MPH||40));await p.locator('#vision-cruise-speed').press('Tab');
 await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled,{},{timeout:15000});await p.locator('#vision-start-ap').click();
 await p.locator('#vision-nav-enable').click({timeout:15000});
 await p.locator('#vision-nav-suggestion').waitFor({timeout:15000});
 await p.screenshot({path:out+'/recommendation.png'});
 assert.equal(await p.evaluate(()=>window.__swimQA.laneChange().signal),null,'recommendation alone never queues');
 await p.locator('#vision-nav-decline').click();
 const trace=[],clearances=[];let capture=false;let sawSignal=false;let sawActive=false;let complete=false;let confirmed=0,completedMerges=0,previousActive=false;
 for(let i=0;i<(full?1800:900);i++){
  const s=await p.evaluate(()=>{const q=window.__swimQA,v=q.snapshot(),e=q.visionEvidence(),r=q.radarReport(),l=q.laneChange();return{t:v.time,z:v.z,x:v.x,mph:v.speed*2.237,impacts:v.impacts,trafficCount:v.traffic.length,nearTraffic:v.traffic.filter(a=>Math.abs(a.z-v.z)<100&&Math.abs(a.x-v.x)<12).length,nearestLead:r?.association?.lead?.rangeM??null,as:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cc:document.querySelector('#vision-cruise').getAttribute('aria-pressed'),evidence:e?.status,radar:r?.association?.status,radarReason:r?.association?.reason,signal:l.signal,active:l.active,status:l.status,nav:document.querySelector('#vision-nav-maneuver').textContent,navStatus:document.querySelector('#vision-nav-status').textContent};});
  trace.push(s);if(i%15===0&&s.signal&&!s.active){const c=await p.evaluate(()=>window.__swimQA.laneChangeClearance('right'));clearances.push({t:s.t,z:s.z,front:c.front,side:c.side,available:c.target?.available,reason:c.target?.reason,pose:measuredLanePose(c.target),width:measuredLaneWidth(c.target)});fs.writeFileSync(out+'/clearances.json',JSON.stringify(clearances,null,2));}if(i%100===0)fs.writeFileSync(out+'/progress.json',JSON.stringify({last:s,confirmed,completedMerges}));if(s.signal==='right')sawSignal=true;if(s.active)sawActive=true;if(previousActive&&!s.active&&s.status==='Lane change complete')completedMerges++;previousActive=s.active;
  if(!capture&&s.active){capture=true;await p.screenshot({path:out+'/merge.png'});}
  if(s.z>500&&s.nav==='Take downtown west exit'&&!s.active&&!s.signal&&await p.locator('#vision-nav-suggestion').isVisible()){await p.screenshot({path:out+'/exit-recommendation.png'});assert.equal(await p.evaluate(()=>window.__swimQA.laneChange().signal),null);await p.locator('#vision-nav-accept').click();confirmed++;}
  if(s.z>=1620&&s.x>9&&s.x<15&&s.nav==='Route complete'){complete=true;break;}
  if(s.z>1650||s.impacts||s.as!=='true'||s.cc!=='true'||(s.t>15&&trace.length>60&&trace.slice(-55).every(q=>q.mph<.3)))break;
  await p.waitForTimeout(100);
 }
 await p.screenshot({path:out+'/final.png'});const last=trace.at(-1);fs.writeFileSync(out+'/trace.json',JSON.stringify({trace,errors},null,2));
 if(!complete){const failure=await p.evaluate(()=>{const q=window.__swimQA,f=q.ap1Failure,b=q.visionCameraBundle();return {laneChange:f?{...f,frame:f.frame?{...f.frame,rgba:Array.from(f.frame.rgba??[])}:null}:null,radar:q.radarReport(),evidence:q.visionEvidence(),ego:q.egoSensor(),command:q.visionCommand(),bundle:b?{time:b.time,frames:b.frames.map(f=>({...f,rgba:Array.from(f.rgba??[])}))}:null};});fs.writeFileSync(out+'/failure.json',JSON.stringify(failure));}
 console.log(JSON.stringify({last,errors,sawSignal,sawActive,complete,confirmed,completedMerges,full}));
 await p.close();assert.deepEqual(errors,[]);assert(trace.some(s=>s.nav==='Take downtown west exit')&&trace.filter(s=>s.z<500).every(s=>!s.active&&!s.signal)&&sawSignal&&sawActive&&complete&&(!full||completedMerges>=Number(process.env.SWIM_EXPECT_MERGES||1))&&last.impacts===0&&last.as==='true'&&last.cc==='true','declined original route must reroute and physically reach the alternate downtown entrance');
}finally{await b.close();}
