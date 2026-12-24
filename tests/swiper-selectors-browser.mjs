import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright-core';
const engine=process.argv[2]||'chromium';
const browser=await {chromium,webkit}[engine].launch({headless:true,executablePath:process.env.SWIM_BROWSER,...engine==='chromium'?{args:['--use-angle=metal']}:{ }});
const url=process.env.SWIM_URL||'http://127.0.0.1:4525/';
async function open(context){
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url+'?seed=43');
 await page.locator('body.ready').waitFor({timeout:65000});
 return {page,errors};
}
async function current(rail,key,value){
 const button=rail.locator(`button[${key}="${value}"][aria-pressed="true"][data-card-center]`);
 await button.waitFor({timeout:5000});
 assert.equal(await rail.locator('button[tabindex="0"]').count(),1);
 assert(await rail.locator('button:not([data-card-outside])').count()<=3);
 return button;
}
async function mouseDrag(page,rail,direction,cancel=false){
 const r=await rail.boundingBox(),initial=r.x+r.width*(direction>0?.79:.21),y=r.y+r.height*.43;
 await page.mouse.move(initial,y);await page.mouse.down();
 await page.mouse.move(initial-direction*r.width*.57,y,{steps:8});
 if(cancel)await rail.dispatchEvent('pointercancel',{pointerType:'mouse'});
 await page.mouse.up();
}
async function touchDrag(cdp,page,rail,cancel=false){
 const r=await rail.boundingBox(),x=r.x+r.width*.78,y=r.y+r.height*.45;
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
 for(let i=1;i<=10;i++){
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-r.width*.56*i/10,y}]});
  await page.waitForTimeout(16);
 }
 await cdp.send('Input.dispatchTouchEvent',{type:cancel?'touchCancel':'touchEnd',touchPoints:[]});
}
try{
 const context=await browser.newContext({viewport:{width:1280,height:760}});
 const {page,errors}=await open(context),mode=page.locator('#home-mode');
 await current(mode,'data-choice','endless');
 assert(await mode.evaluate(el=>el.classList.contains('swiper-cards')));
 assert.equal(await page.getByText('Game mode',{exact:true}).count(),0);
 await mouseDrag(page,mode,1,true);await current(mode,'data-choice','endless');
 await page.waitForTimeout(340);
 await mouseDrag(page,mode,1);await current(mode,'data-choice','group');
 await page.waitForTimeout(345);
 await page.locator('body.home-open').waitFor();
 await mode.locator('[data-choice=group]').focus();
 await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowLeft');
 await current(mode,'data-choice','pursuit');
 await page.waitForTimeout(350);
 if(process.env.SWIM_PROOFS)await page.screenshot({path:`${process.env.SWIM_PROOFS}/${engine}-main.png`});
 await page.locator('#home-garage').click();
 const garage=page.locator('#garage-cars');
 const equipped=await current(garage,'data-player-car','porsche');
 assert(await garage.evaluate(el=>el.classList.contains('swiper-coverflow')));
 const right=garage.locator('[data-player-car=tesla]'),r=await right.boundingBox(),a=await equipped.boundingBox(),g=await garage.boundingBox();
 assert(r.x<a.x+a.width&&r.x+r.width>a.x+a.width+15&&r.x<g.x+g.width,JSON.stringify({r,a,g}));
 await page.mouse.click((a.x+a.width+g.x+g.width)/2,g.y+g.height/2);
 await current(garage,'data-player-car','tesla');
 await page.locator('canvas[data-garage-preview=tesla]').waitFor();
 assert.equal(await page.locator('canvas').getAttribute('data-player-model'),'porsche');
 assert(await page.getByRole('button',{name:'Use this car',exact:true}).isVisible());
 await page.waitForTimeout(350);
 if(process.env.SWIM_PROOFS)await page.screenshot({path:`${process.env.SWIM_PROOFS}/${engine}-garage.png`});
 await page.mouse.move(g.x+g.width*.5,g.y+g.height*.5);await page.mouse.wheel(95,0);
 await current(garage,'data-player-car','crv');
 assert.deepEqual(errors,[]);await context.close();
 if(engine==='chromium'){
  const touch=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const {page,errors}=await open(touch),cdp=await touch.newCDPSession(page),mode=page.locator('#home-mode');
  await current(mode,'data-choice','endless');await touchDrag(cdp,page,mode,true);
  await current(mode,'data-choice','endless');await touchDrag(cdp,page,mode);
  const active=await current(mode,'data-choice','group');
  assert.equal(await active.evaluate(el=>getComputedStyle(el).transitionDuration),'0s');
  await page.locator('#home-garage').tap();
  const garage=page.locator('#garage-cars');
  await current(garage,'data-player-car','porsche');await touchDrag(cdp,page,garage);
  await current(garage,'data-player-car','tesla');
  assert.deepEqual(errors,[]);await touch.close();
 }
 console.log(engine,'Swiper Cards, Coverflow, canceled mouse gesture, rapid keyboard, neighbor tap, trackpad, no implicit drive or equip'+(engine==='chromium'?', native touch and reduced motion':'')+' PASS');
}finally{await browser.close();}
