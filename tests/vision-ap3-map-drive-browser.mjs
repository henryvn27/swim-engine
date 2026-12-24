import assert from 'node:assert/strict';import fs from 'node:fs';import {chromium} from 'playwright-core';
const start=process.env.SWIM_MAP_START||'east-start',destination=process.env.SWIM_DESTINATION||'downtown',seed=Number(process.env.SWIM_SEED||43),out=process.env.SWIM_OUT||'/tmp/swim-ap3-map-drive';
const labels={'connector-start':'Connector south','connector-mid':'Connector northbound','east-start':'East freeway'},destLabels={'downtown':'Downtown','east-through':'East freeway','connector-through':'Connector'};
fs.mkdirSync(out,{recursive:true});const b=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const p=await b.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_RECORD==='true'?{recordVideo:{dir:out+'/video',size:{width:1280,height:720}}}:{})}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=3&traffic=normal&inspect=1&seed='+seed);
 await p.locator('#vision-nav-map-open').waitFor({timeout:90000});await p.locator('#vision-nav-map-open').click();await p.locator('#vision-nav-map-mode-start').click();await p.getByRole('button',{name:'Start: '+labels[start],exact:true}).click();
 await p.getByRole('button',{name:'Destination: '+destLabels[destination],exact:true}).click();
 assert(await p.locator('#vision-nav-map-apply').isEnabled());await p.screenshot({path:out+'/plan.png'});
 if(process.env.SWIM_RECORD==='true')await p.waitForTimeout(1500);
 await p.locator('#vision-nav-map-apply').click();
 await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled,{},{timeout:15000});
 const origin=await p.evaluate(()=>{const s=window.__swimQA.snapshot();return {z:s.z,x:s.x,speed:s.speed,traffic:s.traffic.length};});
 assert(origin.speed<.01&&origin.traffic>0);await p.locator('#vision-cruise-speed').fill('40');await p.locator('#vision-cruise-speed').press('Tab');await p.locator('#vision-start-ap').click();await p.locator('#vision-nav-enable').click({timeout:15000});
 let merges=0,confirmed=0,active=false,complete=false;const trace=[];
 for(let i=0;i<1800;i++){
  const s=await p.evaluate(()=>{const q=window.__swimQA,v=q.snapshot(),l=q.laneChange();return {t:v.time,z:v.z,x:v.x,mph:v.speed*2.237,impacts:v.impacts,as:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cc:document.querySelector('#vision-cruise').getAttribute('aria-pressed'),signal:l.signal,active:l.active,status:l.status,nav:document.querySelector('#vision-nav-maneuver').textContent};});trace.push(s);
  if(active&&!s.active&&s.status==='Lane change complete')merges++;active=s.active;
  if(!s.active&&!s.signal&&await p.locator('#vision-nav-suggestion').isVisible()&&(await p.locator('#vision-nav-reason').textContent()).includes('follow route')){await p.locator('#vision-nav-accept').click();confirmed++;}
  if(s.nav==='Route complete'){complete=true;break;}
  if(s.impacts||s.as!=='true'||s.cc!=='true'||s.z>1750||s.t>15&&trace.length>80&&trace.slice(-80).every(q=>q.mph<.3))break;
  if(i%100===0)fs.writeFileSync(out+'/progress.json',JSON.stringify({s,merges,confirmed}));
  await p.waitForTimeout(100);
 }
 await p.screenshot({path:out+'/final.png'});const last=trace.at(-1);fs.writeFileSync(out+'/trace.json',JSON.stringify({origin,last,trace,errors,complete,confirmed,merges},null,2));
 console.log(JSON.stringify({origin,last,errors,complete,confirmed,merges}));await p.close();assert.deepEqual(errors,[]);assert(complete&&merges>=Number(process.env.SWIM_EXPECT_MERGES||1)&&last.impacts===0&&last.as==='true'&&last.cc==='true'&&last.z>origin.z+20,'chosen start must actually drive route, not merely display map');
}finally{await b.close();}
