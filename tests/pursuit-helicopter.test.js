import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3} from 'three';
import {createAirSupport,visibleAirSupport} from '../src/pursuit-helicopter.js';
test('air support is high-heat visual context only and hides during tunnel/rear/result',()=>{
 const p={phase:'chase',heat:4,result:null};
 assert(visibleAirSupport(p));assert(!visibleAirSupport({...p,heat:3}));assert(!visibleAirSupport({...p,result:'Caught'}));assert(!visibleAirSupport(p,true));
 const h=createAirSupport(),c=()=>0,hd=()=>0;
 assert(!h.group.visible);assert(h.update(p,9,0,c,hd,false));
 assert(new Box3().setFromObject(h.group).getCenter(h.group.position.clone()).y>18);
 const a=h.group.position.toArray();assert(h.update(p,9.1,1,c,hd,false));assert(h.group.position.distanceTo(h.group.position.clone().fromArray(a))<2);
 assert(!h.update(p,9,0,c,hd,true));assert(!h.group.visible);
});
