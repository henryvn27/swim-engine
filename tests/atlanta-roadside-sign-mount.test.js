import test from 'node:test';
import assert from 'node:assert/strict';
import {mountAtlantaRoadsideSigns} from '../src/atlanta-roadside-sign-mount.js';
const quad=(l=-1,r=1,b=-1,t=1,h=.1)=>[l,h,b,r,h,b,l,h,t,l,h,t,r,h,b,r,h,t];
const mesh=v=>({vertices:new Float32Array(v),indices:Uint32Array.from({length:v.length/3},(_,i)=>i)});
const planned={kind:'stop',x:0,y:-.9,z:0,roadY:0,text:'STOP',dir:[0,-1],yaw:0,source:{node:'source',mapped:true}};
const config=(v=quad())=>({pavement:{sidewalk:new Float32Array(v),physical:mesh(v)},land:mesh(quad(-2,2,-2,2,-.85)),roadGround:mesh(quad(5,10,5,10,0))});
const plan=()=>({signs:[structuredClone(planned)],cones:[{x:5,y:1,z:6}]});
test('post-plan raises only base y on completely supported same-level sidewalk',()=>{
 const p=plan(),before=structuredClone(p),q=mountAtlantaRoadsideSigns(p,config());
 assert.notEqual(q,p);assert.equal(q.signs.length,1);assert(Math.abs(q.signs[0].y-.1)<1e-6);
 assert.deepEqual({...q.signs[0],y:p.signs[0].y},p.signs[0]);assert.equal(q.cones,p.cones);assert.deepEqual(p,before);
});
test('all ordinary sign kinds retain identities/text/XY; other categories unchanged',()=>{
 const p=plan();p.signs=['stop','yield','speed','street','signal','cone'].map(kind=>({...planned,kind}));
 const q=mountAtlantaRoadsideSigns(p,config());
 assert.equal(q.signs.length,p.signs.length);
 for(let i=0;i<4;i++)assert(Math.abs(q.signs[i].y-.1)<1e-6);
 for(let i=4;i<6;i++)assert.equal(q.signs[i],p.signs[i]);
});
test('curb/bridge/verge-only, absent land, higher deck, or already near surface hold',()=>{
 for(const alter of [
  c=>{c.pavement.curb=c.pavement.sidewalk;delete c.pavement.sidewalk;},
  c=>{c.pavement.bridgeWalkway=c.pavement.sidewalk;delete c.pavement.sidewalk;},
  c=>{c.pavement.verge=c.pavement.sidewalk;delete c.pavement.sidewalk;},
  c=>{delete c.land;},
  c=>{c.pavement.sidewalk=new Float32Array(quad(-1,1,-1,1,2));c.pavement.physical=mesh(c.pavement.sidewalk);},
  c=>{c.pavement.sidewalk=new Float32Array(quad(-1,1,-1,1,-.8));c.pavement.physical=mesh(c.pavement.sidewalk);}
 ]){const p=plan(),c=config();alter(c);assert.equal(mountAtlantaRoadsideSigns(p,c),p);}
});
test('a real uncovered interior hole between footprint samples is rejected by complete polygon support',()=>{
 // Hole is off the sample center/rim but inside the actual guarded disk.
 const v=[...quad(-1,.055,-1,1),...quad(.075,1,-1,1),...quad(.055,.075,-1,.025),...quad(.055,.075,.045,1)],p=plan();
 assert.equal(mountAtlantaRoadsideSigns(p,config(v)),p);
});
test('conflicting physical layer, higher land, road overlap and steep support all hold',()=>{
 const p=plan();
 for(const alter of [
  c=>{c.pavement.physical=mesh(quad(-1,1,-1,1,.35));},
  c=>{c.land=mesh(quad(-1,1,-1,1,.2));},
  c=>{c.roadGround=mesh(quad(-1,1,-1,1,0));},
  c=>{const v=quad();for(let i=0;i<v.length;i+=3)v[i+1]=v[i]*.7+.1;c.pavement.sidewalk=new Float32Array(v);c.pavement.physical=mesh(v);},
  c=>{const v=[...quad(),...quad()];c.pavement.sidewalk=new Float32Array(v);c.pavement.physical=mesh(v);}
 ]){const c=config();alter(c);assert.equal(mountAtlantaRoadsideSigns(p,c),p);}
});
test('sloping supported base stays below every footprint point rather than floating',()=>{
 const v=quad();for(let i=0;i<v.length;i+=3)v[i+1]=.1+v[i]*.10;
 const p=plan(),q=mountAtlantaRoadsideSigns(p,config(v));assert(Math.abs(q.signs[0].y-(.1-.14*.10))<1e-6);
});
