import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1'}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic=empty&seed=43');
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});
 const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
 for(const size of [{width:844,height:390},{width:667,height:375}]){
  await p.setViewportSize(size);await p.waitForTimeout(400);
  const boxes=await p.evaluate(()=>{const rect=e=>{const r=e.getBoundingClientRect();return{left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width}};return{panel:rect(document.querySelector('#vision-shelf')),cards:[...document.querySelectorAll('#vision-sensors figure,#vision-radar figure,#vision-ultrasonic figure')].map(rect),touch:[...document.querySelectorAll('#touch button')].filter(e=>e.getBoundingClientRect().width).map(rect)}});
  console.log(JSON.stringify({size,boxes}));
  assert.equal(boxes.cards.length,10);assert(boxes.cards.every(c=>c.width>=44&&!overlap(c,boxes.panel)&&c.left>=0&&c.right<=size.width&&c.bottom<=size.height));
  assert(boxes.touch.every(c=>!overlap(c,boxes.panel)&&boxes.cards.every(s=>!overlap(c,s))));
  await p.screenshot({path:'/tmp/ap2-landscape-final-'+size.width+'.png'});
 }
 assert.deepEqual(errors,[]);
 await p.close();
}finally{await browser.close()}
