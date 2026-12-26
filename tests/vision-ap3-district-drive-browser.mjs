// Continuous physical drive from a highway exit to the mall. The only
// injected pose is the initial test fixture. Subsequent actions use ordinary
// keyboard controls; snapshots are exclusively test-driver instrumentation.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import fs from 'node:fs';
const out=process.env.SWIM_OUT||'/tmp/swim-district-drive';fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
const p=await browser.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_RECORD==='true'?{recordVideo:{dir:out+'/video',size:{width:1280,height:720}}}:{})});
const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4336/fsd.html')+'?vision=1&ap=3&traffic=empty&seed=43&inspect=1');
await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
const west=process.env.SWIM_EXIT==='west',startX=west?12.2:41.1;
await p.evaluate(x=>window.__swimQA.visionPose({z:1760,x,yaw:0}),startX);
const snap=()=>p.evaluate(()=>{const s=window.__swimQA.snapshot();return{x:s.x,z:s.z,yaw:s.yaw,t:s.time,speed:s.speed,impacts:s.impacts,route:s.route,parked:s.traffic.filter(a=>a.parkedDistrict||a.parkYaw!=null).length,manual:document.querySelector('#vision-start-ap')?.textContent,as:document.querySelector('#vision-engage').getAttribute('aria-pressed')};});
const points=[[startX,1859],[startX+.7,1870],[startX+4.7,1875],[71,1875],[78,1875],[82.4,1879],[83,1886],[83,1911]];
let held=new Set();async function keys(next){for(const k of held)if(!next.has(k))await p.keyboard.up(k);for(const k of next)if(!held.has(k))await p.keyboard.down(k);held=next;}
const trace=[];let index=0;let first=await snap();const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));await p.screenshot({path:out+'/highway-start.png'});
for(let i=0;i<2200;i++){
 const s=await snap();const [x,z]=points[index];const d=Math.hypot(x-s.x,z-s.z),desired=Math.atan2(x-s.x,z-s.z),err=wrap(desired-s.yaw);
 trace.push({...s,index,d,err});if(i%40===0)console.log(JSON.stringify(trace.at(-1)));
 if(s.impacts){console.log('IMPACT');break;}
 if(d<1.8&&index<points.length-1){index++;continue;}
 if(index===points.length-1&&d<1.4){await keys(new Set(['s']));await p.waitForTimeout(330);await keys(new Set());break;}
 const speedTarget=Math.abs(err)>.45?2.6:index===0?8:4.5;const next=new Set();
 if(s.speed<speedTarget-.3)next.add('w');else if(s.speed>speedTarget+.65)next.add('s');
 if(Math.abs(err)>.025)next.add(err>0?'d':'a');
 await keys(next);await p.waitForTimeout(75);
}
await keys(new Set());const last=await snap();fs.writeFileSync(out+'/trace.json',JSON.stringify({first,last,trace,errors},null,2));await p.screenshot({path:out+'/arrival.png'});
console.log(JSON.stringify({first,last,index,errors}));assert.equal(last.impacts,0);assert.equal(last.route,'navigation');assert.equal(last.as,'false');assert(last.z>1907&&last.z<1915&&Math.abs(last.x-83)<1.8);assert(last.parked>8);assert.deepEqual(errors,[]);
await p.locator('#vision-mall-park').waitFor({timeout:10000});await p.locator('#vision-mall-park').click();const parked=await snap();assert(Math.hypot(parked.x-last.x,parked.z-last.z)<.6);assert.equal(parked.route,'navigation');await p.close();
}finally{await browser.close();}
