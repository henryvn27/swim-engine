import {chooseCard} from './choose-selector-card.mjs';
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright-core';
const root=process.env.SWIM_URL||'http://127.0.0.1:4486/';
const engine=process.argv[2]||'chromium';
const browser=await {chromium,webkit}[engine].launch({executablePath:process.env.SWIM_BROWSER,headless:true,...engine==='chromium'?{args:['--use-angle=metal']}:{ }});
try{
 for(const [name,viewport,touch] of [['desktop',{width:1280,height:760},false],['phone',{width:390,height:844},true],['small phone',{width:320,height:640},true],['landscape',{width:844,height:390},true]]){
  const page=await browser.newPage({viewport,hasTouch:touch});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(root+'?seed=43');await page.locator('body.ready').waitFor({timeout:65000});
  await page.evaluate(()=>document.fonts.ready);
  await page.waitForFunction(()=>{
   const canvas=document.querySelector('#world'),data=canvas.dataset.previewCarBox;
   if(!data)return false;
   const [x,y,w,h]=JSON.parse(data),view=canvas.getBoundingClientRect(),stage=document.querySelector('#home-car-stage').getBoundingClientRect();
   return Math.abs(view.left+x+w/2-(stage.left+stage.width/2))<1&&Math.abs(view.top+y+h/2-(stage.top+stage.height/2))<1;
  },{},{timeout:5000});
  const framing=await page.evaluate(()=>{
   const canvas=document.querySelector('#world'),[x,y,width,height]=JSON.parse(canvas.dataset.previewCarBox);
   const cv=canvas.getBoundingClientRect(),stage=document.querySelector('#home-car-stage').getBoundingClientRect();
   const car={left:cv.left+x,right:cv.left+x+width,top:cv.top+y,bottom:cv.top+y+height};
   const intersects=r=>car.left<r.right&&car.right>r.left&&car.top<r.bottom&&car.bottom>r.top;
   return {centered:Math.abs((car.left+car.right-stage.left-stage.right)/2)<1&&Math.abs((car.top+car.bottom-stage.top-stage.bottom)/2)<1,
    fits:car.left>=stage.left&&car.right<=stage.right&&car.top>=stage.top&&car.bottom<=stage.bottom,
    overlaps:[...document.querySelectorAll('#drive-home :is(h1,button:not([data-card-outside]),.mode-caption,.setup-field)')].some(el=>el.getClientRects().length&&intersects(el.getBoundingClientRect()))};
  });
  assert.deepEqual(framing,{centered:true,fits:true,overlaps:false},'The real background car is centered in the UI-free stage');
  if(process.env.SWIM_MENU_PROOF)await page.screenshot({path:process.env.SWIM_MENU_PROOF+'/'+name+'-home.png'});
  const daily=await page.locator('#home-daily').boundingBox(),links=await page.locator('#home-links').boundingBox();
  assert(daily&&links&&Math.abs(daily.width-links.width)<1,'Daily Swim matches the menu-button rail');
  const drive=page.getByRole('button',{name:'Drive now',exact:true});
  const group=name=>page.getByRole('group',{name,exact:true});
  const time=group('Time'),world=group('World'),weather=group('Weather');
  for(const row of [world,weather,time]){
   assert(await row.isVisible(),'Drive conditions are visible without entering Game mode');
   const box=await row.boundingBox();const db=await drive.boundingBox();
   assert(box&&db&&(box.y>=db.y+db.height||box.y+box.height<=db.y||box.x>=db.x+db.width||box.x+box.width<=db.x));
  }
  assert(await page.evaluate(()=>document.querySelector('#drive-home').scrollWidth===document.querySelector('#drive-home').clientWidth));
  const pine=world.getByRole('button',{name:'Pine County'});
  if(touch){await pine.tap();await weather.getByRole('button',{name:'Rain'}).tap();await time.getByRole('button',{name:'Night'}).tap();}
  else{
   await world.getByRole('button',{name:'Connector'}).focus();
   await page.keyboard.press('ArrowRight');assert.equal(await pine.getAttribute('aria-pressed'),'true');
   await weather.getByRole('button',{name:'Rain'}).click();
   await time.getByRole('button',{name:'Night'}).click();
  }
  assert.equal(await page.locator('body').getAttribute('data-route'),'connector','the active simulation should not change before Drive now');
  assert.equal(await page.locator('#drive-home').getAttribute('data-preview-world'),'rural');
  const modeRow=page.getByRole('group',{name:'Game mode',exact:true});
  assert(await modeRow.isVisible(),'Modes are on the main menu');
  const startBox=await drive.boundingBox();
  assert(startBox.y>=0&&startBox.y+startBox.height<=viewport.height,'Drive now fits without scrolling');
  assert(await modeRow.evaluate(el=>el.classList.contains('swiper-cards')),'Main selector uses Cards');
  assert.equal(await modeRow.locator('button').count(),4);
  const selected=modeRow.locator('button[aria-pressed="true"]');
  const railBox=await modeRow.boundingBox();
  if(name==='desktop'){
   const titleBox=await page.locator('.home-mark').boundingBox();
   assert(railBox.x>titleBox.x+titleBox.width,'Desktop carousel is right of the SWIM mark and setup');
  }
  assert(railBox.y+railBox.height<=startBox.y&&startBox.y-(railBox.y+railBox.height)<=55,'Drive now stays just below the mode picker');
  assert(await selected.locator('.mode-card-face').evaluate(el=>getComputedStyle(el).backgroundImage.includes('mode-endless')),'The main card shows real gameplay art');
  assert.equal(await selected.getAttribute('data-choice'),'endless');
  await chooseCard(page,'#home-mode','data-choice','group');
  assert.equal(await selected.getAttribute('data-choice'),'group');
  assert.equal(await modeRow.locator('button:not([data-card-outside])').count(),3,'Only the current mode and its two neighbors are visible');
  assert.equal(await page.locator('body').getAttribute('data-drive-mode'),'endless','Picking a mode does not start it');
  assert.equal(await pine.getAttribute('aria-pressed'),'true');
  assert.equal(await weather.getByRole('button',{name:'Rain'}).getAttribute('aria-pressed'),'true');
  assert.equal(await time.getByRole('button',{name:'Night'}).getAttribute('aria-pressed'),'true');
  if(process.env.SWIM_MENU_PROOF)await page.screenshot({path:process.env.SWIM_MENU_PROOF+'/'+name+'-mode.png'});
  await drive.click();
  assert.equal(await page.locator('body').getAttribute('data-route'),'rural');
  assert.equal(await page.locator('body').getAttribute('data-drive-mode'),'group');
  await page.locator('#pause').click();
  await page.locator('#pause-home').click();
  assert.equal(await pine.getAttribute('aria-pressed'),'true');
  assert.equal(await weather.getByRole('button',{name:'Rain'}).getAttribute('aria-pressed'),'true');
  assert.equal(await time.getByRole('button',{name:'Night'}).getAttribute('aria-pressed'),'true');
  if(name==='desktop'){
   await page.reload();await page.locator('body.ready').waitFor({timeout:65000});
   assert.equal(await pine.getAttribute('aria-pressed'),'true');
   assert.equal(await weather.getByRole('button',{name:'Rain'}).getAttribute('aria-pressed'),'true');
   assert.equal(await time.getByRole('button',{name:'Night'}).getAttribute('aria-pressed'),'true');
   await page.evaluate(()=>localStorage.setItem('swim.last-drive-mode.v1','cruise'));
   await page.reload();await page.locator('body.ready').waitFor({timeout:65000});
   assert.equal(await page.locator('#home-mode [data-choice=cruise]').count(),0);
   assert.equal(await page.locator('#home-mode [data-choice=endless]').getAttribute('aria-pressed'),'true');
   await page.goto(root+'?mode=cruise');await page.locator('body.ready').waitFor({timeout:65000});
   assert.equal(await page.locator('body').getAttribute('data-drive-mode'),'endless');
   await page.goto(root+'?challenge=daily');await page.locator('body.ready').waitFor({timeout:65000});
   assert(await page.getByRole('button',{name:'Start Daily Swim',exact:true}).isVisible());
   assert.equal(await world.count(),0,'A fixed Daily challenge must not allow changing its conditions');
  }
  assert.deepEqual(errors,[]);await page.close();console.log(engine,name,'visible conditions, input, carousel and persistence PASS');
 }
}finally{await browser.close();}
