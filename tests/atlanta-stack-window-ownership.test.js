import test from 'node:test';import assert from 'node:assert/strict';
import {redundantStackWindows} from '../src/atlanta-stack-window-ownership.js';
const anchor=[[0,0],[10,0],[10,10],[0,10],[0,0]],style={type:'retail',material:'stone',wallColor:'#eeeeee'};
const ring=[[0,0],[10,0],[10,8],[0,8],[0,0]],w=(y,edge=1,extra={})=>({edge,y,height:2,width:1.5,x:4,z:-.045,yaw:Math.PI,profile:'punched',variant:1,...extra});
const entry=(roofTop,windows,extra={})=>({building:{stackBaseRing:anchor,ring,holes:[]},style,base:0,minHeight:5,roofTop,windows,...extra});
test('only entire same-edge upper panes covered by a lower sibling are removed',()=>{
 const lower=w(7),above=w(16),redundant=w(8),partial=w(10.5),elsewhere=w(8,3),otherProfile=w(8,1,{profile:'curtain'});
 const lo=entry(10,[lower]),hi=entry(20,[above,redundant,partial,elsewhere,otherProfile]),original=hi.windows.slice(),removed=redundantStackWindows([hi,lo]);
 assert.deepEqual([...removed],[redundant]);assert.deepEqual(hi.windows,original);assert.deepEqual(hi.windows.filter(row=>!removed.has(row)),[above,partial,elsewhere,otherProfile]);
});
test('matching coordinates alone are insufficient: anchor identity, edge ordering, datum, style, winding, holes and equal top',()=>{
 const lower=entry(10,[w(7)]);
 for(const other of [
  {building:{stackBaseRing:anchor.map(p=>p.slice()),ring}},
  {building:{stackBaseRing:anchor,ring:[[0,0],[10,.00001],[10,8],[0,8],[0,0]]}},
  {building:{stackBaseRing:anchor,ring:[[10,0],[0,0],[0,8],[10,8],[10,0]]}},
  {building:{stackBaseRing:anchor,ring,holes:[[[1,1],[2,1],[2,2],[1,1]]]}},
  {base:1},{minHeight:6},{roofTop:10},{style:{...style,material:'glass'}},{style:{...style,wallColor:'#333333'}}
 ])assert.equal(redundantStackWindows([lower,entry(20,[w(8)],other)]).size,0);
 assert.equal(redundantStackWindows([entry(10,[]),entry(20,[w(8)])]).size,0);
});
test('no claims from absent or entirely redundant intermediate layer windows',()=>{
 const lo=entry(10,[w(7)]),middle=entry(20,[w(8)]),highPane=w(17),hi=entry(30,[highPane]);
 assert.deepEqual([...redundantStackWindows([hi,middle,lo])],middle.windows);
});
test('relative stack height uses same nonzero world datum; no moved or mutated surviving panes',()=>{
 const lo=w(112),covered=w(113),partial=w(115.5),higher=w(117);
 assert.deepEqual([...redundantStackWindows([entry(15,[lo],{base:100,minHeight:10}),entry(20,[covered,partial,higher],{base:100,minHeight:10})])],[covered]);
});
