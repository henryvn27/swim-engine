import assert from 'node:assert/strict';import {chromium} from 'playwright-core';
const b=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const p=await b.newPage({viewport:{width:1280,height:720}}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic=empty&inspect=1&seed=43');await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
 await p.locator('#vision-scenario-button').click();await p.locator('[data-scenario=parking]').click();await p.locator('#vision-parking-shelf').waitFor();
 const snap=()=>p.evaluate(()=>{const q=window.__swimQA,v=q.snapshot();return{x:v.x,z:v.z,heading:v.yaw,impacts:v.impacts,speed:v.speed,reverse:v.reverse,ego:q.egoSensor(),status:document.querySelector('#vision-parking-status').textContent,command:q.visionCommand()}});
 const initial=await snap();await p.keyboard.down('w');await p.keyboard.down('a');
 await p.waitForFunction(()=>window.__swimQA.snapshot().speed>.6,{},{timeout:10000});await p.waitForTimeout(250);await p.keyboard.up('a');await p.keyboard.up('w');const driven=await snap();
 assert.equal(driven.status,'Manual driving');assert(driven.z>initial.z+.08);assert(Math.abs(driven.heading-initial.heading)>.01);assert.equal(driven.impacts,0);
 await p.keyboard.down('s');await p.waitForFunction(()=>window.__swimQA.snapshot().reverse,{},{timeout:10000});await p.waitForTimeout(250);const backwards=await snap();await p.keyboard.up('s');assert.equal(backwards.reverse,true);assert.equal(backwards.impacts,0);
 await p.locator('[data-park-mode=parallel]').click();await p.locator('#vision-autopark-start').click();await p.waitForFunction(()=>document.querySelector('#vision-parking-status').textContent==='Scanning for a space',{},{timeout:20000});
 await p.keyboard.down('s');await p.waitForFunction(()=>document.querySelector('#vision-parking-status').textContent==='Manual driving');const canceled=await snap();await p.keyboard.up('s');assert.equal(canceled.command.throttle,0);assert(canceled.command.brake>.5);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({initial,driven,backwards,canceled,errors}));await p.screenshot({path:'/tmp/swim-parking-manual-proof.png'});await p.close();
}finally{await b.close()}
