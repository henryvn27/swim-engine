// Actual browser-only geometry proof, not route-aware AP3 control yet.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright-core';
const out=process.env.SWIM_OUT||'/tmp/swim-ap3-world-browser',start=Number(process.env.SWIM_START||380),lane=Number(process.env.SWIM_LANE_X||7.4),finish=Number(process.env.SWIM_FINISH||740);
const steerOnly=process.env.SWIM_STEER_ONLY==='1';fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const p=await b.newPage({viewport:{width:1280,height:720}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:4333/fsd.html?vision=1&ap=2&navCourse=1&traffic=empty&markings=dashed&laneChange=1&inspect=1&seed=43');
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
 assert.equal(await p.evaluate(()=>window.__swimQA.snapshot().route),'navigation');
 await p.evaluate(({start,lane})=>window.__swimQA.visionPose({z:start,x:lane,yaw:0}),{start,lane});
 await p.waitForFunction(()=>window.__swimQA.visionEvidence()?.status==='visible',{},{timeout:15000});
 await p.screenshot({path:out+'/approach.png'});
 await p.locator('#vision-cruise-speed').fill('40');await p.locator('#vision-cruise-speed').press('Tab');
 await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled,{},{timeout:15000});await p.locator(steerOnly?'#vision-engage':'#vision-start-ap').click();if(steerOnly)await p.keyboard.down('w');
 const trace=[];let capture=false;
 for(let i=0;i<Number(process.env.SWIM_SAMPLES||400);i++){
  const s=await p.evaluate(()=>{const q=window.__swimQA,v=q.snapshot(),e=q.visionEvidence(),r=q.radarReport();return{t:v.time,z:v.z,x:v.x,mph:v.speed*2.237,impacts:v.impacts,as:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cc:document.querySelector('#vision-cruise').getAttribute('aria-pressed'),evidence:e?.status,confidence:e?.lane?.confidence,cross:e?.lane?.crossTrackNormalized,radar:r?.association?.status,steer:q.visionCommand()?.steer,status:document.querySelector('#vision-status').textContent};});
  trace.push(s);if(steerOnly){if(s.mph<32)await p.keyboard.down('w');else if(s.mph>37)await p.keyboard.up('w');}
  if(!capture&&s.z>=start+85){capture=true;await p.screenshot({path:out+'/branch.png'});}
  if(s.as!=='true'||s.impacts||s.z>=finish||(s.t>15&&trace.length>45&&trace.slice(-40).every(q=>q.mph<.3)))break;
  await p.waitForTimeout(100);
 }
 if(steerOnly)await p.keyboard.up('w');await p.screenshot({path:out+'/final.png'});
 const last=trace.at(-1);fs.writeFileSync(out+'/trace.json',JSON.stringify({trace,errors},null,2));
 if(last.z<finish||last.impacts||last.as!=='true'){
  const failure=await p.evaluate(()=>{const q=window.__swimQA,b=q.visionCameraBundle();return {radar:q.radarReport(),evidence:q.visionEvidence(),ego:q.egoSensor(),command:q.visionCommand(),bundle:b?{time:b.time,frames:b.frames.map(f=>({...f,rgba:Array.from(f.rgba??[])}))}:null};});
  fs.writeFileSync(out+'/failure.json',JSON.stringify(failure));
 }
 console.log(JSON.stringify({start,lane,finish,last,errors,passed:last.z>=finish&&last.impacts===0&&last.as==='true'}));assert.deepEqual(errors,[]);
 assert(last.z>=finish&&last.impacts===0&&last.as==='true','physical branch traversal with sensed lane geometry');
 await p.close();
}finally{await b.close();}
