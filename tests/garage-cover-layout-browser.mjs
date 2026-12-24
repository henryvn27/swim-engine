import {chromium,webkit} from 'playwright-core';
import assert from 'node:assert/strict';
const engine=process.argv[2]??'chromium',label=process.env.SWIM_PROOF_LABEL||'after',proof=process.env.SWIM_PROOF;
const url=process.env.SWIM_URL||'http://127.0.0.1:4538/';
(async()=>{
 const b=await {chromium,webkit}[engine].launch({headless:true,executablePath:process.env.SWIM_BROWSER,...engine==='chromium'?{args:['--use-angle=metal']}:{ }});
 try{
  for(const [device,viewport,hasTouch] of [['desktop',{width:1280,height:760},false],['phone',{width:390,height:844},true],['small',{width:320,height:650},true],['landscape',{width:844,height:390},true]]){
   const p=await b.newPage({viewport,hasTouch});const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.goto(url+'?seed=43');
   await p.locator('body.ready').waitFor({timeout:60000});
   await p.locator('#home-garage').click();
   const deck=p.locator('#garage-cars'),selected=deck.locator('[data-card-center]');
   await selected.waitFor();
   {
    const paint=p.getByRole('button',{name:'Change paint',exact:true}),tune=p.getByRole('button',{name:'Tune car',exact:true});
    const a=await paint.boundingBox(),b=await tune.boundingBox();
    assert(a.height>=44&&b.height>=44&&Math.abs(a.width-b.width)<2);
    assert.equal(await paint.evaluate(b=>getComputedStyle(b).backgroundColor),'rgb(238, 234, 224)');
    assert.equal(await tune.evaluate(b=>getComputedStyle(b).backgroundColor),'rgb(238, 234, 224)');
    await paint.focus();await p.keyboard.press('Enter');
    assert(await p.locator('#paint-swatches').isVisible());
    await tune.focus();await p.keyboard.press('Enter');
    assert(await p.locator('#upgrade-list').isVisible());assert(!await p.locator('#paint-swatches').isVisible());
    await tune.click();
    if(proof)await p.screenshot({path:`${proof}/${engine}-${device}-${label}-actions.jpg`,type:'jpeg',quality:89});
   }
   const idx=await deck.locator('button').evaluateAll(bs=>bs.findIndex(b=>b.dataset.playerCar==='concept'));
   assert(idx>=1);
   for(let i=0;i<idx;i++){
    await selected.focus();await p.keyboard.press('ArrowRight');
   }
   await p.locator('canvas[data-garage-preview=concept]').waitFor();
   const stage=p.locator('#world');
   const calls=Number(await stage.getAttribute('data-garage-draw-calls'));
   if(calls)assert(calls<=200,'workshop and car stay inside a 200 draw-call budget');
   const angle=Number(await stage.getAttribute('data-garage-angle'));
   await p.getByRole('button',{name:'Rotate left',exact:true}).click();
   assert(Number(await stage.getAttribute('data-garage-angle'))<angle);
   await p.getByRole('button',{name:'Rotate right',exact:true}).click();
   assert.equal(Number(await stage.getAttribute('data-garage-angle')),angle);
   console.log(engine,device,'garage draw calls',calls);
   await selected.evaluate(el=>el.blur());await p.waitForTimeout(360);
   const geometry=await deck.evaluate(el=>{
    const r=el.getBoundingClientRect(),buttons=[...el.querySelectorAll('button')],i=buttons.findIndex(b=>b.hasAttribute('data-card-center'));
    return {rail:[r.x,r.right,r.width],cards:buttons.slice(i-1,i+2).map(b=>{
     const q=b.getBoundingClientRect();return {id:b.dataset.playerCar,left:q.x,right:q.right,width:q.width,tab:b.tabIndex,caption:b.querySelector('.garage-card-caption')?getComputedStyle(b.querySelector('.garage-card-caption')).display:'none',aria:b.getAttribute('aria-label')};
    })};
   });
   console.log(engine,device,label,JSON.stringify(geometry));
   {
    const [prev,cur,next]=geometry.cards;
    assert(prev.left>=geometry.rail[0]+2&&next.right<=geometry.rail[1]-2,'outer cover corners are not clipped');
    assert(prev.right>cur.left+10&&next.left<cur.right-10,'adjacent cards overlap naturally');
    assert(prev.left<cur.left-9&&next.right>cur.right+9,'visible peeks remain');
    assert.deepEqual(geometry.cards.map(c=>c.tab),[-1,0,-1]);assert(geometry.cards.every(c=>c.caption==='none'&&c.aria));
    const nav=deck.locator('[data-player-car="'+next.id+'"]');
    const box=await nav.boundingBox(),x=(cur.right+box.x+box.width-3)/2,y=box.y+box.height*.51;
    if(hasTouch)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
    assert.equal(await selected.getAttribute('data-player-car'),next.id);
    assert.equal(await p.locator('canvas').getAttribute('data-player-model'),'porsche');
    await selected.focus();await p.keyboard.press('ArrowLeft');
    await p.locator('canvas[data-garage-preview=concept]').waitFor();await selected.evaluate(el=>el.blur());await p.waitForTimeout(360);
   }
   if(proof)await p.screenshot({path:`${proof}/${engine}-${device}-${label}.jpg`,type:'jpeg',quality:89});
   await p.locator('#garage-back').click();
   assert.equal(await p.locator('#drive-home').isVisible(),true);
   assert.deepEqual(errors,[]);await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
