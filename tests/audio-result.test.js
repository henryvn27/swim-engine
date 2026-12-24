import test from 'node:test';
import assert from 'node:assert/strict';
import {DriveAudio} from '../src/audio.js';
import {WASTED_DELAY,WASTED_LENGTH,wastedWave} from '../src/wasted-sound.js';
function fixture(){
 const a=new DriveAudio(),param=(v=0)=>({value:v,setTargetAtTime(v){this.value=v}});
 const node=()=>({connections:[],connect(n){this.connections.push(n);return n},disconnect(){this.connections=[]}});
 a.ctx={currentTime:4,sampleRate:48000,state:'running',
  createGain(){return {...node(),gain:param()}},
  createBuffer(ch,n){const b=new Float32Array(n);return {getChannelData(){return b}}},
  createBufferSource(){return {...node(),start(t){this.startTime=t},stop(){this.stopped=true}}},
  async suspend(){this.state='suspended'},async close(){this.state='closed'}
 };
 a.master=a.ctx.createGain();a.master.gain.value=.68;a.compressor=node();
 return a;
}
test('original mono cue has short silent-edge fade and safe peak',()=>{
 const pcm=wastedWave(48000);
 assert.equal(pcm.length,Math.round(48000*WASTED_LENGTH));assert.equal(WASTED_DELAY,.17);
 assert.equal(pcm[0],0);assert(Math.abs(pcm.at(-1))<.001);
 const peak=pcm.reduce((p,v)=>Math.max(p,Math.abs(v)),0);
 assert(peak>.23&&peak<.25);
 assert.deepEqual(pcm,wastedWave(48000));
});
test('WASTED alone schedules once after 170ms, gameplay fades but cue bypasses the fade',()=>{
 const a=fixture();
 try{
  assert.equal(a.playResult('Run over.'),false);
  assert.equal(a.playResult('Paused.'),false);
  assert.equal(a.playResult('WASTED'),true);
  const {source,level}=a.resultCue;
  assert.equal(source.startTime,4.17);assert(source.connections.includes(level));assert(level.connections.includes(a.compressor));
  assert.equal(a.playResult('WASTED'),false);
  a.update({pursuit:{result:'Caught'}},false);
  assert.equal(a.master.gain.value,0);assert.equal(a.resultCue.source,source);assert.equal(a.suspendTimer,null);
  source.onended();assert.equal(a.resultCue,null);assert(a.suspendTimer);
 }finally{a.dispose()}
});
test('mute, Calm, Engine Only and retry prevent or cancel a queued result sound',()=>{
 const a=fixture();
 try{
  a.muted=true;assert.equal(a.playResult('WASTED'),false);a.muted=false;
  a.setMix('calm');assert.equal(a.playResult('WASTED'),false);
  a.setMix('standard');a.engineOnly=true;assert.equal(a.playResult('WASTED'),false);a.engineOnly=false;
  a.playResult('WASTED');const first=a.resultCue.source;
  a.update({state:'ready'},false);assert.equal(a.resultCue,null);assert.equal(first.stopped,true);
  a.playResult('WASTED');const second=a.resultCue.source;
  a.toggle();assert.equal(a.resultCue,null);assert.equal(second.stopped,true);
 }finally{a.dispose()}
});
