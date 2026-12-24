import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from 'playwright-core';
const seed=process.env.SWIM_SEED||'93',target=process.env.SWIM_TARGET||'65',weather=process.env.SWIM_WEATHER||'dry',time=process.env.SWIM_TIME||'day',duration=Number(process.env.SWIM_DURATION||45),plan=process.env.SWIM_PLAN||'traffic';
const output=process.env.SWIM_OUTPUT||'/tmp/swim-ap2-adversarial-'+seed+'-'+target+'-'+plan;
await fs.mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const p=await browser.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_RECORD==='true'?{recordVideo:{dir:output,size:{width:1280,height:720}}}:{})}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic=normal&markings=dashed&laneChange=1&inspect=1&seed='+seed);
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});await p.evaluate(({weather,time})=>window.__swimQA.visionSetEnvironment({weather,time}),{weather,time});
 await p.locator('#vision-cruise-speed').fill(target);await p.locator('#vision-cruise-speed').press('Tab');
 await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled,{},{timeout:30000});await p.locator('#vision-start-ap').click();
 await p.waitForFunction(()=>document.querySelector('#vision-engage').getAttribute('aria-pressed')==='true'&&document.querySelector('#vision-cruise').getAttribute('aria-pressed')==='true',{},{timeout:10000});
 if(process.env.SWIM_CPU_THROTTLE){const cdp=await p.context().newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:Number(process.env.SWIM_CPU_THROTTLE)});}
 const read=()=>p.evaluate(()=>{const q=window.__swimQA,s=q.snapshot(),a=q.laneChange(),e=q.visionEvent(),v=q.visionEvidence(),r=q.radarReport()?.association;return{t:s.time,z:s.z,x:s.x,mph:s.speed*2.237,impacts:s.impacts,as:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cc:document.querySelector('#vision-cruise').getAttribute('aria-pressed'),status:document.querySelector('#vision-status').textContent,signal:a.signal,activeMerge:a.active,reason:v?.reason,evidence:v?.status,radar:r?.status,event:e?.status,safety:q.safetyReport()?.emergency,clearance:a.signal&&!a.active?(()=>{const c=q.laneChangeClearance(a.signal),side=q.sideCameraEvidence(a.signal);return{side:c.side,front:c.front,target:c.target?.available,reason:c.target?.reason,camera:side?.status};})():null};});
 let trace=[],actions=[],next=8,dir='right',lastAction=-Infinity;
 const scenario=async(id)=>{await p.locator('#vision-scenario-button').click();await p.locator('[data-scenario='+id+']').click();};
 for(let i=0;i<duration*12;i++){
  const s=await read();trace.push(s);
  if(s.impacts||s.as!=='true'||s.cc!=='true'||s.t>=duration)break;
  if(plan==='chaos'&&s.t>=next&&s.mph>=12&&!s.activeMerge&&!s.signal){
   const id=actions.length===0?'cutin':actions.length===1?'side':actions.length===2?'stopgo':null;
   if(id){await scenario(id);actions.push({t:s.t,scenario:id});next=s.t+10;}
   else if(s.mph>=30&&!await p.locator('#vision-lane-'+dir).isDisabled()){await p.locator('#vision-lane-'+dir).click();actions.push({t:s.t,merge:dir});dir=dir==='right'?'left':'right';next=s.t+9;}
   else next=s.t+1;
  }else if(plan==='merges'&&s.t>=next&&s.mph>=30&&!s.activeMerge&&!s.signal&&!await p.locator('#vision-lane-'+dir).isDisabled()){
   await p.locator('#vision-lane-'+dir).click();actions.push({t:s.t,merge:dir});dir=dir==='right'?'left':'right';next=s.t+9;
  }else if(plan==='recover'&&s.t>=next&&s.mph>=35&&actions.length<2){
   const key=actions.length?'a':'d';await p.keyboard.down(key);await p.waitForTimeout(120);await p.keyboard.up(key);actions.push({t:s.t,manualSteer:key});next=s.t+14;
  }
  await p.waitForTimeout(120);
 }
 const last=trace.at(-1),passed=last.t>=duration&&trace.every(v=>v.impacts===0&&v.as==='true'&&v.cc==='true')&&errors.length===0;
 await fs.writeFile(output+'/trace.json',JSON.stringify({seed,target,weather,time,plan,duration,passed,actions,trace,errors}));
 await p.screenshot({path:output+'/final.png'});if(!passed){
  const failure=await p.evaluate(()=>{const q=window.__swimQA,b=q.visionCameraBundle(),a=q.laneChange(),d=q.visionDebugFrame(),s=q.snapshot();return{reason:q.visionEvidence(),cancel:q.ap2Cancel,merge:a,prior:d.prior,radar:q.radarReport(),ultrasonic:q.ultrasonicReport(),pose:{x:s.x,z:s.z,yaw:s.yaw,speed:s.speed,impacts:s.impacts},frames:b?.frames?.map(f=>({id:f.id,rgba:Array.from(f.rgba)}))};});
  for(const f of failure.frames||[])await fs.writeFile(output+'/'+f.id+'.rgba',Buffer.from(f.rgba));delete failure.frames;await fs.writeFile(output+'/failure.json',JSON.stringify(failure));
 }
 console.log(JSON.stringify({seed,target,weather,time,plan,passed,actions,last,errors}));await p.close();assert(passed,'adversarial gameplay regression');
}finally{await browser.close();}
