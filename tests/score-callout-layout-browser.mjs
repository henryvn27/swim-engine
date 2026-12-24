import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright-core';
const type=process.env.SWIM_ENGINE==='webkit'?webkit:chromium;
const b=await type.launch({headless:true,...(type===chromium&&process.env.SWIM_BROWSER?{executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']}:{} )});
try{
 for(const [width,height,touch] of [[1280,760,false],[390,844,true],[320,640,true],[844,390,true]]){
  const p=await b.newPage({viewport:{width,height},hasTouch:touch});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(new URL('/?mode=endless&seed=43',process.env.SWIM_URL).href);
  await p.locator('body.ready').waitFor({timeout:90000});
  const layout=await p.evaluate(()=>{
   const el=document.querySelector('#callout');el.hidden=false;el.dataset.kind='pass';
   document.querySelector('#callout-points').textContent='+1,234';
   document.querySelector('#callout-label').textContent='Clean pass';
   const rect=e=>e.getBoundingClientRect().toJSON(),r=rect(el);
   const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
   return {rect:r,blocks:[...document.querySelectorAll('#touch button,.speed')].filter(e=>e.getBoundingClientRect().width&&getComputedStyle(e).visibility!=='hidden').filter(e=>overlaps(r,rect(e))).map(e=>e.textContent),pointer:getComputedStyle(el).pointerEvents};
  });
  console.log(JSON.stringify({width,height,...layout}));
  assert(layout.rect.y>=height*.66,'callout below driving horizon');
  assert(layout.rect.bottom<=height&&layout.rect.left>=0&&layout.rect.right<=width);
  assert.deepEqual(layout.blocks,[],'no overlapping controls or speed readout');
  assert.equal(layout.pointer,'none');assert.deepEqual(errors,[]);
  if(process.env.SWIM_FIRE_PROOF_DIR)await p.screenshot({path:process.env.SWIM_FIRE_PROOF_DIR+'/callout-'+width+'.png'});
  await p.close();
 }
}finally{await b.close();}
