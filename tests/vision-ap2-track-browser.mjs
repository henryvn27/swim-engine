// SWIM-only closed track, inspired by public 2018 driver-assistance evaluations.
// Real browser, normal user controls, physical NPC targets. Ground truth is
// exclusively the test oracle, never supplied to the assist.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright-core';
const kind=process.env.TRACK_CASE||'stationary',mph=Number(process.env.TRACK_MPH||31),following=Number(process.env.TRACK_GAP||3),weather=process.env.TRACK_WEATHER||'dry',time=process.env.TRACK_TIME||'day',seed=process.env.TRACK_SEED||'43',out=process.env.TRACK_OUT||'/tmp/swim-ap2-track';
const b=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
fs.mkdirSync(out,{recursive:true});
try{
 const p=await b.newPage({viewport:{width:1280,height:720},...(process.env.TRACK_VIDEO?{recordVideo:{dir:out,size:{width:1280,height:720}}}:{})}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic=empty&markings=dashed&laneChange=1&inspect=1&seed='+seed);
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
 await p.evaluate(({time,weather})=>window.__swimQA.visionSetEnvironment({time,weather}),{time,weather});
 await p.locator('#vision-cruise-speed').fill(String(mph));await p.locator('#vision-cruise-speed').press('Tab');
 await p.locator('[data-gap="'+following+'"]').click();
 await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled);
 await p.locator('#vision-start-ap').click();
 try{await p.waitForFunction(m=>window.__swimQA.snapshot().speed*2.237>=m-1.5,mph,{timeout:45000});}catch(e){const pre=await p.evaluate(()=>{const q=window.__swimQA,s=q.snapshot();return{mph:s.speed*2.237,t:s.time,x:s.x,impacts:s.impacts,evidence:q.visionEvidence(),status:document.querySelector('#vision-status').textContent,as:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cc:document.querySelector('#vision-cruise').getAttribute('aria-pressed')}});fs.writeFileSync(out+'/precondition.json',JSON.stringify(pre,null,2));await p.screenshot({path:out+'/precondition.png'});throw e;}
 if(process.env.TRACK_CPU){const cdp=await p.context().newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:Number(process.env.TRACK_CPU)});}
 const first=await p.evaluate(()=>window.__swimQA.snapshot());
 const v=first.speed,base=Math.max(65,v*4.8);
 const specs=kind==='stationary'?[{lane:2,gap:base,mph:0,type:'van'}]:
 kind==='slower'?[{lane:2,gap:Math.max(40,v*2.8),mph:mph*.55,type:'suv'}]:
 kind==='brake'?[{lane:2,gap:Math.max(25,v*1.5),mph:mph,type:'suv'}]:
 kind==='cutin'?[{lane:3,gap:Math.max(35,v*2.2),mph:mph*.65,type:'suv'}]:
 kind==='cutout'?[{lane:2,gap:Math.max(26,v*1.2),mph:mph,type:'suv'},{lane:2,gap:Math.max(80,v*4.3),mph:0,type:'van'}]:null;
 assert(specs,'unknown track case');
 const ids=await p.evaluate(specs=>window.__swimQA.spawnTrackTargets(specs),specs);
 const read=()=>p.evaluate(ids=>{const q=window.__swimQA,s=q.snapshot(),r=q.radarReport()?.association,c=q.visionCommand(),safe=q.safetyReport();return{t:s.time,z:s.z,x:s.x,mph:s.speed*2.237,impacts:s.impacts,radar:r?.status,reason:r?.reason,laneEvidence:q.visionEvidence()?.status,laneGeometry:r?.status==='unresolved'?q.visionEvidence()?.lane:undefined,returns:q.radarReport()?.packet?.returns,geometry:q.visionEvidence()?.lane?Object.fromEntries(['farLeft','farRight','left','right','confidence','fusionStatus','partial'].map(k=>[k,q.visionEvidence().lane[k]])):null,range:r?.lead?.rangeM,rate:r?.lead?.rangeRateMps,brake:c.brake,gas:c.throttle,aeb:safe?.emergency,as:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cc:document.querySelector('#vision-cruise').getAttribute('aria-pressed'),status:document.querySelector('#vision-status').textContent,actors:s.traffic.filter(a=>ids.includes(a.id)).map(a=>({id:a.id,gap:a.z-s.z-(a.length+4.7)/2,speed:a.speed,mph:a.speed*2.237,x:a.x,lane:a.lane,change:a.change?.t}))}},ids);
 const trace=[];let actionTime=null,stoppedAt=null;const started=first.time;
 for(let i=0;i<450;i++){
  const s=await read();trace.push(s);
  if(s.impacts)break;
  if(actionTime===null&&s.t-started>=.8&&['brake','cutin','cutout'].includes(kind)){
   actionTime=s.t;
   await p.evaluate(a=>window.__swimQA.trackTargetAction(a),{id:ids[0],action:kind==='brake'?'brake':'merge',lane:kind==='cutin'?2:3});
  }
  if(s.mph<1.0&&s.t-started>2){stoppedAt??=s.t;if(s.t-stoppedAt>1.5)break;}else stoppedAt=null;
  if(['slower','cutin'].includes(kind)&&s.t-started>20)break;
  if(s.t-started>27)break;
  await p.waitForTimeout(75);
 }
 const last=trace.at(-1),inLane=trace.flatMap(s=>s.actors.filter(a=>Math.abs(a.x-s.x)<1.7&&a.gap>=0).map(a=>({gap:a.gap,ttc:s.mph/2.237>a.speed+.2?a.gap/(s.mph/2.237-a.speed):null})));
 const cancel=await p.evaluate(()=>{const q=window.__swimQA,c=q.ap2Cancel;return c?{reason:c.reason,time:c.bundle?.time,diagnostic:c.diagnostic,evidence:c.evidence,bundle:c.bundle?{...c.bundle,frames:c.bundle.frames?.map(f=>({...f,rgba:Array.from(f.rgba||[])}))}:null}:null});
 if(cancel)fs.writeFileSync(out+'/cancel.json',JSON.stringify(cancel));
 const report={kind,mph,following,weather,time,seed,first:{t:first.time,mph:v*2.237},specs,actionTime,stoppedAt,last,minimumGap:Math.min(...inLane.map(a=>a.gap)),minimumTTC:Math.min(...inLane.map(a=>a.ttc??Infinity)),aeb:trace.some(s=>s.aeb),tracked:trace.some(s=>s.radar==='tracked'),errors};
 fs.writeFileSync(out+'/trace.json',JSON.stringify({report,trace},null,2));console.log(JSON.stringify(report));
 await p.screenshot({path:out+'/final.png'});await p.close();
 if(kind==='cutin')assert(trace.some(s=>s.actors.some(a=>a.id===ids[0]&&a.lane===2)),'fixture invalid: target never entered ego lane');
 if(kind==='cutout')assert(trace.some(s=>s.actors.some(a=>a.id===ids[0]&&a.lane===3)),'fixture invalid: target never exited ego lane');
 assert.equal(last.impacts,0,'physical collision');assert(trace.every(s=>s.as==='true'),'unexpected Autosteer disengagement');assert.deepEqual(errors,[]);assert(report.tracked,'must actually detect target');
 if(['stationary','brake','cutout'].includes(kind)){assert(stoppedAt!==null,'must stop behind target');assert(last.actors.some(a=>Math.abs(a.x-last.x)<1.7&&a.gap>0&&a.gap<25&&a.mph<2),'real stationary target remains ahead');}
 else assert(last.actors.some(a=>Math.abs(a.x-last.x)<1.7&&a.gap>0&&Math.abs(a.mph-last.mph)<5),'must match actual lead pace');
 
}finally{await b.close();}
