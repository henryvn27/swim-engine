import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.HIGHWAY_BROWSER,headless:true,args:['--use-angle=metal']});
try {
 for(const [name,width,height] of [['phone',390,844],['landscape',844,390]]){
  const c=await b.newContext({viewport:{width,height},hasTouch:true,deviceScaleFactor:1});const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4419/')+'?seed=43&mode=patrol&inspect=1');await p.locator('body.ready').waitFor({timeout:50000});
  await p.locator('#charger-response').tap();await p.getByText('Close on the marked Porsche',{exact:true}).waitFor();
  assert.equal(await p.locator('canvas').getAttribute('data-player-lightbar'),'true');assert(await p.locator('#patrol-target-marker').isVisible());
  const hud=await p.locator('#pursuit-hud').boundingBox(),lights=await p.locator('#charger-response').boundingBox();assert(hud.x+hud.width<=lights.x||lights.x+lights.width<=hud.x||hud.y+hud.height<=lights.y||lights.y+lights.height<=hud.y,'HUD overlaps lights');
  await p.screenshot({path:'patrol-'+name+'.png'});
  await p.locator('#pause').tap();await p.locator('#pause-home').tap();
  assert(await p.locator('#home-mode').isVisible());
  assert.deepEqual(errors,[]);console.log(name+' tap lights and mode entry passed');
  await c.close();
 }
}finally {await b.close()}
