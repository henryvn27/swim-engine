import test from 'node:test';import assert from 'node:assert/strict';
import {fixedTunnelBrightness,tunnelAmbient} from '../src/tunnel-lighting.js';
test('continuous tunnel light field is fixed in road coordinates and softly overlaps',()=>{
 assert.equal(fixedTunnelBrightness(700),0);assert.equal(fixedTunnelBrightness(963),0);
 let min=Infinity,max=-Infinity,step=0;
 for(let z=815;z<930;z+=.35){
  const value=fixedTunnelBrightness(z);min=Math.min(min,value);max=Math.max(max,value);
  step=Math.max(step,Math.abs(fixedTunnelBrightness(z+.35)-value));
 }
 assert(min>.64&&max<1.01&&step<.025);
});
test('streetlight bank fades away under cover without pulsing or leaving cars unlit',()=>{
 const r=tunnelAmbient({hemisphere:.13,sun:.12,fill:.07,street:540},1);
 assert.equal(r.street,0);assert(r.hemisphere>=.24);assert(r.fill>=.17);
});
