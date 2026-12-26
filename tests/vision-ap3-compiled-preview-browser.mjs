// Compiled default and opt-in builds, not a Vite DEV server; no QA globals.
import assert from 'node:assert/strict';import fs from 'node:fs';import {chromium} from 'playwright-core';
const normal=process.env.SWIM_DEFAULT_URL,preview=process.env.SWIM_PREVIEW_URL;assert(normal&&preview,'Provide the two isolated built app URLs');
const out=process.env.SWIM_OUT||'/tmp/swim-ap3-compiled-preview';fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:process.platform==='darwin'?['--use-angle=metal']:[]});
const query='?seed=43&inspect=1&navCourse=1&traffic=empty&paintFixture=end&ap2side=0&ap2narrow=0&ap2gyro=0';
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 const loaded=async()=>{await p.locator('#vision-drive-inputs').waitFor({timeout:90000});assert.equal(await p.evaluate(()=>typeof window.__swimQA),'undefined');};
 await p.goto(normal+query+'&ap=3');await loaded();assert.equal(await p.locator('#vision-title').textContent(),'Autopilot 7.0');assert.equal(await p.locator('body').getAttribute('data-route'),'connector');assert.equal(await p.locator('#vision-sensors figure').count(),1);
 await p.locator('#vision-era').click();assert(!await p.locator('#vision-era-nav').isVisible());assert(await p.locator('#vision-era-nav-future').isVisible());assert(!await p.locator('#vision-nav-limitation').isVisible());
 await p.locator('#vision-era-hw2').click();await p.waitForURL(/ap=2/);await loaded();assert.equal(await p.locator('#vision-title').textContent(),'Enhanced Autopilot');assert.equal(await p.locator('body').getAttribute('data-route'),'connector');assert.equal(await p.locator('#vision-sensors canvas').count(),8);assert(!await p.locator('#vision-nav-limitation').isVisible());
 await p.goto(preview+query);await loaded();assert.equal(await p.locator('#vision-title').textContent(),'Autopilot 7.0');assert.equal(await p.locator('body').getAttribute('data-route'),'connector');
 await p.locator('#vision-era').click();assert(await p.locator('#vision-era-nav').isVisible());assert.match(await p.locator('#vision-era-nav').textContent(),/Beta/);await p.locator('#vision-era-nav').click();await p.waitForURL(/ap=3/);await loaded();assert.equal(await p.locator('#vision-title').textContent(),'Navigate on Autopilot');assert.equal(await p.locator('body').getAttribute('data-route'),'navigation');assert(await p.locator('#vision-nav-limitation').isVisible());assert.match(await p.locator('#vision-nav-limitation').textContent(),/wet-night.*disengage both assists/i);
 await p.waitForFunction(()=>[...document.querySelectorAll('#vision-sensors canvas')].length===8&&[...document.querySelectorAll('#vision-sensors canvas')].every(e=>Number(e.dataset.capture)>0),{},{timeout:30000});
 await p.locator('#vision-nav-map-open').click();await p.locator('#vision-nav-map-mode-start').click();await p.getByRole('button',{name:'Start: Connector south',exact:true}).click();await p.getByRole('button',{name:'Destination: Downtown',exact:true}).click();await p.screenshot({path:out+'/plan.png'});await p.locator('#vision-nav-map-apply').click();await p.waitForFunction(()=>!document.querySelector('#vision-start-ap').disabled,{},{timeout:30000});
 await p.locator('#vision-cruise-speed').fill('40');await p.locator('#vision-cruise-speed').press('Tab');await p.locator('#vision-start-ap').click();await p.locator('#vision-nav-enable').click();
 let confirmed=0,complete=false,signalWas='off',merges=0;const trace=[];
 for(let i=0;i<1800;i++){
  const s=await p.evaluate(()=>({mph:Number(document.querySelector('#vision-cluster-speed').textContent),as:document.querySelector('#vision-engage').getAttribute('aria-pressed'),cc:document.querySelector('#vision-cruise').getAttribute('aria-pressed'),signal:document.body.dataset.visionSignal??'off',status:document.querySelector('#vision-status').textContent,nav:document.querySelector('#vision-nav-maneuver').textContent,debug:typeof window.__swimQA}));trace.push(s);if(signalWas!=='off'&&s.signal==='off'&&s.status==='Lane change complete')merges++;if(s.status==='Lane change complete'&&trace.at(-2)?.status!=='Lane change complete'&&signalWas==='off')merges++;signalWas=s.signal;
  if(s.nav==='Route complete'){complete=true;break;}
  if(s.as!=='true'||s.cc!=='true')break;
  if(s.signal==='off'&&await p.locator('#vision-nav-suggestion').isVisible()&&(await p.locator('#vision-nav-reason').textContent()).includes('follow route')){try{await p.locator('#vision-nav-accept').click({timeout:1000});confirmed++;}catch(e){if(e.name!=='TimeoutError')throw e;}}
  await p.waitForTimeout(100);
 }
 await p.screenshot({path:out+'/final.png'});fs.writeFileSync(out+'/trace.json',JSON.stringify({trace,errors,confirmed,merges,complete},null,2));console.log(JSON.stringify({last:trace.at(-1),errors,confirmed,merges,complete}));assert.deepEqual(errors,[]);assert(trace.every(s=>s.debug==='undefined'&&s.as==='true'&&s.cc==='true'));assert(trace.some(s=>s.mph>30));assert(complete&&confirmed>=2&&merges>=2,'compiled preview must actually finish route through visible controls');
 await p.close();
}finally{await browser.close();}
