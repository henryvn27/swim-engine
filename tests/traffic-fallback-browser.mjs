import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const b=await chromium.launch({executablePath:process.env.SWIM_BROWSER,headless:true,args:['--use-angle=metal']});
try{
const p=await b.newPage({viewport:{width:760,height:560}});
const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.route('**/fallback-proof',route=>route.fulfill({contentType:'text/html',body:'<style>body{margin:0}canvas{width:100vw;height:100vh}</style><canvas></canvas>'}));
await p.goto(new URL('/fallback-proof',process.env.SWIM_URL).href);
await p.evaluate(async()=>{
 const {HighwayRenderer}=await import('/src/render.js');const {center}=await import('/src/sim.js');
 const w=new HighwayRenderer(document.querySelector('canvas'),'porsche','endless');
 const z=34;
 window.shot=(type,view,roll=0)=>{
  const dimensions={van:[2.04,4.9],truck:[2.63,5.20],hgv:[3.38,7.98],ambulance:[2.617,6.366]}[type];
  const id=100002+['van','truck','hgv','ambulance'].indexOf(type);
  const car={id,type,x:0,z,speed:23,length:dimensions[1],width:dimensions[0],color:0xb9a276,physicalYaw:0,physicalSteering:.15,wheelDistance:roll};
  w.frame({seed:43,route:'connector',mode:'endless',x:0,z:22,traffic:[car],speed:23,throttle:0,braking:false,yaw:0,gear:1},1/60);
  const a=w.cars.get(id),[x,y,d]=view,cx=center(z);
  w.camera.position.set(cx+x,y,-z+d);w.camera.lookAt(cx,1.12,-z);w.camera.updateMatrixWorld();w.camera.fov=42;w.camera.updateProjectionMatrix();
  w.renderer.render(w.scene,w.camera);
  const wheels=a?.children.filter(o=>o.name==='FallbackWheel')||[];
  let triangles=0;a?.traverse(o=>{if(o.isMesh)triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;});
  return {active:!!a,wheels:wheels.length,frontSteer:wheels.filter(o=>o.rotation.y===.15).length,rotation:wheels[0]?.children[0].rotation.x,triangles};
 };
});
for(const type of ['van','truck','hgv','ambulance']){
 const [width,length]={van:[2.04,4.9],truck:[2.63,5.20],hgv:[3.38,7.98],ambulance:[2.617,6.366]}[type];
 const view=[width*2.7,2.25,length*1.09];
 const shot=await p.evaluate(([type,view])=>window.shot(type,view,1.25),[type,view]);assert(shot.active);
 assert.equal(shot.wheels,4);assert.equal(shot.frontSteer,2);assert(shot.rotation>1);assert(shot.triangles<2800,JSON.stringify(shot));
 if(process.env.SWIM_FALLBACK_PROOF_DIR)await p.screenshot({path:process.env.SWIM_FALLBACK_PROOF_DIR+'/'+type+'.png'});
}
assert.deepEqual(errors,[]);
console.log('Van, delivery truck, heavy truck and ambulance stand-ins remain visible with real rolling wheel pivots and lightweight geometry while detailed assets are unavailable.');
}finally{await b.close();}
