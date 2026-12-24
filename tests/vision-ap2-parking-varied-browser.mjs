import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const cases=JSON.parse(process.env.SWIM_PARK_CASES||'[["perpendicular",2.6,-10],["parallel",-4.1,-12],["perpendicular",2.9,-17],["parallel",-4.4,-19]]');
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const p=await browser.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_RECORD_DIR?{recordVideo:{dir:process.env.SWIM_RECORD_DIR,size:{width:1280,height:720}}}:{})}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 for(const [mode,x,z,yaw=0] of cases){
  await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic=empty&inspect=1&seed=43');
  await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
  await p.locator('#vision-scenario-button').click();await p.locator('[data-scenario=parking]').click();
  await p.locator('[data-park-mode='+mode+']').click();
  // Development fixture sets an approach once. All subsequent motion,
  // detection, planning and parking use the ordinary simulator controllers.
  await p.evaluate(({x,z,yaw})=>window.__swimQA.visionPose({x,z,yaw}),{x,z,yaw});
  const before=await p.evaluate(()=>window.__swimQA.snapshot());
  await p.locator('#vision-autopark-start').click();
  if(process.env.SWIM_SELECT_PARK_CAMERA==='true')await p.locator('[data-camera='+(mode==='parallel'?'left':'right')+'-pillar]').click();
  let result,peakSearchMph=0,searchEnd=null;
  for(let j=0;j<240;j++){
   result=await p.evaluate(()=>{const q=window.__swimQA,s=q.snapshot(),r=q.autoparkReport();return {x:s.x,z:s.z,yaw:s.yaw,t:s.time,speed:s.speed,impacts:s.impacts,state:r?.state,plan:r?.plan};});
   if(['scanning','adjusting approach'].includes(result.state))peakSearchMph=Math.max(peakSearchMph,result.speed*2.23694);if(result.state==='positioning'&&searchEnd===null)searchEnd=result.t;
   if(['complete','blocked','not centered','no space'].includes(result.state))break;
   await p.waitForTimeout(300);
  }
  console.log(JSON.stringify({mode,start:[before.x,before.z,before.yaw],result,peakSearchMph,searchEnd,errors}));
  assert.equal(result.state,'complete');assert.equal(result.impacts,0);
  assert(Math.abs(result.x-(mode==='parallel'?-8:8))<.65&&Math.abs(result.z)<1.0);
  assert(result.plan.camera?.observations>=3);assert(result.t<36);assert.deepEqual(errors,[]);
 }
}finally{await browser.close();}
