import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright-core';
const base=process.env.SWIM_URL||'http://127.0.0.1:4486/';
const browser=await chromium.launch({executablePath:process.env.SWIM_BROWSER,headless:true,args:['--use-angle=metal']});
try{
 for(const [name,viewport,touch] of [['desktop',{width:1280,height:760},false],['phone',{width:390,height:844},true]]){
  const p=await browser.newPage({viewport,hasTouch:touch}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base+'?seed=43');await p.locator('body.ready').waitFor({timeout:65000});
  const menu=p.getByRole('region',{name:'SWIM main menu'}),canvas=p.locator('#world');
  await p.locator('#drive-home[data-live-preview]').waitFor({timeout:4000});
  const clip=touch?{x:0,y:0,width:390,height:330}:{x:560,y:0,width:720,height:760};
  const visual=async()=>createHash('sha256').update(await p.screenshot({clip})).digest('hex');
  let before=await visual();
  for(const [field,choice,attr,val] of [
   ['World','Pine County','data-preview-route','rural'],
   ['Time','Day','data-time-of-day','day'],
   ['Weather','Rain','data-weather','rain'],
   ['Weather','Snow','data-weather','snow'],
   ['Time','Night','data-time-of-day','night']
  ]){
   const b=menu.getByRole('group',{name:field,exact:true}).getByRole('button',{name:choice,exact:true});
   if(touch)await b.tap();else await b.click();
   await canvas.and(p.locator('#world['+attr+'="'+val+'"]')).waitFor();
   const after=await visual();assert.notEqual(after,before,field+' selection must redraw unobscured scene pixels');
   assert.equal(await p.locator('body').getAttribute('data-route'),'connector');
   assert.equal(await p.locator('#distance').textContent(),'0.00 mi');
   assert(await menu.isVisible(),'selecting conditions must not enter the run');
   before=after;
   if(process.env.SWIM_PREVIEW_PROOF)await p.screenshot({path:process.env.SWIM_PREVIEW_PROOF+'/'+name+'-'+field.toLowerCase()+'-'+val+'.png'});
  }
  await menu.getByRole('button',{name:'Drive now',exact:true}).click();
  assert(!(await menu.isVisible()));assert.equal(await p.locator('body').getAttribute('data-route'),'rural');
  await p.locator('#pause').click();
  const paused=p.getByRole('dialog',{name:'Paused'});
  before=await visual();
  await paused.getByRole('group',{name:'Time'}).getByRole('button',{name:'Day',exact:true}).click();
  await p.locator('#world[data-time-of-day=day]').waitFor();
  assert.notEqual(await visual(),before);
  assert(await paused.isVisible());assert.equal(await p.locator('#distance').textContent(),'0.00 mi');
  assert.deepEqual(errors,[]);await p.close();console.log(name,'actual unobscured pixels change for world, weather, time before driving and while paused PASS');
 }
}finally{await browser.close();}
