import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright-core';
const engine=process.argv[2]||'chromium',type={chromium,webkit}[engine];
const browser=await type.launch({headless:true,executablePath:process.env.SWIM_BROWSER,...engine==='chromium'?{args:['--use-angle=metal']}:{ }});
const url=process.env.SWIM_URL||'http://127.0.0.1:4538/';
const page=await browser.newPage({viewport:{width:1280,height:760}}),errors=[];
page.on('pageerror',error=>errors.push(String(error)));
const mode=page.locator('#home-mode');
const current=()=>page.locator('#home-mode button[aria-pressed=true]').getAttribute('data-choice');
const read=()=>mode.evaluate(rail=>{
 const info=card=>{
  const s=getComputedStyle(card),p=getComputedStyle(card.querySelector('.mode-card-face')),t=getComputedStyle(card.querySelector('.mode-card-face>span'));
  return {x:new DOMMatrixReadOnly(s.transform).m41,a:Number(s.opacity),l:Number(p.filter.match(/brightness\(([^)]+)\)/)?.[1]??1),label:Number(t.opacity),visibility:s.visibility};
 };
 return [...rail.querySelectorAll('button')].map(info);
});
async function sample(el,t=450){
 return el.evaluate((rail,end)=>new Promise(resolve=>{
  const first=performance.now(),frames=[];
  function collect(time){
   const styles=[...rail.querySelectorAll('button')].map(b=>[getComputedStyle(b).opacity,getComputedStyle(b.querySelector('.mode-card-face')).filter,getComputedStyle(b.querySelector('.mode-card-face>span')).opacity,getComputedStyle(b).visibility,getComputedStyle(b).transform]);
   frames.push({t:time-first,styles});
   if(time-first>=end)resolve(frames);else requestAnimationFrame(collect);
  }
  requestAnimationFrame(collect);
 }),t);
}
const dynamic=(frames,i,fn)=>new Set(frames.map(frame=>Math.round(1000*fn(frame.styles[i])))).size;
const delta=(frames,i,fn)=>Math.max(...frames.slice(1).map((frame,index)=>Math.abs(fn(frame.styles[i])-fn(frames[index].styles[i]))));
const fade=styles=>Number(styles[0]),light=styles=>Number(styles[1].match(/brightness\(([^)]+)\)/)?.[1]??1),label=styles=>Number(styles[2]);
try{
 await page.goto(url+'?seed=43');await page.locator('body.ready').waitFor({timeout:65000});
 assert.equal(await current(),'endless');
 const shadow=id=>mode.locator(`[data-choice=${id}] .mode-card-face`).evaluate(element=>getComputedStyle(element).boxShadow);
 assert.equal(await shadow('endless'),await shadow('group'),'Selection does not add a red underline');
 const r=await mode.boundingBox(),x=r.x+r.width*.79,y=r.y+r.height*.43;
 await page.mouse.move(x,y);await page.mouse.down();
 await page.mouse.move(x-r.width*.25,y,{steps:8});
 const drag1=await read();
 await page.mouse.move(x-r.width*.57,y,{steps:8});
 const drag2=await read();
 assert.equal(await current(),'endless','drag is not a choice until it settles');
 assert(drag2[2].a>drag1[2].a&&drag2[2].a<1,'third card fades in continuously rather than popping at the index boundary');
 assert(drag2[0].l<drag1[0].l&&drag2[1].l>drag1[1].l,'shade follows physical drag in both directions');
 assert.equal(drag2[2].visibility,'visible');
 const settle=sample(mode);
 await page.mouse.up();
 const frames=await settle;
 const counts={fade:dynamic(frames,2,fade),light:dynamic(frames,1,light),label:dynamic(frames,0,label)};
 assert(counts.fade>=4&&counts.light>=4&&counts.label>=4,JSON.stringify(counts));
 assert(delta(frames,2,fade)<.45,'neighbor opacity does not leap across the settle');
 assert(frames.every(f=>f.styles[2][3]==='visible'),'third card is never hard-hidden mid-transition');
 assert.equal(await current(),'group');
 // Start a real second drag while an outbound keyboard transition is still active;
 // cancel it rather than leaking a new selection into the application.
 await mode.locator('[data-choice=group]').focus();await page.keyboard.press('ArrowRight');
 await page.mouse.move(x,y);await page.mouse.down();
 await page.mouse.move(x-r.width*.20,y,{steps:6});
 await mode.dispatchEvent('pointercancel',{pointerType:'mouse'});
 await page.mouse.up();
 await page.waitForTimeout(360);
 assert.equal(await current(),'pursuit');
 await page.mouse.move(x,y);await page.mouse.wheel(-90,0);
 await page.waitForFunction(()=>document.querySelector('#home-mode [aria-pressed=true]')?.dataset.choice==='group');
 await page.waitForTimeout(330);
 assert(await page.locator('body.home-open').isVisible());
 const side=await mode.locator('[data-choice=pursuit]').evaluate(button=>{
  const box=button.getBoundingClientRect();
  for(let x=Math.floor(box.right)-3;x>box.left;x-=4){
   const y=box.top+box.height/2;
   if(button.contains(document.elementFromPoint(x,y)))return {x,y};
  }
  return null;
 });
 assert(side,'Visible side card has a clickable edge');
 await page.mouse.click(side.x,side.y);
 await page.waitForFunction(()=>document.querySelector('#home-mode [aria-pressed=true]')?.dataset.choice==='pursuit');
 assert(await page.locator('body.home-open').isVisible(),'Clicking a side card selects, not drives');
 await mode.locator('[data-choice=pursuit]').click();
 await page.locator('body.home-open').waitFor({state:'detached'});
 await page.keyboard.press('Escape');
 await page.locator('#pause-home').click();
 await page.locator('#home-play').click();
 await page.locator('body.home-open').waitFor({state:'detached'});
 await page.keyboard.press('Escape');
 await page.locator('#pause-home').click();
 await mode.locator('[aria-pressed=true]').focus();
 await page.keyboard.press('Enter');
 await page.locator('body.home-open').waitFor({state:'detached'});
 assert.deepEqual(errors,[]);
 console.log(engine,JSON.stringify({samples:frames.length,distinctSettleFrames:counts,maxOpacityStep:+delta(frames,2,fade).toFixed(3),grabbingCanceled:true,wheel:true}));
}finally{await browser.close();}
