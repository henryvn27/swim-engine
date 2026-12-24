import test from 'node:test';
import assert from 'node:assert/strict';
import {patrolVisual,PATROL_VARIANTS} from '../src/patrol-fleet-art.js';
test('parked speed trap, first support, and unrelated cars keep their existing models',()=>{
 const base={id:100003,type:'police',police:true};
 assert.equal(patrolVisual({...base,parkedTrap:true}), 'police');
 assert.equal(patrolVisual({...base,id:100002}), 'police');
 assert.equal(patrolVisual({...base,id:100066,trapUnit:true}), 'police');
 assert.equal(patrolVisual({...base,type:'ambulance'}), 'ambulance');
});
test('cosmetic roster evenly rotates distinct silhouettes for every seed without changing a traffic actor',()=>{
 for(const seed of [0,1,42,43,92318]){
  const roster=Array.from({length:12},(_,i)=>{
   const actor=Object.freeze({id:100003+i,type:'police',police:true,width:2.097,length:5.244});
   return patrolVisual(actor,seed);
  });
  for(const type of PATROL_VARIANTS)assert.equal(roster.filter(id=>id===type).length,4);
  assert.notEqual(roster[0],roster[1]);
 }
});
