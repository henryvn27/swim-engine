import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium,webkit} from 'playwright-core';
const engine=process.argv[2]||'chromium',origin=process.env.SWIM_URL||'http://127.0.0.1:4521';
const dir=process.env.SWIM_MARTA_PROOF||'/private/tmp/swim-marta-visual';
await mkdir(dir,{recursive:true});
const browser=await {chromium,webkit}[engine].launch({executablePath:process.env.SWIM_BROWSER,headless:true,...engine==='chromium'?{args:['--use-angle=metal']}:{ }});
function observe(page){const issues=[];page.on('pageerror',e=>issues.push(String(e)));page.on('console',m=>{if(/Traffic asset unavailable|Shader Error/.test(m.text()))issues.push(m.text())});return issues;}
async function modelFixture(mobile){
 const page=await browser.newPage({viewport:mobile?{width:390,height:630}:{width:1010,height:670},hasTouch:mobile});
 const issues=observe(page);
 await page.route('**/marta-proof',ctx=>ctx.fulfill({contentType:'text/html',body:'<style>body{margin:0}canvas{width:100vw;height:100vh}</style><canvas></canvas>'}));
 await page.goto(new URL('/marta-proof',origin).href);
 await page.evaluate(async mobile=>{
  const [{HighwayRenderer},{center},{MARTA_BUS}]=await Promise.all([import('/src/render.js'),import('/src/sim.js'),import('/src/marta-traffic.js')]);
  const w=new HighwayRenderer(document.querySelector('canvas'),'porsche','endless',{showMartaBus:true});
  w.setQuality(mobile?'compatibility':'high');
  window.w=w;
  window.photo=(view,braking=false,roll=0,night=false)=>{
   const z=42,cx=center(z),id=725;
   const actor={...MARTA_BUS,id,x:0,z,speed:19,wheelDistance:roll,braking,physicalYaw:0,physicalSteering:roll?.21:0,color:0xeeeae1};
   w.qaTarget={id,side:1,axle:'rear'};
   w.setEnvironment(night?'night':'day','dry');
   w.frame({seed:43,time:.48,x:0,z:4,speed:0,braking:false,throttle:0,yaw:0,gear:1,traffic:[actor],route:'connector',mode:'endless'},1/60);
   w.player.visible=false;w.carShadow.visible=false;
   const [x,y,d]=view;w.camera.position.set(cx+x,y,-z+d);w.camera.lookAt(cx,1.62,-z);w.camera.updateMatrixWorld();w.camera.fov=mobile?49:40;w.camera.updateProjectionMatrix();
   w.renderer.render(w.scene,w.camera);
   const bucket=w.instancedFleet.get(MARTA_BUS.type+(mobile?'-mobile':''));
   return {bus:buck(bucket),fallback:document.querySelector('canvas').dataset.temporaryTraffic};
   function buck(rows){
    return {pivots:[...new Set(rows.filter(p=>p.pivot).map(p=>p.pivot.toArray().join(',')))],front:[...new Set(rows.filter(p=>p.front).map(p=>p.pivot.toArray().join(',')))],
     draws:rows.length,triangles:rows.reduce((n,row)=>n+(row.mesh.geometry.index?.count||row.mesh.geometry.attributes.position.count)/3,0),
     lamps:rows.filter(r=>/HeadlightLens/i.test(r.mesh.material.name)).map(r=>r.mesh.material.emissiveIntensity),brakes:rows.filter(r=>/RedLamp/.test(r.mesh.material.name)).map(r=>r.brake?.getX(0)),
     active:rows.every(r=>r.mesh.count===1),route:rows.some(r=>r.mesh.material.name==='MartaDestination'&&r.mesh.material.map?.isCanvasTexture),
     wheelTransform:Array.from(rows.find(r=>r.pivot).mesh.instanceMatrix.array.slice(0,16))};
   }
 };
 },mobile);
 await page.waitForFunction(()=>window.w?.bootTrafficDone.size===window.w?.bootTrafficTypes.size&&window.w.instancedFleet.has('marta-bus-mobile'));
 return {page,issues};
}
try{
 if(process.env.SWIM_MARTA_SCREENSHOTS==='1'){
  const desk=await modelFixture(false);
  const f=await desk.page.evaluate(()=>window.photo([7,4,-11],false,0));
  await desk.page.screenshot({path:dir+'/'+engine+'-front.png'});
  const r=await desk.page.evaluate(()=>window.photo([-7,3.5,11],true,2.8));
  await desk.page.screenshot({path:dir+'/'+engine+'-rear.png'});
  const s=await desk.page.evaluate(()=>window.photo([15,3,1],false,2.8));
  await desk.page.screenshot({path:dir+'/'+engine+'-side.png'});
  const night=await desk.page.evaluate(()=>window.photo([7,3,-11],false,3.1,true));
  await desk.page.screenshot({path:dir+'/'+engine+'-night.png'});
  for(const {bus} of [f,r,s,night]){assert(bus.active&&bus.route);assert.equal(bus.pivots.length,4);assert.equal(bus.front.length,2);assert(bus.triangles<6000);}
  assert.notDeepEqual(f.bus.wheelTransform,r.bus.wheelTransform);assert(r.bus.brakes.every(x=>x===1));assert(f.bus.brakes.every(x=>x===0));assert(night.bus.lamps[0]>f.bus.lamps[0]);
  assert.deepEqual(desk.issues,[]);await desk.page.close();
  const phone=await modelFixture(true);
  const {bus}=await phone.page.evaluate(()=>window.photo([-6.5,3.7,16],true,2.8));
  assert(bus.active&&bus.route);assert.equal(bus.pivots.length,4);assert(bus.triangles<f.bus.triangles);assert(bus.brakes.every(x=>x===1));
  await phone.page.screenshot({path:dir+'/'+engine+'-mobile.png'});
  assert.deepEqual(phone.issues,[]);await phone.page.close();
  console.log(JSON.stringify({nearTriangles:f.bus.triangles,liteTriangles:bus.triangles,nearDraws:f.bus.draws,liteDraws:bus.draws,brake:r.bus.brakes[0],lightAtNight:night.bus.lamps[0]}));
 }
 const p=await browser.newPage({viewport:{width:1280,height:760}});
 const errors=observe(p);
 const url=new URL(origin);url.searchParams.set('seed','43');url.searchParams.set('mode','endless');
 await p.goto(url.href);
 await p.locator('body.ready').waitFor({timeout:60000});
 await p.waitForFunction(()=>document.querySelector('canvas').dataset.visibleTraffic?.includes('marta-bus'));
 assert.equal(await p.locator('canvas').getAttribute('data-rig-marta-bus'),'4');
 assert.equal(await p.locator('canvas').getAttribute('data-rig-marta-bus-mobile'),'4');
 await p.evaluate(()=>localStorage.setItem('swim-route-v1','rural'));await p.reload();
 await p.locator('body.ready').waitFor({timeout:60000});
 assert.equal(await p.locator('body').getAttribute('data-route'),'rural');
 assert.doesNotMatch((await p.locator('canvas').getAttribute('data-visible-traffic'))||'',/marta/);
 url.searchParams.delete('mode');url.searchParams.set('challenge','daily');
 await p.goto(url.href);await p.locator('body.ready').waitFor({timeout:60000});
 assert.equal(await p.locator('canvas').getAttribute('data-rig-marta-bus'),null);
 assert.deepEqual(errors,[]);
 console.log(engine,'regular Connector seed 43 shows a bus; Pine and Daily do not');
}finally{await browser.close();}
