import {chromium} from 'playwright-core';import assert from 'node:assert/strict';
const URL=process.env.SWIM_URL;
const OUTPUT=process.env.SWIM_FLEET_PROOF_DIR;
const b=await chromium.launch({executablePath:process.env.SWIM_BROWSER,headless:true,args:['--use-angle=metal']});
async function fixture(compact,hero='porsche'){
 const p=await b.newPage({viewport:compact?{width:390,height:600}:{width:768,height:576}});
 const errors=[];p.on('pageerror',x=>errors.push(x.message));p.on('console',x=>{if(/Traffic asset unavailable|Shader Error/.test(x.text()))errors.push(x.text())});
 await p.route('**/fleet-proof',route=>route.fulfill({contentType:'text/html',body:'<style>body{margin:0}canvas{width:100vw;height:100vh}</style><canvas></canvas>'}));
 await p.goto(new globalThis.URL('/fleet-proof',URL).href);
 await p.evaluate(async ({compact,hero})=>{
const {HighwayRenderer}=await import('/src/render.js');
const {center}=await import('/src/sim.js');
const w=new HighwayRenderer(document.querySelector('canvas'),hero,hero==='police'?'patrol':'pursuit');
w.ensureTier(compact);
window.fleet=w;
window.fleetShot=(id,view,braking=false,roll=0,forceTier=null,siren=true,time='day',weather='dry',useHero=false)=>{
 const z=34;
 const car={id,type:'police',police:true,parkedTrap:false,emergencyVehicle:siren,sirenActive:siren,x:0,z,speed:20,length:5.244,width:2.097,physicalYaw:0,physicalSteering:roll?.22:0,wheelDistance:roll,braking};
 const s={seed:43,time:.35,x:0,z:useHero?z:5,speed:0,braking:useHero&&braking,throttle:0,yaw:0,gear:1,traffic:useHero?[]:[car],timeOfDay:time,weather,route:'connector',mode:'pursuit',pursuit:{phase:siren?'chase':'intro',heat:1}};
 w.qaTarget={id,side:1,axle:'rear'};
 w.compact=innerWidth<600;
 if(forceTier)w.patrolViews.set(id,forceTier);
 w.frame(s,1/60);
 w.setEnvironment(time,weather);
 const [x,y,d]=view, cx=center(z);
 w.camera.position.set(cx+x,y,-z+d);w.camera.lookAt(cx,.94,-z);w.camera.updateMatrixWorld();w.camera.fov=innerWidth<600?51:38;w.camera.updateProjectionMatrix();
 w.renderer.render(w.scene,w.camera);
 let k=useHero?'police':w.patrolViews.get(id),p=w.instancedFleet.get(k);
 const guide=p.find(e=>e.mesh.material.name==='PoliceRedLampLensSignature');
 return {k,signature:guide&&{triangles:guide.mesh.geometry.index.count/3,running:guide.mesh.material.userData.chargerRearRunning.value},heroRunning:[...w.chargerRearLamps].every(m=>m.userData.chargerRearRunning.value===(time==='day'&&weather==='dry'?0:.49)),heroBrakes:(w.heroLampAttributes||[]).map(a=>a.getX(0)),plate:p.some(e=>/LicensePlate/i.test(e.mesh.material.name)&&e.mesh.material.map?.isCanvasTexture),glow:w.emergencyGlow.reduce((sum,l)=>sum+l.intensity,0),wheels:[...new Set(p.filter(e=>e.pivot).map(e=>e.pivot.toArray().join(',')))],front:p.filter(e=>e.front).map(e=>e.pivot.toArray()),head:p.filter(e=>/HeadlightLens/i.test(e.mesh.material.name)).length,tail:p.filter(e=>/RedLampLens/i.test(e.mesh.material.name)).length,emergency:p.filter(e=>e.emergency).map(e=>e.emergency.attr.getX(0)),brakes:p.filter(e=>e.brake).map(e=>e.brake.getX(0))};
}

 },{compact,hero});

 await p.waitForFunction(()=>window.fleet?.bootTrafficDone.size===window.fleet?.bootTrafficTypes.size);
 return {p,errors};
}
try{
 const {p,errors}=await fixture(false);
 await p.evaluate(()=>window.fleet.loadBackgroundFleet());
 for(const [i,id] of [100002,100003,100004].entries())for(const [j,view] of [[4.6,2.55,-6],[5.6,1.7,0],[4.2,2.6,6.3]].entries()){
  const data=await p.evaluate(([id,v,j])=>window.fleetShot(id,v,j===2,j*.38),[id,view,j]);
  assert.equal(data.k,['police','police-suv','police-sedan'][i]);assert.equal(data.wheels.length,4);assert(data.plate);assert.equal(new Set(data.front.map(String)).size,2);assert(data.head>0);assert(data.tail>0);assert.equal(data.emergency.filter(Boolean).length,2);assert(data.brakes.every(x=>x===(j===2?1:0)));
  if(OUTPUT)await p.screenshot({path:OUTPUT+'/swim-fleet-'+i+'-'+j+'.png'});
 }
 await p.waitForFunction(()=>window.fleet.instancedFleet.has('police-low'));
 const far=await p.evaluate(()=>window.fleetShot(100002,[4.6,2.55,-6],false,.38,'police-low'));
 assert.equal(far.k,'police-low');assert.equal(far.wheels.length,4);assert.equal(far.signature.triangles,240);assert(far.head>0);assert(far.tail>0);
 if(OUTPUT)await p.screenshot({path:OUTPUT+'/swim-charger-low.png'});
 const silent=await p.evaluate(()=>window.fleetShot(100003,[5.6,1.7,0],false,.38,null,false));
 assert.equal(silent.k,'police-suv');assert.equal(silent.glow,0);assert(silent.emergency.every(x=>x===0));
 if(OUTPUT)await p.screenshot({path:OUTPUT+'/swim-patrol-suv-lights-off.png'});
 assert.deepEqual(errors,[]);await p.close();
 const mobile=await fixture(true);
 for(const [i,id] of [100002,100003,100004].entries()){
  const shot=await mobile.p.evaluate(id=>window.fleetShot(id,[4.2,2.6,6.3],true,.76),id);
  assert.equal(shot.k,['police-mobile','police-suv','police-sedan'][i]);assert.equal(shot.wheels.length,4);
  if(i===0)assert.equal(shot.signature.triangles,240);
  assert(shot.head>0);assert(shot.tail>0);assert(shot.brakes.every(x=>x===1));
  if(OUTPUT)await mobile.p.screenshot({path:OUTPUT+'/swim-fleet-mobile-'+i+'.png'});
 }
 assert.deepEqual(mobile.errors,[]);await mobile.p.close();
 const hero=await fixture(false,'police');
 await hero.p.waitForFunction(()=>window.fleet?.heroWheels?.length===4&&window.fleet?.heroLampAttributes?.length>0);
 for(const [name,time,braking,running] of [['off','day',false,0],['running','night',false,.49],['braking','night',true,.49]]){
  const data=await hero.p.evaluate(([time,braking])=>window.fleetShot(100002,[.25,1.95,6.8],braking,0,null,false,time,'dry',true),[time,braking]);
  assert.deepEqual(data.signature,{triangles:240,running});
  assert(data.heroRunning);
  assert(data.heroBrakes.length>0);
  assert(data.heroBrakes.every(x=>x===Number(braking)));
  if(OUTPUT)await hero.p.screenshot({path:OUTPUT+'/swim-charger-hero-'+name+'.png'});
 }
 assert.deepEqual(hero.errors,[]);await hero.p.close();
 console.log('Three patrol silhouettes and the far Charger: loaded at real render tiers, four rolling pivots, actual lamp surfaces and alternating roof lights. Playable Charger rear lamps verified off, running and braking.');
}finally{await b.close()}
