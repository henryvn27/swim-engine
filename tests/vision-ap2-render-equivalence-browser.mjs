import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
const records={};
try{
 for(const variant of ['control','materialcache']){
  const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic=empty&markings=dashed&laneChange=1&inspect=1&seed=43'+(variant==='control'?'&ap2perf=uncached':''));
  await p.locator('#vision-drive-inputs').waitFor({timeout:90000});records[variant]=[];
  for(const z of [0,150,600]){
   await p.evaluate(z=>window.__swimQA.visionPose({z}),z);
   await p.waitForFunction(()=>window.__swimQA.visionCameraBundle()?.frames.length===3);
   await p.waitForTimeout(750);
   const result=await p.evaluate(()=>({frames:window.__swimQA.visionCameraBundle().frames.map(f=>({id:f.id,rgba:Array.from(f.rgba)})),lane:window.__swimQA.visionEvidence()?.lane}));
   records[variant].push(result);await p.screenshot({path:'/private/tmp/swim-render-'+variant+'-'+z+'.png'});
  }
  assert.deepEqual(errors,[]);await p.close();
 }
 for(let k=0;k<records.control.length;k++)for(const f of records.control[k].frames){
  const g=records.materialcache[k].frames.find(g=>g.id===f.id);assert(g);let changed=0,total=0,max=0;
  for(let i=0;i<f.rgba.length;i++){const d=Math.abs(f.rgba[i]-g.rgba[i]);if(d)changed++;total+=d;max=Math.max(max,d);}
  console.log(JSON.stringify({station:k,camera:f.id,changed,meanAbs:total/f.rgba.length,max}));assert.equal(changed,0,'render cache must preserve consumed RGB');
 }
}finally{await browser.close()}
