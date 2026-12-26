import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {create911Cockpit,COCKPIT_911_LAYOUT} from '../src/cockpit-911.mjs';
test('body-local bounds, wheel and windshield clearance, no hands or logos',()=>{
 const c=create911Cockpit(THREE),front=c.group.children.filter(g=>g!==c.rearTrim),b=new THREE.Box3();
 for(const g of front)b.union(new THREE.Box3().setFromObject(g));
 assert(b.min.x>=-.90&&b.max.x<=.90&&b.min.y>=.10&&b.max.y<=1.29&&b.min.z>=-1&&b.max.z<=.89);
 assert.deepEqual(c.eyeMount.position,[-.38,1.085,.46]);
 assert(Math.abs(new THREE.Vector3(...c.eyeMount.direction).length()-1)<1e-6);
 assert.equal(c.wheelPivot.rotation.z,0);
 assert(c.group.getObjectByName('analog-tach-needle'));
 assert(c.group.getObjectByName('speed-digits'));
 assert(c.group.getObjectByName('central-touchscreen'));
 const count=groups=>{let triangles=0,draws=0;for(const g of groups)g.traverse(o=>{if(o.isMesh){draws++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;assert(!/hand|crest|brand/i.test(o.name));}});return {triangles,draws};};
 const frontCount=count(front);assert(frontCount.triangles<16000&&frontCount.draws<75,frontCount);
 assert.deepEqual(frontCount,{triangles:13364,draws:60});
 // Individually constrain the newly authored rear-only cabin geometry.
 assert.equal(c.rearTrim.parent,c.group);assert.equal(c.rearTrim.visible,false);
 const r=new THREE.Box3().setFromObject(c.rearTrim,true);
 assert(r.min.x>=-.54&&r.max.x<=.54&&r.min.y>=.21&&r.max.y<=1.11&&r.min.z>=.72&&r.max.z<=1.55);
 const rearCount=count([c.rearTrim]);assert(rearCount.triangles>0&&rearCount.triangles<=1832&&rearCount.draws>0&&rearCount.draws<=4,rearCount);
 const total=count([c.group]);assert(total.triangles<16000&&total.draws<75,total);
 assert.deepEqual(total,{triangles:frontCount.triangles+rearCount.triangles,draws:frontCount.draws+rearCount.draws});
 console.log('cockpit triangles/draws',total.triangles,total.draws);
 c.dispose();
});
test('steering actual axle sign, stable pivot, gauges reflect current data; no NaN',()=>{
 const c=create911Cockpit(THREE),p=c.wheelPivot.position.clone(),t=c.group.getObjectByName('analog-tach-needle');
 c.update({wheelAngle:2.3,speed:20,rpm:3200});assert(c.wheelPivot.rotation.z>2);assert(c.wheelPivot.position.equals(p));const a=t.rotation.z;
 c.update({wheelAngle:-2.3,speed:0,rpm:1000});assert(c.wheelPivot.rotation.z<-2);assert(t.rotation.z!==a);
 c.update({wheelAngle:NaN,speed:Infinity,rpm:undefined});assert(Number.isFinite(c.wheelPivot.rotation.z)&&Number.isFinite(t.rotation.z));
 c.dispose();
});
test('layout calibrated central dial and separate center display physical size',()=>{
 const L=COCKPIT_911_LAYOUT;
 assert(Math.abs(Math.hypot(...L.screenSize)-.27686)<.003);
 assert(L.wheelRadius>.17&&L.wheelRadius<.2);
 assert(L.wheel[0]<0&&L.eye[0]<0&&L.wheel[2]<L.eye[2]);
});

test('refined Carrera S visual details are distinct',()=>{
 const c=create911Cockpit(THREE);
 for(const name of ['instrument-fascia','dial-outer-left','dial-inner-left','dial-inner-right','dial-outer-right','center-display-fascia','neutral-wheel-hub','lower-spoke-open-left','lower-spoke-open-right'])assert(c.group.getObjectByName(name),name);
 c.dispose();
});
