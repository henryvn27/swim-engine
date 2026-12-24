import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';

const root=process.env.SWIM_URL||'http://127.0.0.1:4457/';
const browser=await chromium.launch({executablePath:process.env.HIGHWAY_BROWSER,headless:true,args:['--use-angle=metal']});
try{
 for(const id of ['i3','defender']){
  const page=await browser.newPage(id==='i3'?{viewport:{width:1280,height:760}}:{viewport:{width:1024,height:768},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>requests.push([r.url(),r.resourceType()]));
  await page.addInitScript(car=>{
   localStorage.setItem('swim.profile.v2',JSON.stringify({version:3,selected:car,owned:['porsche','i3','defender'],wallet:3000,lifetime:3000,paints:['red','blue'],carPaint:{[car]:'blue'},upgrades:{[car]:{power:2}},equipped:{[car]:true},quality:'compatibility'}));
  },id);
  await page.goto(root+'?seed=43');await page.locator('body.ready').waitFor({timeout:60000});
  await page.locator('#home-garage').click();
  assert.equal(await page.locator('#garage-cars [data-player-car=i3],[data-player-car=defender]').count(),0);
  assert.equal(await page.locator('canvas').getAttribute('data-player-model'),'porsche');
  await page.locator('#garage-back').click();await page.locator('#home-play').click();

  const save=await page.evaluate(()=>JSON.parse(localStorage.getItem('swim.profile.v2')));
  assert.equal(save.selected,'porsche');
  assert(save.owned.includes(id));
  assert.equal(save.carPaint[id],'blue');
  assert.equal(save.upgrades[id].power,2);
  assert.equal(save.equipped[id],true);
  assert(!requests.some(([url,type])=>type!=='script'&&/(bmw-i3|defender-110).*\.glb/.test(url)),'no boot asset request for retired cars: '+JSON.stringify(requests.filter(([url])=>/(bmw-i3|defender-110)/.test(url))));
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(id+' hidden from Garage and boot assets; historic ownership survives');
 }
}finally{await browser.close()}
