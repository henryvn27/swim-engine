// Actual standalone AP2 UI with optional initial approach fixtures only.
// Measurement uses QA snapshots; perception and parking receive only sensors.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import fs from 'node:fs';
const out=process.env.SWIM_OUT||'/tmp/swim-ap2-parallel-centering';fs.mkdirSync(out,{recursive:true});
const cases=JSON.parse(process.env.SWIM_PARALLEL_CASES||'[{"seed":43},{"seed":43,"pose":{"x":-4.1,"z":-9,"yaw":0.15}},{"seed":1,"pose":{"x":-4.1,"z":-9,"yaw":0.15}},{"seed":67,"pose":{"x":-3.4,"z":-16,"yaw":0.12}}]');
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
let failures=0;
try{
 for(let index=0;index<cases.length;index++){
  const c=cases[index],p=await browser.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_RECORD==='true'?{recordVideo:{dir:out+'/video',size:{width:1280,height:720}}}:{})}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4388/fsd.html')+'?vision=1&ap=2&traffic=empty&inspect=1&seed='+c.seed);
  await p.locator('#vision-drive-inputs').waitFor({timeout:90000});await p.locator('#vision-scenario-button').click();await p.locator('[data-scenario=parking]').click();await p.locator('[data-park-mode=parallel]').click();
  if(c.pose){await p.evaluate(pose=>window.__swimQA.visionPose(pose),c.pose);await p.waitForTimeout(500);}
  const snap=()=>p.evaluate(()=>{const q=window.__swimQA,s=q.snapshot(),r=q.autoparkReport();return{x:s.x,z:s.z,yaw:s.yaw,t:s.time,speed:s.speed,impacts:s.impacts,state:r?.state,plan:r?.plan,pose:r?.pose,advice:r?.advice,signal:document.body.dataset.visionSignal,render:document.querySelector('#world').dataset.heroSignal,command:q.visionCommand(),cam:q.parkingCameraEvidence()?.map(f=>({id:f.id,time:f.time,rowAngle:f.rowAngle,rowPaintCount:f.rowPaintCount,rowParallel:f.rowParallel,rowDominant:f.rowDominant,lateralPaint:f.lateralPaint})),outer:q.ultrasonicReport()?.packet?.sensors.filter(v=>v.id.endsWith('left-outer'))};});
  const start=await snap();await p.locator('#vision-autopark-start').click();
  const trace=[];for(let j=0;j<360;j++){const s=await snap();trace.push(s);if(['complete','blocked','not centered','no space','cancelled'].includes(s.state))break;await p.waitForTimeout(150);}
  const last=trace.at(-1),launch=trace.find(s=>s.state==='reverse turn'),states=[...new Set(trace.map(s=>s.state))];
  fs.writeFileSync(out+'/'+index+'.json',JSON.stringify({case:c,start,last,launch,states,trace,errors},null,2));await p.screenshot({path:out+'/'+index+'.png'});
  const pass=last.state==='complete'&&last.impacts===0&&Math.abs(last.x+8)<.5&&Math.abs(last.z)<.55&&Math.abs(last.yaw)<.08&&last.plan?.camera?.observations>=3&&errors.length===0;
  console.log(JSON.stringify({case:c,pass,start,last,launch,states,errors}));if(!pass)failures++;
  await p.close();
 }
}finally{await browser.close();}
assert.equal(failures,0,'One or more actual camera-guided parallel parks failed strict world-space QA');
