import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createAtlantaPilot} from '../src/atlanta-world-runtime.js';
test('real Connector pilot loads shared triangles, starts in mapped lane and drives',async()=>{
 const read=async name=>JSON.parse(await readFile(new URL('../public/atlanta-data/'+name+'.json',import.meta.url)));
 const [roads,buildings,terrain]=await Promise.all(['roads','buildings','terrain'].map(read));
 const runtime=await createAtlantaPilot({roads,buildings,terrain,radius:220,carId:'porsche'});
 try{const a=runtime.pose();assert.ok(a.wheels.every(w=>w.contact));assert.ok(runtime.pieces.length>100);assert.ok(runtime.roadGround.vertices.length>100);for(let i=0;i<180;i++)runtime.step({throttle:.35},1/60);const b=runtime.pose();let d=Math.hypot(b.x-a.x,b.z-a.z);assert.ok(d>10,JSON.stringify({d,b}));assert.ok(b.wheels.every(w=>w.contact));console.log('Connector pilot:',runtime.start.way,d.toFixed(2),'m',runtime.pieces.length,'road segments',runtime.visibleBuildings.length,'buildings');}finally{runtime.dispose()}
});
