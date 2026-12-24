import assert from 'node:assert/strict';import{chromium}from'playwright-core';
const b=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
try{
 for(const size of [{width:844,height:390},{width:667,height:375},{width:390,height:844}]){
  const context=await b.newContext({viewport:size,isMobile:true,hasTouch:true,deviceScaleFactor:1,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1'}),p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic=empty&inspect=1&seed=43');
  await p.locator('#vision-drive-inputs').waitFor({timeout:90000});await p.locator('#vision-scenario-button').tap();await p.locator('[data-scenario=parking]').tap();await p.locator('#vision-parking-shelf').waitFor();await p.waitForTimeout(300);
  const rects=await p.evaluate(()=>{const r=e=>{let q=e.getBoundingClientRect();return [q.left,q.top,q.right,q.bottom]};const visible=e=>e.getBoundingClientRect().width>0;return{panel:r(document.querySelector('#vision-parking-shelf')),cards:[...document.querySelectorAll('#vision-sensors figure,#vision-radar figure,#vision-ultrasonic figure')].filter(visible).map(r),touch:[...document.querySelectorAll('#touch [data-input]')].filter(visible).map(r)}});
  const overlap=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];assert.equal(rects.touch.length,4);assert.equal(rects.cards.length,10);assert(rects.touch.every(t=>!overlap(t,rects.panel)&&rects.cards.every(c=>!overlap(t,c))));assert(rects.cards.every(c=>!overlap(c,rects.panel)));
  const gas=await p.locator('#touch [data-input=throttle]').boundingBox(),client=await context.newCDPSession(p);await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:gas.x+gas.width/2,y:gas.y+gas.height/2,id:1}]});
  await p.waitForFunction(()=>window.__swimQA.snapshot().speed>.7&&window.__swimQA.visionCommand().throttle>.5,{},{timeout:10000});const driving=await p.evaluate(()=>{const q=window.__swimQA,s=q.snapshot();return{x:s.x,z:s.z,mpH:s.speed*2.237,ego:q.egoSensor(),status:document.querySelector('#vision-parking-status').textContent}});await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});assert(driving.z>0);assert.equal(driving.status,'Manual driving');assert.deepEqual(errors,[]);
  console.log(JSON.stringify({size,rects,driving,errors}));await p.screenshot({path:'/tmp/swim-ap2-parking-mobile-'+size.width+'.png'});await context.close();
 }
}finally{await b.close()}
