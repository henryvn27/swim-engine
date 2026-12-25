import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {isCommercialRowPublicExterior,createCommercialRowPublicExterior,partitionCommercialRowVisual,COMMERCIAL_ROW_DATUM,COMMERCIAL_ROW_ROOF,COMMERCIAL_ROW_LOW_ROOF} from '../src/atlanta-commercial-row-exterior.js';
const ring=[[260.93,-3572.31],[260.67,-3550.7],[258.59,-3549.1],[229.67,-3548.47],[224.89,-3563.38],[235.04,-3563.69],[238.18,-3556.53],[239.85,-3556.51],[239.62,-3566.22],[237.38,-3566.17],[237.37,-3566.97],[223.8,-3566.65],[221.33,-3571.79],[223.62,-3571.83],[224.69,-3571.84],[225.58,-3571.86],[234.08,-3571.99],[234.77,-3572],[236.32,-3572.03],[237.33,-3572.12],[245.18,-3572.17],[246.37,-3572.19],[248.47,-3572.2],[249.84,-3572.21],[260.93,-3572.31]],b={id:'234733555',ring};
test('one exact public source outline only; alternate footprint and unrelated IDs fail closed',()=>{
 assert.ok(isCommercialRowPublicExterior(b));assert.equal(createCommercialRowPublicExterior({...b,id:'x'}),null);
 assert.equal(createCommercialRowPublicExterior({...b,ring:ring.map(([x,z])=>[x+.1,z])}),null);
});
test('measured two broad roof plateaus, actual source partition seam, no overlapping roof surfaces',()=>{
 for(const detail of ['near','far']){
  const obj=createCommercialRowPublicExterior(b,{detail});obj.updateMatrixWorld(true);assert.equal(obj.userData.visualOnly,true);
  const ray=new THREE.Raycaster(),hit=(x,z)=>{ray.set(new THREE.Vector3(x,100,z),new THREE.Vector3(0,-1,0));return ray.intersectObject(obj,true)};
  for(const [x,z,y] of [[244,-3554,COMMERCIAL_ROW_ROOF],[253,-3564,COMMERCIAL_ROW_ROOF],[225,-3569,COMMERCIAL_ROW_LOW_ROOF],[234,-3569,COMMERCIAL_ROW_LOW_ROOF],[238,-3569,COMMERCIAL_ROW_ROOF],[236,-3569,COMMERCIAL_ROW_LOW_ROOF]]){
   const hits=hit(x,z);assert.equal(hits.length,1);assert.ok(Math.abs(hits[0].point.y-y+300)<.001);
  }
 }
});
test('both exterior LODs have one disjoint display and raised transom surface in sampled public bays',()=>{
 const a=ring[0],z=ring[1],dx=z[0]-a[0],dz=z[1]-a[1],L=Math.hypot(dx,dz);
 const sign=Math.sign(ring.reduce((s,a,i)=>s+a[0]*ring[(i+1)%ring.length][1]-a[1]*ring[(i+1)%ring.length][0],0)),nx=dz/L*sign,nz=-dx/L*sign;
 for(const detail of ['near','far']){
  const o=createCommercialRowPublicExterior(b,{detail});o.updateMatrixWorld(true);let tris=0,meshes=0;
  o.traverse(m=>{if(m.isMesh){tris+=m.geometry.attributes.position.count/3;meshes++;}});
  assert.ok(tris<(detail==='near'?5000:1200));assert.ok(meshes<12);
  const ray=new THREE.Raycaster();let N=0;
  for(let t=.06;t<.22;t+=.013)for(let h=2.67;h<7.22;h+=.113){
   const x=a[0]+dx*t,z=a[1]+dz*t,y=COMMERCIAL_ROW_DATUM-300+h;
   ray.set(new THREE.Vector3(x+nx*.5,y,z+nz*.5),new THREE.Vector3(-nx,0,-nz));const hits=ray.intersectObject(o,true).filter(v=>v.distance<.65);
   assert.equal(hits.length,1,'single public wall plane');assert.ok(Math.abs(hits[0].distance-.5)<.001);N++;
  }assert.ok(N>400);
 }
});

test('exact resolved main and low source parts replace only visual parent, and changed parts fail closed',()=>{
 const main={id:'1456790600',ring:[...ring.slice(9,11),...ring.slice(19,-1),...ring.slice(0,10)]},low={id:'1456790601',ring:[...ring.slice(11,20),ring[10],ring[11]]},neighbor={id:'other',ring};
 const source={buildings:[main,low,neighbor]},out=partitionCommercialRowVisual([b,main,low],source);
 assert.deepEqual(out.buildings,[b,neighbor]);assert.deepEqual(source.buildings,[main,low,neighbor]);
 assert.equal(partitionCommercialRowVisual([b,main],{buildings:[main,neighbor]}).buildings[0],main);
 const changed={...low,ring:low.ring.map(([x,z])=>[x+.1,z])},different={buildings:[main,changed,neighbor]};
 assert.equal(partitionCommercialRowVisual([b,main,changed],different),different);
});
