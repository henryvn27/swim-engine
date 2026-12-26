import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const b=await chromium.launch({executablePath:process.env.SWIM_BROWSER,headless:true,args:['--use-angle=metal']});
try{
const p=await b.newPage({viewport:{width:900,height:600}});
const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(/shader error|undefined is not/.test(m.text().toLowerCase()))errors.push(m.text());});
await p.route('**/fire-proof',r=>r.fulfill({contentType:'text/html',body:'<style>body{margin:0}canvas{width:100vw;height:100vh}</style><canvas></canvas>'}));
await p.goto(new URL('/fire-proof',process.env.SWIM_URL).href);
await p.evaluate(async()=>{
 const {HighwayRenderer}=await import('/src/render.js');
 const {center,PAVED_WIDTH}=await import('/src/sim.js');
 const {fireClosureAhead,fireVehicles,workZoneCones}=await import('/src/work-zone.js');
 const canvas=document.querySelector('canvas');
 const w=new HighwayRenderer(canvas,'porsche','endless',{roadsideIncidents:true});
 w.ensureTier(false);window.fireReady=()=>w.instancedFleet.has('sedan');
 const zone=fireClosureAhead(43,0),expected=zone.stop;
 const state={seed:43,time:15,state:'running',x:2,z:expected-36,speed:27,throttle:0,braking:false,yaw:0,gear:4,mode:'endless',route:'connector',traffic:fireVehicles(zone),workZone:{...zone,cones:workZoneCones(zone),fallen:[]}};
 window.fireShot=(patch={},timeOfDay='day',distance=35,offset=5)=>{
  const s={...state,...patch};w.setEnvironment(timeOfDay,'dry');w.frame(s,1/60);
  const parts=w.fireIncident?.group;
  if(parts?.visible){
   const truck=parts.getObjectByName('RoadsideFireEngine');const wreck=parts.getObjectByName('RoadsideWreck');
   w.camera.position.set(center(expected-distance)+offset,2.65,-expected+distance);w.camera.lookAt(center(expected+6)+7.6,1.32,-expected-6);
   w.camera.updateMatrixWorld();w.camera.fov=43;w.camera.updateProjectionMatrix();w.renderer.render(w.scene,w.camera);
   const actual=wreck.getObjectByName('IncidentFleetSedan');const fleet=w.instancedFleet.get(w.fireIncident.wreckModel);
   return {visible:true,truck:truck.children.length,wreck:actual?.children.length??0,model:w.fireIncident.wreckModel,shared:!!actual&&actual.children.every((o,i)=>o.geometry===fleet[i].mesh.geometry&&o.material!==fleet[i].mesh.material),triangles:w.renderer.info.render.triangles,offset:truck.position.x-center(expected)};
  }
  return {visible:false};
 };
});
await p.waitForFunction(()=>window.fireReady?.(),{},{timeout:30000});
for(const [name,time,distance,offset] of [['day','day',20,5],['night','night',32,2],['approach','day',112,1]]){
 const data=await p.evaluate(args=>window.fireShot({},...args),[time,distance,offset]);
 assert(data.visible&&data.truck>=8&&data.wreck>=5&&data.model==='sedan'&&data.shared&&data.offset>5.6&&data.offset<9.25);
 if(process.env.SWIM_FIRE_PROOF_DIR)await p.screenshot({path:process.env.SWIM_FIRE_PROOF_DIR+'/'+name+'.png'});
}
for(const patch of [{mode:'pursuit'},{mode:'patrol'},{route:'rural'},{state:'ready'},{z:100}]){
 assert.equal((await p.evaluate(patch=>window.fireShot(patch),patch)).visible,false);
}
assert.deepEqual(errors,[]);
console.log('Connector fire incident rendered in day/night with physical lane actors, and hidden in excluded modes and outside view.');
}finally{await b.close();}
