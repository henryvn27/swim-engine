import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.HIGHWAY_BROWSER,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
const root=process.env.SWIM_BROWSER_URL||'http://127.0.0.1:4269/';
const checked=async({mobile=false,police})=>{
 const c=await browser.newContext(mobile?{viewport:{width:1024,height:768},isMobile:true,hasTouch:true,deviceScaleFactor:1}:{viewport:{width:1280,height:800}});
 if(police)await c.addInitScript(()=>{
  localStorage.setItem('swim.profile.v2',JSON.stringify({version:3,selected:'police',owned:['police']}));
  window.sirenQA=[];window.sirenQuietQA=0;
  const param=AudioParam.prototype, prior=param.setTargetAtTime;
  param.setTargetAtTime=function(value,time,constant){if(Math.abs(value-.07125)<.00001&&constant===.11)window.sirenQA.push(this);if(value===0&&((constant===.11&&window.sirenQA.includes(this))||constant===.018))window.sirenQuietQA++;return prior.call(this,value,time,constant);};
 });
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(root,{waitUntil:'domcontentloaded'});
 try{await p.locator('#loading').waitFor({state:'hidden',timeout:60000});}catch(e){console.error('loading',await p.locator('#loading-status').textContent(),errors);throw e;}
 if(await p.locator('#start').isVisible())await p.locator('#start').click();
 const b=p.locator('#charger-response'),canvas=p.locator('canvas');
 if(!police){assert.equal(await b.isVisible(),false);await p.keyboard.press('p');assert.equal(await canvas.getAttribute('data-player-lightbar'),'false');await c.close();return;}
 await b.waitFor({state:'visible',timeout:8000});
 assert.equal(await b.getAttribute('aria-pressed'),'false');
 if(mobile) await b.tap(); else await p.keyboard.press('p');
 await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.playerLightbar==='true'&&Number(document.querySelector('canvas')?.dataset.playerLenses)>0);
 assert.equal(await b.getAttribute('aria-pressed'),'true');
 await p.waitForFunction(()=>window.sirenQA.length>0&&window.sirenQA.at(-1).value>0,{},{timeout:12000});
 const quietBefore=await p.evaluate(()=>window.sirenQuietQA);
 if(mobile) await b.tap(); else await p.keyboard.press('p');
 await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.playerLightbar==='false'&&document.querySelector('canvas')?.dataset.playerLenses==='0');
 await p.waitForFunction(before=>window.sirenQuietQA>before,quietBefore,{timeout:12000});
 console.log(mobile?'tablet tap toggles real lamp mesh':'keyboard P toggles real lamp mesh');
 assert.deepEqual(errors,[]);
 await c.close();
};
try {await checked({police:true});await checked({police:true,mobile:true});await checked({police:false});console.log('Charger only, no page errors');}finally{await browser.close()}
