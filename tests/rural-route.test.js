import test from 'node:test';
import assert from 'node:assert/strict';
import {seeded,LANE} from '../src/traffic.js';
import {center,heading,PAVED_WIDTH} from '../src/sim.js';
import {RURAL_ROUTE,RURAL_OPPOSITE_LEFT,RURAL_OPPOSITE_RIGHT} from '../src/rural-route.js';
import {createRuralChunk,createRuralPalette} from '../src/rural-scene.js';
import * as T from 'three';

test('Pine County is a narrower distinct route with smooth shared geometry',()=>{
 const r=RURAL_ROUTE;
 assert(r.pavedWidth<PAVED_WIDTH-8);
 assert.equal(r.rampWidth(632),0);
 assert(Math.abs(r.center(410)-center(410))>10);
 assert(Math.abs(r.heading(410)-heading(410))>.02);
 let maxCurv=0;
 for(let z=-100;z<2200;z+=.25){
  const estimate=(r.center(z+.02)-r.center(z-.02))/.04;
  assert(Math.abs(Math.tan(r.heading(z))-estimate)<1e-7);
  maxCurv=Math.max(maxCurv,Math.abs(r.heading(z+.5)-r.heading(z-.5)));
 }
 assert(maxCurv<.0035,'route bends should remain shared-physics stable');
 assert(RURAL_OPPOSITE_RIGHT < -r.pavedWidth*.5-8);
 assert(RURAL_OPPOSITE_RIGHT-RURAL_OPPOSITE_LEFT>2*LANE);
});

test('rural traffic is seeded, sparser than city, with space and inward lane indices',()=>{
 const a=RURAL_ROUTE.initialTraffic(seeded(58)),b=RURAL_ROUTE.initialTraffic(seeded(58));
 assert.deepEqual(a,b);
 assert(a.length>11&&a.length<22);
 for(const c of a)assert(c.speed>12&&c.lane>=1&&c.lane<=3&&Math.abs(c.x)+c.width/2<RURAL_ROUTE.pavedWidth/2);
 const distant=[...a];let seq=Math.max(...distant.map(c=>c.id));seq=RURAL_ROUTE.extendTraffic(distant,480,seeded(6),seq);
 assert(seq>a.length);
 assert.equal(new Set(distant.map(c=>c.id)).size,distant.length);
 for(const c of distant)assert(c.lane>=1&&c.lane<=3);
 const x=RURAL_ROUTE.scenicTraffic(430,8);
 const y=RURAL_ROUTE.scenicTraffic(430,8.3);
 assert(x.length>0);
 for(const c of x){
  assert(c.x>RURAL_OPPOSITE_LEFT&&c.x<RURAL_OPPOSITE_RIGHT);
  const same=y.find(v=>v.id===c.id);
  if(same)assert(Math.abs(c.z-same.z-6)<1e-9);
 }
});

test('rural procedural assets have deterministic transforms, seamless road joins, and efficient budgets',()=>{
 const p=createRuralPalette();
 const c=createRuralChunk(4,p),next=createRuralChunk(5,p),same=createRuralChunk(4,p);
 const road=c.children[0].geometry.attributes.position;
 const nroad=next.children[0].geometry.attributes.position;
 const bounds=new T.Box3().setFromObject(c);
 assert.deepEqual(Array.from(road.array),Array.from(same.children[0].geometry.attributes.position.array));
 const seam=g=>Array.from({length:g.count},(_,i)=>i).filter(i=>g.getZ(i)===-240).map(i=>[g.getX(i),g.getY(i)]).sort((a,b)=>a[0]-b[0]);
 assert(seam(road).length>35);
 assert.deepEqual(seam(road),seam(nroad));
 assert(c.children.some(v=>v.isInstancedMesh&&v.count>10));
 assert(next.children.some(v=>v.material===p.barn));
 assert(c.children.length<55&&next.children.length<55);
 assert(bounds.max.y>7&&bounds.max.x-bounds.min.x>170);
 for(const g of [c,next,same])g.traverse(o=>{if(o.isMesh)o.geometry.dispose()});
 for(const m of Object.values(p))m.dispose();
});
