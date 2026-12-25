import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{}),args:['--enable-webgl','--ignore-gpu-blocklist']});
const errors=[],base=process.env.ATLANTA_NAV_BASE||'http://127.0.0.1:4477',out=process.env.ATLANTA_NAV_PROOF_DIR||'/tmp';
try{
 for(const [label,vp] of [['desktop',{width:1440,height:900}],['mobile',{width:390,height:844}]]){
  const ctx=await browser.newContext({viewport:vp,isMobile:label==='mobile',hasTouch:label==='mobile',deviceScaleFactor:1}),p=await ctx.newPage();
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base+'/atlanta-drive.html?place=tech&stream=1&graphics=rendered',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.atlantaDriveQA?.pose().wheels.length===4,{timeout:60000});
  await p.getByRole('button',{name:'Open navigation map'}).click();
  await p.getByText('12,792 mapped destinations').waitFor({timeout:30000});
  await p.waitForTimeout(800);
  const start=await p.evaluate(()=>atlantaDriveQA.pose());
  await p.screenshot({path:out+'/swim-atlanta-destination-'+label+'-categories.png'});
  const gas=p.getByRole('button',{name:'Gas',exact:true});await gas.click();
  await p.getByText('Nearest mapped gas').waitFor();
  assert(await p.locator('.atl-result').count()>2);assert((await p.locator('.atl-result').allTextContents()).every(s=>!s.includes('Southern Company Gas')&&!s.includes('Airgas')));
  await p.screenshot({path:out+'/swim-atlanta-destination-'+label+'-gas.png'});
  const box=p.getByRole('searchbox',{name:'Search destinations'});
  await box.fill('coffee near me');await p.getByText('Nearest mapped coffee').waitFor();
  assert(await p.locator('.atl-result').count()>2);
  await box.fill('McDonalds');await p.getByRole('button',{name:/^McDonald's/}).first().waitFor();
  await box.fill('Ponce City Market');
  if(label==='desktop')await box.press('Enter');else await p.getByRole('button',{name:/^Ponce City Market/}).first().click();
  await p.getByRole('heading',{name:'Ponce City Market',exact:true}).waitFor();
  await p.getByRole('button',{name:'Directions',exact:true}).click();
  await p.getByRole('button',{name:'Start guidance'}).waitFor({timeout:45000});
  assert(Number(await p.locator('.atl-nav-map').getAttribute('data-route-rendered'))>100);
  await p.screenshot({path:out+'/swim-atlanta-destination-'+label+'-route.png'});
  const end=await p.evaluate(()=>atlantaDriveQA.pose());
  assert(Math.hypot(start.x-end.x,start.z-end.z)<.05);
  await p.getByRole('button',{name:'Start guidance'}).click();
  await p.locator('.atl-guidance').waitFor();
  assert(!await p.locator('dialog').isVisible());
  await p.getByRole('button',{name:'Cancel navigation'}).click();
  assert(!await p.locator('.atl-guidance').isVisible());
  console.log(label,'categories, aliases, select, route graph rendered, pause stable and cancel PASS');
  await ctx.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
