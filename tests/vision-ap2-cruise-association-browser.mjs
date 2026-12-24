import assert from 'node:assert/strict';import {chromium} from 'playwright-core';
const b=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const p=await b.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_VIDEO_DIR?{recordVideo:{dir:process.env.SWIM_VIDEO_DIR,size:{width:1280,height:720}}}:{})}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 const lane=process.env.SWIM_LEAD_LANE||'2',direction='right',leadSpeed=lane==='2'?35:25;
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic=lead&leadSpeed='+leadSpeed+'&leadLane='+lane+'&markings=dashed&laneChange=1&inspect=1&seed=43');
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});await p.locator('#vision-cruise-speed').fill('45');await p.locator('#vision-cruise-speed').press('Tab');await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled);await p.locator('#vision-start-ap').click();
 const read=()=>p.evaluate(()=>{const q=window.__swimQA,s=q.snapshot(),r=q.radarReport()?.association,a=q.laneChange();return {t:s.time,x:s.x,z:s.z,mph:s.speed*2.237,impacts:s.impacts,radar:r?.status,range:r?.rangeM,as:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cc:document.querySelector('#vision-cruise').getAttribute('aria-pressed'),status:document.querySelector('#vision-status').textContent,signal:a?.signal};});
 const trace=[];let requested=false,merged=false;for(let i=0;i<280;i++){const s=await read();trace.push(s);if(s.impacts||s.as!=='true'||s.cc!=='true')break;
  if(lane==='2'&&!requested&&s.radar==='tracked'&&s.mph>31&&s.mph<38&&s.t>5&&!await p.locator('#vision-lane-'+direction).isDisabled()){requested=true;await p.locator('#vision-lane-'+direction).click();}
  if(s.status==='Lane change complete')merged=true;
  if((lane==='2'?merged:true)&&s.mph>43&&s.radar==='clear'&&s.t>8)break;
  await p.waitForTimeout(150);
 }
 console.log(JSON.stringify({lane,requested,merged,trace,errors}));const end=trace.at(-1);assert.deepEqual(errors,[]);assert(trace.every(s=>s.impacts===0&&s.as==='true'&&s.cc==='true'));if(lane==='2'){assert(requested&&merged);assert(trace.some(s=>s.radar==='tracked'&&s.mph>31&&s.mph<38));}assert(end.mph>43);assert.equal(end.radar,'clear');await p.close();
}finally{await b.close()}
