import assert from 'node:assert/strict';import {chromium,webkit} from 'playwright-core';
const engine=process.argv[2]||'chromium';const browser=await {chromium,webkit}[engine].launch({headless:true,executablePath:process.env.SWIM_BROWSER,...(engine==='chromium'?{args:['--use-angle=metal']}:{})});
try{for(const [name,viewport,touch] of [['desktop',{width:1280,height:720},false],['phone',{width:390,height:844},true],['landscape',{width:844,height:390},true]]){
 const page=await browser.newPage({viewport,hasTouch:touch});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.SWIM_URL||'http://127.0.0.1:4325/games/swim-fsd/',{timeout:60000});await page.locator('#vision-drive-inputs').waitFor({timeout:90000});
 assert.equal(await page.evaluate(()=>typeof window.__swimQA),'undefined','no dev controls');
 assert(await page.locator('#vision-lane-right').isVisible());assert(await page.locator('#vision-lane-right').isDisabled());await page.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled,{},{timeout:30000});
 const boxes=await page.evaluate(()=>['#vision-sensors','#vision-radar','#vision-ultrasonic'].map(id=>{const b=document.querySelector(id).getBoundingClientRect();return {id,x:b.x,y:b.y,w:b.width,h:b.height}}));
 for(const b of boxes)assert(b.w>60&&b.h>40&&b.x>=0&&b.y>=0&&b.x+b.w<=viewport.width+1&&b.y+b.h<=viewport.height+1);
 for(const b of boxes.slice(1))assert(Math.abs(b.y-boxes[0].y)<1&&Math.abs(b.h-boxes[0].h)<1,'aligned cards');
 await page.locator('#vision-ultrasonic-toggle').click();assert(await page.locator('#vision-ultrasonic-primary').isVisible());assert(await page.locator('#vision-ultrasonic-primary #vision-sonar-car').getAttribute('href'));await page.locator('#vision-ultrasonic-toggle').click();assert(!(await page.locator('#vision-ultrasonic-primary').isVisible()));
 await page.locator('#vision-radar-toggle').click();assert(await page.locator('#vision-radar-primary').isVisible());await page.locator('#vision-radar-toggle').click();
 await page.locator('#vision-start-ap').click();await page.waitForFunction(()=>document.querySelector('#vision-engage').getAttribute('aria-pressed')==='true'&&document.querySelector('#vision-cruise').getAttribute('aria-pressed')==='true',{},{timeout:30000});
 await page.waitForTimeout(700);assert(await page.locator('#vision-start-ap').getAttribute('aria-pressed')==='true');assert.deepEqual(errors,[]);
 await page.screenshot({path:'/private/tmp/ap1-final-'+engine+'-'+name+'.png'});console.log(JSON.stringify({engine,name,boxes,errors}));
 await page.close();
}}finally{await browser.close()}
