// An ordinary user flow: enter parking, drive with WASD, stop, then find a
// space and park. QA hooks observe results; no pose, actor or path is set.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const cases=JSON.parse(process.env.SWIM_MANUAL_PARK_CASES||'[["perpendicular","a","stopped"],["perpendicular","d","moving"],["parallel","d","stopped"]]');
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
const terminal=new Set(['complete','blocked','not centered','no space','cancelled']);
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const begin=async(mode)=>{
  await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4389/fsd.html')+'?vision=1&ap='+(process.env.SWIM_AP_VERSION||process.env.SWIM_AP||2)+'&traffic=empty&inspect=1&seed=43');
  await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
  await p.locator('#vision-scenario-button').click();await p.locator('[data-scenario=parking]').click();await p.locator('[data-park-mode='+mode+']').click();
  await p.locator('#vision-parking-shelf').waitFor();
 };
 const snap=()=>p.evaluate(()=>{const q=window.__swimQA,s=q.snapshot(),r=q.autoparkReport();return {x:s.x,z:s.z,yaw:s.yaw,t:s.time,speed:s.speed,reverse:s.reverse,impacts:s.impacts,state:r?.state,plan:r?.plan,pose:r?.pose,echoBins:r?.echoBins,command:q.visionCommand(),camera:(q.parkingCameraEvidence()??[]).map(f=>({id:f.id,time:f.time,rowAngle:f.rowAngle,rowPaintCount:f.rowPaintCount})),visibleStatus:document.querySelector('#vision-parking-status').textContent,requestedSignal:document.body.dataset.visionSignal,renderSignal:document.querySelector('#world').dataset.heroSignal};});
 const manuallyDrive=async(steer,handoff="stopped")=>{
  const before=await snap(),yawThreshold=Number(process.env.SWIM_MANUAL_PARK_YAW||.12);
  await p.keyboard.down('w');await p.keyboard.down(steer);
  try{
   await p.waitForFunction(({yaw,yawThreshold})=>{const s=window.__swimQA.snapshot();return Math.abs(s.yaw-yaw)>=yawThreshold&&s.speed>.4;},{yaw:before.yaw,yawThreshold},{timeout:10000,polling:'raf'});
  }finally{await p.keyboard.up(steer);await p.keyboard.up('w');}
  // Let the real manual brake bring the car to a stop without holding the
  // reverse gear gesture. Input is identical to a user tapping the brake.
  if(handoff==='stopped'){
   await p.keyboard.down('s');
   try{await p.waitForFunction(()=>window.__swimQA.snapshot().speed<.12,{},{timeout:10000,polling:'raf'});}
   finally{await p.keyboard.up('s');}
  }
  const after=await snap();
  assert.equal(after.visibleStatus,'Manual driving');
  assert(Math.hypot(after.x-before.x,after.z-before.z)>.25,JSON.stringify({before,after}));
  assert(Math.abs(after.yaw-before.yaw)>.09,JSON.stringify({before,after}));
  assert.equal(after.impacts,0);
  if(handoff==='moving')assert(after.speed>.2,'manual moving handoff must still be moving');
  return {before,after};
 };
 function timing(trace){
  const bands={waiting:0,reversing:0,scanning:0,positioning:0,other:0};
  let startReverse=null,endReverse=null;
  for(let i=0;i<trace.length-1;i++){
   const a=trace[i],dt=Math.max(0,trace[i+1].t-a.t);
   const reversing=['reverse turn','counterturn','perp align','settling'].includes(a.state);
   if(reversing){startReverse??=a.t;endReverse=trace[i+1].t;}
   if(a.state==='sensor unavailable')bands.waiting+=dt;
   else if(reversing)bands.reversing+=dt;
   else if(a.state==='scanning'||a.state==='confirming')bands.scanning+=dt;
   else if(a.state==='positioning'||a.state==='stopping')bands.positioning+=dt;
   else bands.other+=dt;
  }
  return {...bands,reverseElapsed:startReverse===null?0:endReverse-startReverse};
 }
 const attempt=async()=>{await p.locator('#vision-autopark-start').click();const trace=[];for(let i=0;i<300;i++){const s=await snap();trace.push(s);if(terminal.has(s.state))break;await p.waitForTimeout(175);}return {result:trace.at(-1),timing:timing(trace),trace};};
 for(const [mode,steer,handoff] of cases){
  await begin(mode);const lead=await manuallyDrive(steer,handoff),{result,timing:durations,trace}=await attempt();
  console.log(JSON.stringify({mode,steer,handoff,lead,result,durations,states:[...new Set(trace.map(s=>s.state))],errors}));
  assert.equal(result.state,'complete');assert.equal(result.impacts,0);
  assert(Math.abs(result.x-(mode==='parallel'?-8:8))<.65&&Math.abs(result.z)<1.1,JSON.stringify(result));
  assert(result.plan?.camera?.observations>=3,'must confirm actual camera paint evidence');
  assert(trace.some(s=>s.state==='reverse turn'&&s.reverse),'must actually reverse');
  assert(durations.reverseElapsed>0);assert.deepEqual(errors,[]);
  const signal=mode==='parallel'?'left':'right',phase=mode==='parallel'?'-1':'1';
  assert.equal(lead.after.requestedSignal,'off');
  assert(trace.some(s=>s.requestedSignal===signal&&s.renderSignal===phase),'matching physical lamp phase must blink during park');
  assert(trace.some(s=>s.requestedSignal===signal&&s.renderSignal==='0'),'turn signal must include off blink phase');
  assert(!trace.some(s=>s.requestedSignal!==undefined&&s.requestedSignal!=='off'&&s.requestedSignal!==signal),'must never signal the wrong way');
  await p.waitForFunction(()=>document.body.dataset.visionSignal==='off'&&document.querySelector('#world').dataset.heroSignal==='0',{},{timeout:2000});
 }
 if(process.env.SWIM_MANUAL_PARK_STALE==='true'){
  await begin('perpendicular');const lead=await manuallyDrive('a');
  // Simulated camera fault only: no actor/pose change. Expire prior
  // evidence so ultrasonic-only detection cannot enter reverse.
  await p.evaluate(()=>window.__swimQA.visionCameraPause());
  await p.waitForFunction(()=>window.__swimQA.parkingCameraEvidence().length===0,{},{timeout:10000,polling:'raf'});
  const {result,timing:durations,trace}=await attempt();
  console.log(JSON.stringify({stale:true,lead,result,durations,states:[...new Set(trace.map(s=>s.state))],errors}));
  assert(!trace.some(s=>s.reverse||s.state==='reverse turn'||s.plan),'stale camera cannot authorize reversing');
  assert(['no space','blocked','sensor unavailable'].includes(result.state));assert.equal(result.impacts,0);assert(!trace.some(s=>s.requestedSignal==='left'||s.requestedSignal==='right'));assert.deepEqual(errors,[]);
 }
}finally{await browser.close();}
