import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright-core';
const base=process.env.SWIM_URL??'http://127.0.0.1:4498/games/swim/';
const engine=process.argv[2]??'chromium';
const browser=await {chromium,webkit}[engine].launch({headless:true,executablePath:process.env.SWIM_BROWSER,...engine==='chromium'?{args:['--use-angle=metal']}:{ }});
try {
 for(const [view,touch] of [[{width:1280,height:760},false],[{width:390,height:844},true],[{width:844,height:390},true]]){
  const p=await browser.newPage({viewport:view,hasTouch:touch});const failures=[];
  p.on('pageerror',e=>failures.push(e.message));await p.goto(base);
  await p.locator('body.ready').waitFor({timeout:65000});
  assert(await p.getByRole('group',{name:'Game mode',exact:true}).isVisible());
  const controls=p.getByRole('dialog',{name:'How to drive'});
  await p.locator('#home-controls').click();await controls.waitFor();
  assert(await controls.getByRole('heading',{name:touch?'Touch controls':'Keyboard controls'}).isVisible());
  assert.equal(await controls.getByRole('tab').count(),0);
  if(touch)await controls.getByRole('button',{name:'Back to main menu'}).click();
  else await p.keyboard.press('Escape');
  await controls.waitFor({state:'hidden'});
  assert.equal(await p.evaluate(()=>document.activeElement.id),'home-controls');
  await p.getByRole('button',{name:'Drive now',exact:true}).click();
  const prompt=p.locator('#drive-prompt');await prompt.waitFor();
  const cue=touch?prompt.locator('.drive-touch'):prompt.locator('.drive-keyboard');
  assert(await cue.isVisible());
  assert.match(await cue.innerText(),/steer/i);
  assert(await p.locator('#pause').getByText('Pause',{exact:true}).isVisible());
  if(touch&&view.width>400){
   await p.keyboard.press('Tab');
   assert(await prompt.locator('.drive-keyboard').isVisible(),'An iPad keyboard switches the cue without disabling touch');
   assert(await p.locator('#touch [data-input="throttle"]').isVisible());
  }
  await p.locator('#pause').click();const pause=p.getByRole('dialog',{name:'Paused'});await pause.waitFor();
  await pause.getByRole('button',{name:'Controls',exact:true}).click();await controls.waitFor();
  assert.equal(await controls.getByRole('button',{name:'Resume drive'}).count(),0);
  await controls.getByRole('button',{name:'Back to pause'}).click();
  assert.equal(await p.evaluate(()=>document.activeElement.id),'pause-controls');
  assert(await pause.isVisible());
  await pause.getByRole('button',{name:'Main menu',exact:true}).click();
  assert(!(await p.locator('#swim-confirm').isVisible()));
  assert(await p.getByRole('button',{name:'Drive now',exact:true}).isVisible());
  assert.deepEqual(failures,[]);
  if(process.env.SWIM_CONTROLS_PROOF)await p.screenshot({path:process.env.SWIM_CONTROLS_PROOF+'/'+engine+'-'+view.width+'.png'});
  await p.close();
 }
 console.log(engine+': first-drive cues, touch/keyboard, one-step pause help, Back, Resume and direct exit passed.');
}finally{await browser.close();}
