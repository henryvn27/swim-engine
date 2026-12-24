import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright-core';
const base=process.env.SWIM_URL||'http://127.0.0.1:4592/';
const engine=process.env.SWIM_ENGINE||'chromium';
const browser=await {chromium,webkit}[engine].launch({executablePath:process.env.SWIM_BROWSER,headless:true,...engine==='chromium'?{args:['--use-angle=metal']}:{}});

try{
 for(const [name,viewport,hasTouch] of [['desktop',{width:1280,height:760},false],['phone',{width:390,height:844},true]]){
  const p=await browser.newPage({viewport,hasTouch});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base+'?seed=43');await p.locator('body.ready').waitFor({timeout:50000});
  await p.evaluate(()=>document.fonts.ready);
  await p.waitForFunction(()=>!!document.querySelector('#world').dataset.previewCarBox);
  const conditions=(row,label)=>p.getByRole('group',{name:row,exact:true}).getByRole('button',{name:label,exact:true});
  const read=label=>p.evaluate(label=>{
   const svg=document.querySelector('#world'),data=JSON.parse(svg.dataset.previewCarBox),view=svg.getBoundingClientRect();
   const stage=document.querySelector('#home-car-stage').getBoundingClientRect();
   const [x,y,w,h]=data;
   const car={left:view.left+x,right:view.left+x+w,top:view.top+y,bottom:view.top+y+h};
   const intersects=r=>car.left<r.right&&car.right>r.left&&car.top<r.bottom&&car.bottom>r.top;
   return {label,route:svg.dataset.previewRoute,box:data.map(n=>+n.toFixed(4)),stage:[stage.x,stage.y,stage.width,stage.height].map(n=>+n.toFixed(4)),
    centered:Math.abs((car.left+car.right-stage.left-stage.right)/2)<1&&Math.abs((car.top+car.bottom-stage.top-stage.bottom)/2)<1,
    overlaps:[...document.querySelectorAll('#drive-home :is(h1,button:not([data-card-outside]),.mode-caption,.setup-field)')].some(el=>el.getClientRects().length&&intersects(el.getBoundingClientRect()))};
  },label);
  const frames=[await read('Connector initial')];
  for(const [group,choice,route] of [
   ['World','Pine County','rural'],['Weather','Rain','rural'],['Time','Night','rural'],
   ['World','Connector','connector'],['Weather','Snow','connector'],['Time','Sunset','connector'],
   ['World','Pine County','rural'],['Weather','Dry','rural'],['Time','Day','rural'],
   ['World','Connector','connector']]){
   const option=conditions(group,choice);
   if(hasTouch)await option.tap();else await option.press('Enter');
   await p.waitForFunction(route=>document.querySelector('#world').dataset.previewRoute===route&&!!document.querySelector('#world').dataset.previewCarBox,route);
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   frames.push(await read(choice));
   if(process.env.SWIM_MENU_PROOF&&group==='World')await p.screenshot({path:process.env.SWIM_MENU_PROOF+'/'+name+'-'+frames.length+'.png'});
  }
  console.log(engine,name,JSON.stringify(frames));
  if(process.env.BASELINE!=='1'){
   const baseline=frames[0].box;
   for(const f of frames){
    assert(f.centered&&!f.overlaps,'Car must remain centered and clear of the menu: '+f.label);
    assert(f.box.every((n,i)=>Math.abs(n-baseline[i])<.12),'Preview projection shifted after '+f.label+': '+f.box+' vs '+baseline);
   }
   const canvas=p.locator('#world');
   await p.locator('#home-play').press('Enter');
   await p.waitForFunction(()=>!document.querySelector('#drive-home').classList.contains('live-preview')&&!document.querySelector('#world').dataset.previewCarBox);
   await p.keyboard.down('w');await p.waitForFunction(()=>+document.querySelector('#speed').textContent>5);await p.keyboard.up('w');
   assert(['chase','arrival'].includes(await canvas.getAttribute('data-camera-shot')));
   await p.keyboard.down('d');await p.waitForTimeout(110);await p.keyboard.up('d');
   await p.locator('#pause').press('Enter');await p.locator('#pause-home').press('Enter');
   await p.waitForFunction(()=>{
    const view=document.querySelector('#world'),stage=document.querySelector('#home-car-stage').getBoundingClientRect();
    if(!view.dataset.previewCarBox)return false;
    const [x,y,w,h]=JSON.parse(view.dataset.previewCarBox),bounds=view.getBoundingClientRect();
    return Math.abs(bounds.left+x+w/2-stage.left-stage.width/2)<1
       &&Math.abs(bounds.top+y+h/2-stage.top-stage.height/2)<1;
   });
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const restored=await read('Return from a running drive');
   assert(restored.centered&&!restored.overlaps,JSON.stringify(restored));
   assert(restored.box.slice(2).every((n,i)=>Math.abs(n-baseline[i+2])<.12),'Driving camera, steering or wheel roll leaked into the menu: '+JSON.stringify(restored));
  }
  assert.deepEqual(errors,[]);await p.close();
 }
}finally{await browser.close();}
