import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const direction=process.env.SWIM_DIRECTION||'right',seed=process.env.SWIM_SEED||'43';
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const p=await browser.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_VIDEO_DIR?{recordVideo:{dir:process.env.SWIM_VIDEO_DIR,size:{width:1280,height:720}}}:{})}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic=normal&markings=dashed&laneChange=1&inspect=1&seed='+seed);
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});await p.locator('#vision-cruise-speed').fill('45');await p.locator('#vision-cruise-speed').press('Tab');
 await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled);await p.locator('#vision-start-ap').click();
 await p.waitForFunction(d=>!document.querySelector('#vision-lane-'+d).disabled&&Number(document.querySelector('.vision-cluster-speed strong').textContent)>=30,direction,{timeout:40000});
 const read=()=>p.evaluate(d=>{const q=window.__swimQA,s=q.snapshot(),a=q.laneChange(),clear=q.laneChangeClearance(d);return {x:s.x,z:s.z,mph:s.speed*2.237,impacts:s.impacts,as:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cc:document.querySelector('#vision-cruise').getAttribute('aria-pressed'),status:document.querySelector('#vision-status').textContent,signal:a.signal,active:a.active,failure:a.failure,clear:{side:clear.side,front:clear.front,target:clear.target?.available}};},direction);
 const initial=await read();await p.locator('#vision-lane-'+direction).click();const trace=[];
 for(let i=0;i<270;i++){const v=await read();trace.push(v);if(v.status==='Lane change complete'||v.as!=='true'||v.cc!=='true'||v.impacts)break;await p.waitForTimeout(150)}
 const last=trace.at(-1);console.log(JSON.stringify({seed,direction,initial,trace,errors}));assert.deepEqual(errors,[]);assert(trace.some(v=>v.signal===direction));assert(trace.every(v=>v.impacts===0&&v.as==='true'&&v.cc==='true'));assert.equal(last.status,'Lane change complete');assert((last.x-initial.x)*(direction==='right'?1:-1)>2.5);assert.equal(last.signal,null);
 await p.waitForTimeout(1200);const settled=await read();assert.equal(settled.as,'true');assert.equal(settled.impacts,0);await p.close();
}finally{await browser.close();}
