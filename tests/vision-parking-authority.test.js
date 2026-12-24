import {test} from 'node:test';import assert from 'node:assert/strict';
import {parkingAuthority} from '../src/vision-ap2-parking-authority.js';
const idle={steer:0,throttle:0,brake:0,handbrake:0};
test('parking is manually drivable at rest, and manual controls always override automated parking',()=>{
 assert.equal(parkingAuthority({manual:idle,mode:'summon',hold:false}).owner,'manual');
 assert.equal(parkingAuthority({manual:{...idle,throttle:.8},mode:'summon',direction:'forward',hold:true}).owner,'manual');
 assert.equal(parkingAuthority({manual:{...idle,steer:-.3},mode:'parallel',autoparkState:'reverse turn',hold:true}).owner,'manual');
 assert.equal(parkingAuthority({manual:{...idle,brake:.2},mode:'perpendicular',autoparkState:'scanning',hold:true}).owner,'manual');
 assert.equal(parkingAuthority({manual:idle,mode:'parallel',autoparkState:'ready',hold:false}).owner,'manual');
});
test('pressing Summon grants it control; release or parking completion holds the brake until driver input',()=>{
 assert.equal(parkingAuthority({manual:idle,mode:'summon',direction:'reverse',hold:true}).owner,'summon');
 assert.equal(parkingAuthority({manual:idle,mode:'summon',hold:true}).owner,'summon');
 assert.equal(parkingAuthority({manual:idle,mode:'parallel',autoparkState:'positioning',hold:true}).owner,'autopark');
 assert.equal(parkingAuthority({manual:idle,mode:'parallel',autoparkState:'complete',hold:true}).owner,'autopark');
 assert.equal(parkingAuthority({manual:{...idle,throttle:1},mode:'parallel',autoparkState:'complete',hold:true}).owner,'manual');
});
