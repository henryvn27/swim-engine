import assert from 'node:assert/strict';import fs from 'node:fs';import {chromium} from 'playwright-core';
const out=process.env.SWIM_OUT||'/tmp/swim-ap3-layout';fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
const overlap=(a,b)=>a&&b&&Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)>2&&Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)>2;
try{
 for(const [name,width,height,mobile] of [['desktop',1280,720,false],['phone',390,844,true],['landscape',844,390,true],['small-phone',320,568,true]]){
  const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:4333/fsd.html?vision=1&ap=3&traffic=empty&inspect=1&seed=43');
  await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
  await p.evaluate(()=>window.__swimQA.visionPose({z:100,x:3.7,yaw:0}));
  await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled,{},{timeout:15000});
  await p.locator('#vision-start-ap').click();await p.locator('#vision-nav-enable').click({timeout:10000});await p.locator('#vision-nav-suggestion').waitFor({timeout:10000});
  const rects=await p.evaluate(()=>Object.fromEntries(['vision-navigation','vision-shelf','vision-drive-inputs','vision-nav-accept','vision-nav-decline','vision-sensors'].map(id=>{const r=document.getElementById(id).getBoundingClientRect();return [id,{x:r.x,y:r.y,width:r.width,height:r.height}]})));
  await p.screenshot({path:out+'/'+name+'.png'});
  for(const id of ['vision-nav-accept','vision-nav-decline']){const r=rects[id];assert(r.x>=0&&r.y>=0&&r.x+r.width<=width+.1&&r.y+r.height<=height+.1,name+' clipped '+id);}
  assert(!overlap(rects['vision-navigation'],rects['vision-shelf']),name+' navigation overlaps assist controls');
  assert(!overlap(rects['vision-navigation'],rects['vision-drive-inputs']),name+' navigation overlaps pedal visualizer');
  assert(!overlap(rects['vision-navigation'],rects['vision-sensors']),name+' navigation overlaps sensor previews');
  assert(await p.locator('#vision-nav-accept').isEnabled());await p.locator('#vision-nav-decline').click();
  assert(!(await p.locator('#vision-nav-suggestion').isVisible()),name+' dismiss did not hide recommendation');
  if(name==='phone'){
   assert(!(await p.locator('#vision-cruise-speed').isVisible()));assert(await p.locator('#vision-compact-settings').isVisible());
   await p.locator('#vision-compact-settings').click();assert(await p.locator('#vision-cruise-speed').isVisible());
   const old=Number(await p.locator('#vision-cruise-speed').inputValue());await p.locator('#vision-speed-plus').click();assert(Number(await p.locator('#vision-cruise-speed').inputValue())>old);
   await p.locator('#vision-follow-distance [data-gap="4"]').click();assert.equal(await p.locator('#vision-follow-distance [data-gap="4"]').getAttribute('aria-pressed'),'true');
   await p.locator('#vision-compact-settings').click();assert(!(await p.locator('#vision-cruise-speed').isVisible()));assert(await p.locator('#vision-sensors').isVisible());
   assert.equal(await p.locator('#vision-engage').getAttribute('aria-pressed'),'true');
  }
  if(name==='small-phone'){assert(!(await p.locator('#vision-sensors').isVisible()));await p.locator('#vision-compact-sensors').click();assert(await p.locator('#vision-sensors').isVisible());await p.locator('#vision-compact-sensors').click();assert(!(await p.locator('#vision-sensors').isVisible()));await p.locator('#vision-compact-settings').click();assert(await p.locator('#vision-cruise-speed').isVisible());await p.locator('#vision-compact-settings').click();assert(!(await p.locator('#vision-cruise-speed').isVisible()));}
  assert.deepEqual(errors,[]);console.log(JSON.stringify({name,width,height,rects,errors}));await p.close();
 }
}finally{await browser.close();}
