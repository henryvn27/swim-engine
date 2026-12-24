// Live black-box check: compare the annotation's centerline to real rendered
// white paint with the overlay temporarily hidden. No map or authored slot
// positions are used by this visual test.
import assert from 'node:assert/strict';import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
const cases=JSON.parse(process.env.SWIM_PARK_CASES||'[[43],[67,3.6,-17,0.14]]');
try{
 for(const [seed,x,z,yaw] of cases){
  const p=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4397/fsd.html')+'?vision=1&ap=2&traffic=empty&markings=dashed&laneChange=1&inspect=1&seed='+seed);
  await p.locator('#vision-drive-inputs').waitFor({timeout:90000});await p.locator('#vision-scenario-button').click();await p.locator('[data-scenario=parking]').click();await p.locator('#vision-parking-shelf').waitFor();
  await p.locator('[data-park-mode=perpendicular]').click();
  if(Number.isFinite(x)){await p.evaluate(({x,z,yaw})=>window.__swimQA.visionPose({x,z,yaw}),{x,z,yaw});await p.waitForTimeout(1000);}
  await p.locator('#vision-autopark-start').click();await p.waitForFunction(()=>window.__swimQA.autoparkReport()?.state==='complete',{},{timeout:90000});
  await p.waitForTimeout(500);
  const state=await p.evaluate(()=>{const q=window.__swimQA,o=document.querySelector('#vision-parking-plan-overlay'),path=o.querySelector('.parking-space-highlight'),matrix=path.getScreenCTM();
   const values=(path.getAttribute('d').match(/-?\d+(\.\d+)?/g)||[]).map(Number);const points=[];
   for(let i=0;i<values.length;i+=2){const v=new DOMPoint(values[i],values[i+1]).matrixTransform(matrix);points.push([v.x,v.y]);}
   return{state:q.autoparkReport()?.state,report:q.autoparkReport(),snapshot:q.snapshot(),impacts:q.snapshot().impacts,points,visible:!o.hasAttribute('hidden')};
  });
  const dir=process.env.SWIM_PROOF_DIR;if(dir){mkdirSync(dir,{recursive:true});writeFileSync(dir+'/'+seed+'-state.json',JSON.stringify(state));await p.screenshot({path:dir+'/'+seed+'-overlay.png'});}
  assert.equal(state.state,'complete');assert.equal(state.impacts,0);assert(state.visible);assert(state.points.length>=4&&state.points.length%2===0,JSON.stringify(state.report.paintPlan));
  const overlay=p.locator('#vision-parking-plan-overlay');await overlay.evaluate(e=>e.style.visibility='hidden');const png=await p.screenshot();if(dir)writeFileSync(dir+'/'+seed+'-clean.png',png);await overlay.evaluate(e=>e.style.removeProperty('visibility'));
  const measure=async (points,shift=0)=>p.evaluate(async({points,png,shift})=>{
   const im=new Image();im.src='data:image/png;base64,'+png;await im.decode();const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});ctx.canvas.width=im.width;ctx.canvas.height=im.height;ctx.drawImage(im,0,0);const data=ctx.getImageData(0,0,im.width,im.height).data;
   const result=[];
   for(let i=0;i<points.length;i+=2){
    const [a,b]=points.slice(i,i+2),dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy),nx=-dy/length,ny=dx/length,offsets=[];
    for(let step=15;step<89;step+=2){
     const t=step/100,x=a[0]+dx*t+shift,y=a[1]+dy*t;
     if(y>=600)continue;
     let best=null;for(let off=-35;off<=35;off++){
      const px=Math.round(x+nx*off),py=Math.round(y+ny*off);if(px<0||px>=im.width||py<0||py>=im.height)continue;
      const k=(py*im.width+px)*4,r=data[k],g=data[k+1],b=data[k+2];if(Math.max(r,g,b)-Math.min(r,g,b)<32&&(r+g+b)/3>=160&&(best===null||Math.abs(off)<Math.abs(best)))best=off;
     }
     if(best!==null)offsets.push(best);
    }
    offsets.sort((a,b)=>a-b);result.push({supported:offsets.length,median:offsets[Math.floor(offsets.length/2)],max:Math.max(...offsets.map(Math.abs))});
   }
   return result;
  },{points,png:png.toString('base64'),shift});
  const measured=await measure(state.points);
  assert(measured.every(r=>r.supported>=18&&Math.abs(r.median)<=3),JSON.stringify({seed,measured}));
  // Prove this would notice a screenshot-like horizontal displacement.
  const displaced=await measure(state.points,18);assert(displaced.some(r=>Math.abs(r.median)>8),JSON.stringify({seed,displaced}));
  console.log(JSON.stringify({seed,measured,displaced,errors}));
  assert.deepEqual(errors,[]);await p.close();
 }
}finally{await browser.close();}
