// Capability benchmark, not a safety-only check. Requests three ordinary
// automatic lane changes in one continuous normal-traffic run.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright-core';
const seed=process.env.SWIM_SEED||'43',mph=Number(process.env.SWIM_MPH||45),dir=process.env.SWIM_DIRECTIONS?.split(',')||['right','left','left'],out=process.env.SWIM_OUT||'/tmp/swim-ap2-multi-merge';
const b=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
fs.mkdirSync(out,{recursive:true});
try{
 const p=await b.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_RECORD==='true'?{recordVideo:{dir:out,size:{width:1280,height:720}}}:{})}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic=normal&markings=dashed&laneChange=1&inspect=1&seed='+seed+(process.env.SWIM_FLAGS||''));
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
 await p.locator('#vision-cruise-speed').fill(String(mph));await p.locator('#vision-cruise-speed').press('Tab');
 await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled);await p.locator('#vision-start-ap').click();
 const read=()=>p.evaluate(()=>{const q=window.__swimQA,s=q.snapshot(),a=q.laneChange();return{t:s.time,x:s.x,z:s.z,mph:s.speed*2.237,impacts:s.impacts,as:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cc:document.querySelector('#vision-cruise').getAttribute('aria-pressed'),status:document.querySelector('#vision-status').textContent,signal:a.signal,active:a.active,failure:a.failure};});
 const completed=[],trace=[];let fail=null;
 for(const direction of dir){
  const btn=p.locator('#vision-lane-'+direction);
  try{await p.waitForFunction(d=>!document.querySelector('#vision-lane-'+d).disabled&&window.__swimQA.snapshot().speed*2.237>=30,direction,{timeout:40000});}catch(e){fail='Not ready for '+direction;break;}
  const initial=await read();await btn.click();let movingAt=null,finish=null;
  for(let i=0;i<450;i++){
   const s=await read();trace.push(s);
   if(s.impacts||s.as!=='true'||s.cc!=='true'){fail='Assist loss or impact';break;}
   if(s.active){movingAt??=s.t;}
   if(s.status==='Lane change complete'&&movingAt!==null&&s.signal===null){finish=s;break;}
   if(s.t-initial.t>45){fail='Queued but did not complete';break;}await p.waitForTimeout(100);
  }
  if(!finish){fail??='No lane change completion';break;}
  const displacement=(finish.x-initial.x)*(direction==='right'?1:-1);
  if(displacement<2.8||displacement>4.7){fail='Incorrect physical lateral displacement';break;}
  const settle=[];for(let i=0;i<25;i++){const s=await read();settle.push(s);trace.push(s);await p.waitForTimeout(100);}
  const center=Math.round(finish.x/3.7)*3.7,centerError=Math.max(...settle.map(s=>Math.abs(s.x-center)));
  if(settle.some(s=>s.impacts||s.as!=='true'||s.cc!=='true')||centerError>.75){fail='Did not maintain settled lane';break;}
  completed.push({direction,initial,finish,displacement,waitSeconds:movingAt-initial.t,mergeSeconds:finish.t-movingAt,centerError});
 }
 if(fail){
  const f=await p.evaluate(()=>{const q=window.__swimQA,c=q.ap1Failure,b=q.visionCameraBundle();return {laneChange:c?{...c,frame:c.frame?{...c.frame,rgba:Array.from(c.frame.rgba??[])}:null}:null,radar:q.radarReport(),evidence:q.visionEvidence(),bundle:b?{time:b.time,egoSpeed:b.egoSpeed,frames:b.frames?.map(f=>({...f,rgba:Array.from(f.rgba??[])}))}:null};});
  fs.writeFileSync(out+'/failure.json',JSON.stringify(f));
 }
 const report={seed,mph,dir,completed,fail,errors,last:await read()};fs.writeFileSync(out+'/trace.json',JSON.stringify({report,trace},null,2));console.log(JSON.stringify(report));await p.screenshot({path:out+'/final.png'});await p.close();
 assert.deepEqual(errors,[]);assert.equal(fail,null);assert.equal(completed.length,dir.length);
}finally{await b.close()}
