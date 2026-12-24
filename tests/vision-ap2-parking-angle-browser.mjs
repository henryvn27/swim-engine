import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const cases=JSON.parse(process.env.SWIM_PARK_CASES||'[["perpendicular",2.6,-17,0.21],["perpendicular",2.6,-17,-0.21],["parallel",-4.1,-17,0.15],["perpendicular",2.6,-17,0]]');
const b=await chromium.launch({executablePath:process.env.SWIM_BROWSER,headless:true,args:['--use-angle=metal']});
try{
 const p=await b.newPage({viewport:{width:1280,height:720},...(process.env.SWIM_VIDEO_DIR?{recordVideo:{dir:process.env.SWIM_VIDEO_DIR,size:{width:1280,height:720}}}:{})}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 for(const [mode,x,z,yaw] of cases){
  await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4389/fsd.html')+'?vision=1&ap=2&traffic=empty&inspect=1&seed=43');
  await p.locator('#vision-drive-inputs').waitFor({timeout:90000});await p.locator('#vision-scenario-button').click();await p.locator('[data-scenario=parking]').click();await p.locator('[data-park-mode='+mode+']').click();
  await p.evaluate(({x,z,yaw})=>window.__swimQA.visionPose({x,z,yaw}),{x,z,yaw});
  await p.waitForTimeout(1000);
  const snap=()=>p.evaluate(()=>{const q=window.__swimQA,s=q.snapshot(),r=q.autoparkReport();return{x:s.x,z:s.z,yaw:s.yaw,t:s.time,speed:s.speed,impacts:s.impacts,state:r?.state,plan:r?.plan,pose:r?.pose,echoBins:r?.echoBins,observations:(q.parkingCameraEvidence()??[]).map(f=>({id:f.id,time:f.time,rowAngle:f.rowAngle,rowPaintCount:f.rowPaintCount,lines:f.lines.map(l=>({x:l.x,z:l.z,rowV:l.rowV,span:l.span}))}))};});
  const before=await snap();await p.locator('#vision-autopark-start').click();
  let result;for(let j=0;j<220;j++){result=await snap();if(j%8===0)console.log(JSON.stringify({mode,yaw,j,result}));if(['complete','blocked','not centered','no space'].includes(result.state))break;await p.waitForTimeout(350);}
  console.log(JSON.stringify({mode,before,result,errors}));await p.screenshot({path:'/tmp/zip-parking-audit/angle-'+mode+'-'+yaw+'.png'});
  assert.equal(result.state,'complete');assert.equal(result.impacts,0);assert(Math.abs(result.x-(mode==='parallel'?-8:8))<.65&&Math.abs(result.z)<1.1);assert(result.plan.camera?.observations>=3);assert.deepEqual(errors,[]);
 }
 await p.close();
}finally{await b.close();}
