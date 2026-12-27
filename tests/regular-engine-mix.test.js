import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DriveAudio} from '../src/audio.js';
const param=(value=0)=>({value,setTargetAtTime(v){this.value=v},setValueAtTime(v){this.value=v},exponentialRampToValueAtTime(v){this.value=v}});
const node=()=>({connections:[],connect(n){this.connections.push(n);return n},disconnect(){this.connections=[]},start(){},stop(){}});
class Context{
 constructor(){this.sampleRate=1000;this.currentTime=1;this.state='running';this.destination=node();this.resumeCalls=0;}
 createGain(){return {...node(),gain:param()}}
 createDynamicsCompressor(){return {...node(),threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()}}
 createBiquadFilter(){return {...node(),frequency:param(),Q:param()}}
 createOscillator(){return {...node(),frequency:param(),setPeriodicWave(){}}}
 createPeriodicWave(){return {}}
 createBuffer(_n,length){const data=new Float32Array(length);return{getChannelData(){return data}}}
 createBufferSource(){return {...node(),playbackRate:param(1)}}
 async resume(){this.resumeCalls++;this.state='running'}async suspend(){this.state='suspended'}async close(){this.state='closed'}
}
const setup=fn=>{globalThis.window={AudioContext:Context,addEventListener(){},removeEventListener(){}};const all=[];const make=opts=>{const a=new DriveAudio([],null,opts);all.push(a);a.start();return a};try{return fn(make)}finally{all.forEach(a=>a.dispose());delete globalThis.window;delete globalThis.document}};
const driving={speed:30,rpm:4000,gear:3,time:1,throttle:.65,weather:'rain',camera:0,scrape:.4,slip:.8};
test('regular casual synthetic and recorded gain changes only engine channels and keep original compressor, master, weather and effects',()=>setup(make=>{
 const old=make({}),newer=make({regularEngineMix:true});
 for(const a of [old,newer]){a.rainSources=[{level:a.ctx.createGain()},{level:a.ctx.createGain()}];a.update(driving,true)}
 assert.equal(newer.engineGain.gain.value,1.5*old.engineGain.gain.value);assert.equal(newer.intakeGain.gain.value,1.5*old.intakeGain.gain.value);
 for(const name of ['master','compressor'])for(const k of ['gain','threshold','ratio','knee','attack','release'])assert.equal(newer[name][k]?.value,old[name][k]?.value);
 assert.equal(newer.tire.gain.gain.value,old.tire.gain.gain.value);assert.equal(newer.scrape.gain.gain.value,old.scrape.gain.gain.value);
 assert.deepEqual(newer.rainSources.map(x=>x.level.gain.value),old.rainSources.map(x=>x.level.gain.value));
 for(const a of [old,newer]){a.recorded=[{rpm:4000,layer:'on',source:a.ctx.createBufferSource(),level:a.ctx.createGain()}];a.recordedFilter=a.ctx.createBiquadFilter();a.update(driving,true)}
 assert.equal(newer.recorded[0].level.gain.value,2*old.recorded[0].level.gain.value);assert.equal(newer.engineGain.gain.value,0);assert.equal(old.engineGain.gain.value,0);assert.equal(newer.recorded[0].source.playbackRate.value,old.recorded[0].source.playbackRate.value);
 newer.muted=true;newer.update(driving,true);assert.equal(newer.master.gain.value,0);
}));
test('EV remains much quieter than combustion and scales only its existing motor gain',()=>setup(make=>{const old=make({ev:true}),newer=make({ev:true,regularEngineMix:true});for(const a of [old,newer])a.update(driving,true);assert.equal(newer.evGain.gain.value,2*old.evGain.gain.value);assert(newer.evGain.gain.value<.03);assert.equal(newer.engineGain.gain.value,0);assert.equal(newer.master.gain.value,old.master.gain.value)}));
test('ordinary drive gesture can resume parked inactive context, but never unmutes or resumes hidden or legacy mode',()=>setup(make=>{const a=make({regularEngineMix:true}),old=make({});for(const x of [a,old])x.ctx.state='suspended';assert.equal(a.active,false);assert.equal(a.unlockForDrive(),true);assert.equal(a.ctx.resumeCalls,1);assert.equal(a.master.gain.value,0);assert.equal(a.active,false);a.ctx.state='suspended';a.muted=true;assert.equal(a.unlockForDrive(),false);assert.equal(a.ctx.resumeCalls,1);assert.equal(a.muted,true);a.muted=false;globalThis.document={hidden:true,removeEventListener(){}};assert.equal(a.unlockForDrive(),false);assert.equal(a.ctx.resumeCalls,1);delete globalThis.document;assert.equal(old.unlockForDrive(),false);assert.equal(old.ctx.resumeCalls,0);a.ctx.state='interrupted';assert.equal(a.unlockForDrive(),true);assert.equal(a.ctx.resumeCalls,2)}));
test('regular entry opts in only outside Daily/ranked and explicitly routes ordinary user gestures',()=>{const s=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');assert.match(s,/regularEngineMix:\(\)=>!daily&&!rankedDrive&&!wasRanked&&!rankedUI\?\.active\(\)/);assert.match(s,/event\?\.isTrusted\|\|navigator\.userActivation\?\.isActive===true/);assert.match(s,/#home-play'\)\.onclick=e=>\{driveFromHome\(\);if\(!homeOpen&&!paused\)unlockDriveGesture\(e\)/);assert.match(s,/#pause-resume'\)\.onclick=e=>\{begin\(\);if\(!homeOpen&&!paused\)unlockDriveGesture\(e\)/);assert.match(s,/touch'\)\.addEventListener\('pointerup'/)});

test('dynamic ranked entry and exit gates engine gains and explicit unlock without reconstructing audio graph',()=>setup(make=>{let casual=true;const a=make({regularEngineMix:()=>casual}),old=make({});a.update(driving,true);old.update(driving,true);assert.equal(a.engineGain.gain.value,1.5*old.engineGain.gain.value);casual=false;a.update(driving,true);assert.equal(a.engineGain.gain.value,old.engineGain.gain.value);assert.equal(a.intakeGain.gain.value,old.intakeGain.gain.value);a.ctx.state='suspended';assert.equal(a.unlockForDrive(),false);assert.equal(a.ctx.resumeCalls,0);casual=true;assert.equal(a.unlockForDrive(),true);assert.equal(a.ctx.resumeCalls,1);a.update(driving,true);assert.equal(a.engineGain.gain.value,1.5*old.engineGain.gain.value)}));
