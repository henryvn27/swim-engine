import test from 'node:test';
import assert from 'node:assert/strict';
import {driveSoundState,DriveAudio} from '../src/audio.js';
test('motor pitch tracks six-cylinder four-stroke RPM; rolling and wind vary with speed',()=>{
 const idle=driveSoundState({speed:0,rpm:1000});
 const fast=driveSoundState({speed:70,rpm:6000,throttle:1});
 assert.equal(idle.fire,50);assert.equal(fast.fire,300);
 assert.equal(idle.rolling,0);assert(fast.pace>.9);assert.equal(fast.load,1);
});
test('throttle inferred from increasing speed; braking cuts load; drifting and scrape trigger independently',()=>{
 const steady=driveSoundState({speed:40,rpm:4000,time:1},{speed:40,time:.9});
 const acceleration=driveSoundState({speed:40,rpm:4000,time:1},{speed:39,time:.9});
 assert(acceleration.load>steady.load);
 const braking=driveSoundState({speed:40,rpm:4000,throttle:1,braking:true,drifting:true,scraping:true});
 assert(braking.load<.25);assert(braking.slip>.8);assert.equal(braking.scrape,1);
});
test('all control values finite despite absent inputs and bounded with outliers',()=>{
 for(const s of [{},{speed:NaN,rpm:Infinity},{speed:999,rpm:50000,throttle:12,slip:3,scrape:8,braking:true}]){
  const p=driveSoundState(s);for(const k of ['speed','rpm','fire','load','pace','rolling','slip','brake','accel','scrape'])assert(Number.isFinite(p[k]),k);
  for(const k of ['load','pace','rolling','slip','brake','scrape'])assert(p[k]>=0&&p[k]<=1,k);
 }
});
test('audio API harmless before user gesture or after disposal',()=>{
 const a=new DriveAudio();a.update({},true);a.impact();a.dispose();a.update({},false);
 assert.equal(a.active,false);
});

test('WebAudio graph connects both motor and impact cues to master compressor, schedules mute and disposes',async()=>{
 const param=(value=0)=>({value,setTargetAtTime(v){this.value=v},setValueAtTime(v){this.value=v},exponentialRampToValueAtTime(v){this.value=v}});
 const node=()=>({connections:[],connect(n){this.connections.push(n);return n},disconnect(){this.connections=[]},start(){this.started=true},stop(){this.stopped=true}});
 const osc=()=>({...node(),frequency:param(),setPeriodicWave(w){this.wave=w}});
 class Context {
  constructor(){this.sampleRate=44100;this.currentTime=0;this.state='running';this.destination=node()}
  createGain(){return {...node(),gain:param()}}
  createDynamicsCompressor(){return {...node(),threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()}}
  createBiquadFilter(){return {...node(),frequency:param(),Q:param()}}
  createOscillator(){return osc()}
  createPeriodicWave(real,imag){return {real,imag}}
  createBuffer(_n,length){const data=new Float32Array(length);return {getChannelData(){return data}}}
  createBufferSource(){return {...node(),playbackRate:param(1)}}
  async resume(){this.state='running'} async suspend(){this.state='suspended'} async close(){this.state='closed'}
 }
 globalThis.window={AudioContext:Context,addEventListener(){},removeEventListener(){}};
 try{
  const a=new DriveAudio();a.start();
  assert(a.ctx);assert(a.sources.includes(a.engine));assert.equal(a.sources.filter(n=>n.loop).length,2);
  a.update({speed:0,rpm:1000,time:0,gear:1},true);assert.equal(a.engine.frequency.value,50);
  a.ctx.currentTime=.4;a.update({speed:70,rpm:6500,throttle:1,time:.1,gear:2},true);
  assert.equal(a.engine.frequency.value,325);assert.equal(a.tire.gain.gain.value,0);assert.equal(a.scrape.gain.gain.value,0);
  assert(a.engineGain.connections.includes(a.master));
  assert(a.master.connections.includes(a.compressor));
  assert(a.compressor.connections.includes(a.ctx.destination));
  a.impact(1);assert(a.transients.size>=2);
  const count=a.transients.size;a.impact(1);assert.equal(a.transients.size,count);
  // Exercise live update routing, not only the pure gain function.
  a.rainSources=[{level:a.ctx.createGain()},{level:a.ctx.createGain()}];
  const throttleState={speed:70,rpm:6500,throttle:1,time:.2,gear:2,camera:1};
  a.update({...throttleState,weather:'rain'},true);
  assert(a.rainSources[0].level.gain.value>0);
  assert(a.rainSources[1].level.gain.value>a.rainSources[0].level.gain.value);
  assert(a.rainSources.every(x=>x.level.gain.value<.28));
  const currentEngine=a.engineGain.gain.value;
  a.update({...throttleState,weather:'clear',time:.3},true);
  assert(a.rainSources.every(x=>x.level.gain.value===0));
  assert.equal(a.engineGain.gain.value,currentEngine);
  // The recorded impact branch distinguishes contact severity and avoids synthetic impacts.
  a.impactBuffers.light={kind:'light'};a.impactBuffers.heavy={kind:'heavy'};
  a.ctx.currentTime=1;
  const previousSources=new Set(a.transients);a.impact(.20);
  let newly=[...a.transients].filter(n=>!previousSources.has(n));
  assert.equal(newly.length,1);assert.equal(newly[0].buffer.kind,'light');
  a.ctx.currentTime=1.5;const beforeHeavy=new Set(a.transients);a.impact(.96);
  newly=[...a.transients].filter(n=>!beforeHeavy.has(n));
  assert.deepEqual(newly.map(n=>n.buffer.kind).sort(),['light']);
  assert(newly.every(n=>n.connections[0].connections[0].connections.includes(a.master)));
  a.scrapeRecording={source:a.ctx.createBufferSource(),level:a.ctx.createGain(),tone:a.ctx.createBiquadFilter()};
  a.update({speed:50,rpm:5000,time:.4,gear:2,scrape:.8},true);
  assert(a.scrapeRecording.level.gain.value>.07);assert.equal(a.scrape.gain.gain.value,0);
  a.update({speed:50,rpm:5000,time:.5,gear:2,scrape:0},true);
  assert.equal(a.scrapeRecording.level.gain.value,0);
  // Recorded-engine upshift still unloads the motor, but never adds the vocal-like synth sweep.
  a.recorded=[{rpm:4000,layer:'on',source:a.ctx.createBufferSource(),level:a.ctx.createGain()}];
  a.recordedFilter=a.ctx.createBiquadFilter();a.ctx.currentTime=2;
  const preShift=a.transients.size;
  a.update({speed:70,rpm:5000,time:.6,gear:3,throttle:1},true);
  assert.equal(a.lastShift,2);assert.equal(a.transients.size,preShift);
  const shiftedLevel=a.recorded[0].level.gain.value;
  a.ctx.currentTime=2.2;a.update({speed:70,rpm:5000,time:.8,gear:3,throttle:1},true);
  assert(a.recorded[0].level.gain.value>shiftedLevel);



  a.update({speed:40,rpm:4500,time:3,gear:4,pursuit:{phase:'chase',sirens:[{id:100001,distance:19,pan:-.5},{id:100002,distance:35,pan:.5}]}},true);
  assert(a.patrolVoices[0].level.gain.value>a.patrolVoices[1].level.gain.value);
  assert(a.patrolVoices[1].level.gain.value>0);assert.equal(a.patrolVoices[2].level.gain.value,0);
  a.hornBuffer={};a.passbyBuffer={};a.setMix('calm');
  const beforeCalm=a.transients.size;
  assert.equal(a.honk(),false);assert.equal(a.emergencyPass(),false);a.impact(1);
  assert.equal(a.transients.size,beforeCalm);
  a.update({speed:40,rpm:4500,time:3.1,gear:4,scrape:1,slip:1,weather:'rain',pursuit:{phase:'chase',sirens:[{id:1,distance:5}]}},true);
  assert(a.recorded[0].level.gain.value>0);assert(a.rainSources[0].level.gain.value>0);
  assert.equal(a.tire.gain.gain.value,0);assert.equal(a.scrapeRecording.level.gain.value,0);assert(a.patrolVoices.every(v=>v.level.gain.value===0));
  a.setMix('standard');
  a.hornBuffer={duration:2.1};a.shortHornBuffer={duration:.425};
  a.ctx.currentTime=7;
  assert.equal(a.honk(12,0,'tap'),true);const short=[...a.transients].at(-1);
  assert.equal(short.buffer,a.shortHornBuffer);assert(short.connections[0].connections[0].gain.value<.35);
  assert.equal(a.honk(12,0,'long'),false); // shared anti-spam cooldown
  a.ctx.currentTime=10;
  assert.equal(a.honk(12,0,'long'),true);const held=[...a.transients].at(-1);
  assert.equal(held.buffer,a.hornBuffer);assert(held.connections[0].connections[0].gain.value>short.connections[0].connections[0].gain.value);
  a.engineOnly=true;assert.equal(a.emergencyPass(),false);a.engineOnly=false;
  assert.equal(a.emergencyPass(),true);
  a.toggle();assert.equal(a.master.gain.value,0);await new Promise(r=>setTimeout(r,240));assert.equal(a.ctx.state,'suspended');
  a.dispose();assert.equal(a.ctx,null);assert.equal(a.sources.length,0);assert.equal(a.transients.size,0);
 } finally {delete globalThis.window}
});

test('recorded engine crossfade has equal-power continuity and correct anchor selection',async()=>{const{engineLoopWeights}=await import('../src/audio.js');assert.deepEqual(engineLoopWeights(1055),[1,0,0]);assert.deepEqual(engineLoopWeights(2000),[0,1,0]);assert.deepEqual(engineLoopWeights(3120),[0,0,1]);for(let rpm=650;rpm<8800;rpm+=20){const w=engineLoopWeights(rpm);assert(Math.abs(w.reduce((s,v)=>s+v*v,0)-1)<1e-10);assert(w.every(v=>v>=0&&v<=1))}});

test('rain mix remains audible but subordinate to Turbo engine, preserves camera perspectives and dry gating',async()=>{
 const {rainMixGains}=await import('../src/audio.js');
 // Equal-power RMS approximation for the independently recorded roof/glass beds.
 const rainRms=(g)=>Math.sqrt((10**(-25.257/20)*g[0])**2+(10**(-28.680/20)*g[1])**2);
 const offIdle=10**(-24.5/20)*.66;
 const onHigh=10**(-19.0/20)*1.16;
 for(const camera of [0,1,2]){
  const idle=rainMixGains('rain',camera,0),full=rainMixGains('rain',camera,1);
  assert(idle.every((v)=>v>0&&v<.38));
  assert(full.every((v,i)=>v<idle[i]));
  assert(20*Math.log10(rainRms(idle)/offIdle)<-5);
  assert(20*Math.log10(rainRms(full)/onHigh)<-15);
  assert.deepEqual(rainMixGains('clear',camera,1),[0,0]);
  assert.deepEqual(rainMixGains('night',camera,1),[0,0]);
 }
 assert(rainMixGains('rain',0,0)[0]>rainMixGains('rain',1,0)[0]);
 assert(rainMixGains('rain',1,0)[1]>rainMixGains('rain',0,0)[1]);
});

test('single soft collision sound remains proportional and never adds glass',async()=>{
 const {collisionMix,scrapeMix}=await import('../src/audio.js');
 assert.equal(collisionMix(.2).heavy,undefined);
 assert(collisionMix(.4).light>collisionMix(.2).light);
 assert(collisionMix(.9).light>collisionMix(.65).light);
 assert(collisionMix(1).light<.22);assert(collisionMix(.2,'rail').light<collisionMix(.2).light);
 assert.equal(scrapeMix(0,100),0);
 assert.equal(scrapeMix(1,0),0);
 assert.equal(scrapeMix(.05,100),0);
 assert(scrapeMix(.8,15)>scrapeMix(.4,15));
});
