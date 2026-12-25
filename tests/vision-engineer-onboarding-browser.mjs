import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright-core';
const engine=process.env.SWIM_ENGINE||'chromium';
const browser=await {chromium,webkit}[engine].launch({headless:true,executablePath:process.env.SWIM_BROWSER,...(engine==='chromium'?{args:['--use-angle=metal']}:{})});
const url=process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html';
const entry=()=>url+(url.includes('?')?'&':'?')+'vision=1&seed=43';
const cases=[['desktop',{width:1280,height:720},false],['phone',{width:390,height:844},true],['small-phone',{width:320,height:640},true],['short-landscape',{width:844,height:390},true]];
try{
 for(const [name,viewport,touch] of cases){
  if(process.env.SWIM_TEST_CASE&&process.env.SWIM_TEST_CASE!==name)continue;
  const p=await browser.newPage({viewport,hasTouch:touch,deviceScaleFactor:1}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const get=id=>p.locator('#'+id),open=id=>get(id).click();
  const still=async()=>{assert.equal(await get('vision-cluster-speed').textContent(),'0');assert.equal(await get('vision-start-ap').getAttribute('aria-pressed'),'false');};
  async function visiblePanel(id){
   const r=await get(id).boundingBox();assert(r, id+' visible');
   assert(r.x>=0&&r.y>=0&&r.x+r.width<=viewport.width+1&&r.y+r.height<=viewport.height+1,JSON.stringify({id,r,viewport}));
   const footer=get(id).locator(id==='vision-guide'?'.vision-project-link':'#vision-era-detail');
   await footer.scrollIntoViewIfNeeded();assert(await footer.isVisible());const close=get(id==="vision-guide"?"vision-guide-close":"vision-era-close");const c=await close.boundingBox();assert(c&&c.y>=r.y&&c.y+c.height<=r.y+r.height,"close stays visible while scrolling");
  }
  const capture=label=>process.env.SWIM_PROOF_DIR?p.screenshot({path:`${process.env.SWIM_PROOF_DIR}/onboarding-${engine}-${name}-${label}.png`}):Promise.resolve();
  await p.goto(entry(),{waitUntil:'domcontentloaded'});await get('vision-start-ap').waitFor({timeout:90000});await still();assert(!(await get('vision-parking-entry').isVisible()));assert(await get('vision-guide-button').isVisible());
  if(viewport.width<viewport.height)assert.equal(await get('world').getAttribute('data-camera-shot'),'chase');await capture('initial');
  await open('vision-guide-button');await visiblePanel('vision-guide');await still();
  assert.equal(await get('vision-guide').locator('a').getAttribute('href'),'/swim-fsd');
  await capture('guide');await p.keyboard.press('Escape');assert(!(await get('vision-guide').isVisible()));assert.equal(await p.evaluate(()=>document.activeElement.id),'vision-guide-button');
  if(name==='desktop'){
   await p.keyboard.down('w');
   try{await p.waitForFunction(()=>Number(document.querySelector('#vision-cluster-speed').textContent)>0,{},{timeout:15000});}finally{await p.keyboard.up('w');}
   assert.equal(await get('vision-start-ap').getAttribute('aria-pressed'),'false','manual input after guide does not engage assist');
   await p.keyboard.press('r');await p.waitForFunction(()=>document.querySelector('#vision-cluster-speed').textContent==='0',{},{timeout:15000});
  }
  await open('vision-era');await visiblePanel('vision-eras');await still();assert.equal(await get('vision-era-early').locator('small').textContent(),'Playable');assert.equal(await get('vision-eras').locator('li').first().locator('small').textContent(),'Not released');
  await capture('versions');await p.keyboard.press('Escape');assert(!(await get('vision-eras').isVisible()));
  await open('vision-era');await open('vision-era-hw2');await p.waitForURL(/ap=2/);await get('vision-start-ap').waitFor({timeout:90000});await still();assert(await get('vision-parking-entry').isVisible());
  for(const id of ['vision-guide-button','vision-parking-entry','vision-scenario-button','pause']){const r=await get(id).boundingBox();assert(r&&r.x>=0&&r.y>=0&&r.x+r.width<=viewport.width+1&&r.y+r.height<=viewport.height+1, id+' fits');}
  if(name==='small-phone'){const hud=await get('vision-shelf').boundingBox(),input=await get('vision-drive-inputs').boundingBox();await capture('ap2');assert(hud.y+hud.height<=input.y+1,JSON.stringify({hud,input}));}
  await capture('ap2');await open('vision-parking-entry');await get('vision-parking-shelf').waitFor();assert.equal(await get('vision-parking-speed').textContent(),'0.0');assert.equal(await get('vision-parking-status').textContent(),'Ready');
  await p.locator('[data-park-mode=perpendicular]').click();await get('vision-autopark-start').waitFor();assert.equal(await get('vision-parking-speed').textContent(),'0.0');assert.equal(await get('vision-autopark-start').textContent(),'Find space & park');await capture('parking');
  await open('vision-parking-back');await get('vision-start-ap').waitFor();await still();
  if(name==='desktop'){
   await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled,{},{timeout:30000});await open('vision-start-ap');
   await p.waitForFunction(()=>document.querySelector('#vision-start-ap').getAttribute('aria-pressed')==='true'&&Number(document.querySelector('#vision-cluster-speed').textContent)>=30,{},{timeout:30000});
   await p.waitForFunction(()=>!document.querySelector('#vision-lane-left').disabled&&!document.querySelector('#vision-lane-right').disabled,{},{timeout:30000});
   await p.locator('#vision-sensors figure[data-camera=front-wide]').click();assert.equal(await get('vision-sensors').getAttribute('data-primary-view'),'front-wide');await p.locator('#vision-sensors figure[data-camera=chase]').click();
   await capture('drive');await open('vision-start-ap');assert.equal(await get('vision-start-ap').getAttribute('aria-pressed'),'false');
  }
  await open('vision-scenario-button');assert(await p.locator('[data-scenario=parking]').isVisible());await p.keyboard.press('Escape');
  await p.keyboard.press('Escape');await get('pause-menu').waitFor();assert(await get('vision-project-back').isVisible());assert.equal(await get('vision-project-back').getAttribute('href'),'/swim-fsd');await p.keyboard.press('Tab');await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.id),'vision-project-back');assert.deepEqual(errors,[]);
  console.log(engine,name,'PASS: menus fit, guide keyboard, AP2 parking is stopped, original route and exit retained');await p.close();
 }
}finally{await browser.close()}
