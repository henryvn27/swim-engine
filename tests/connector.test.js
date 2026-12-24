import test from 'node:test';import assert from 'node:assert/strict';
import {center,heading} from '../src/sim.js';
import {connectorSection,rampWidth,tunnelBlend,TUNNEL} from '../src/connector.js';
test('signature route presents curve, merge, tunnel and skyline in order',()=>{
 assert.deepEqual([330,550,850,1060,1400].map(connectorSection),['curve','merge','tunnel','skyline','main']);
 assert.equal(center(530)>50,true);
});
test('shared road heading stays continuous and agrees with the rendered centerline',()=>{
 let prior=heading(0);
 for(let z=1;z<=1400;z++){
  assert(Math.abs(heading(z)-prior)<.011);
  const actual=Math.atan((center(z+.05)-center(z-.05))/.10);
  assert(Math.abs(heading(z)-actual)<1e-5);
  prior=heading(z);
 }
});
test('right merge apron is bounded, smoothly folds back, and ends before the tunnel',()=>{
 assert.equal(rampWidth(499),0);assert(rampWidth(548)>3.2);assert(rampWidth(675)>1);
 assert.equal(rampWidth(766),0);
 for(let z=490;z<770;z++)assert(Math.abs(rampWidth(z+1)-rampWidth(z))<.14);
 assert.equal(tunnelBlend(TUNNEL.start-1),0);assert.equal(tunnelBlend(850),1);
 assert.equal(tunnelBlend(TUNNEL.end+1),0);
});

test('daytime tunnel headlights trigger near entry, stretch through the tunnel, and clear on exit',async()=>{
 const {tunnelHeadlights,TUNNEL}=await import('../src/connector.js');
 assert.equal(tunnelHeadlights(320),0);
 assert(tunnelHeadlights(TUNNEL.start-12)>.3);
 assert.equal(tunnelHeadlights(TUNNEL.start+35),1);
 assert.equal(tunnelHeadlights(TUNNEL.end+16),0);
});
