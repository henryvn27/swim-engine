import {WASTED_DELAY,wastedWave} from './wasted-sound.js';
// Recorded Porsche 911 exhaust loops plus original contact cues.
// Porsche Turbo load/coast recordings: CC BY 3.0; attribution in game credits and docs.
// Six-cylinder four-stroke exhaust firing order (three pulses per crankshaft revolution),
// mechanical texture, real weather and short collision transients.
const clamp = (x,a=0,b=1) => Math.max(a,Math.min(b,x));
const finite = (x,f=0) => Number.isFinite(x)?x:f;
const ease = (x) => {x=clamp(x);return x*x*(3-2*x)};
export function driveSoundState(s,previous) {
  const speed=Math.abs(finite(s.speed)),rpm=clamp(finite(s.rpm,950),650,8800);
  const dt=finite(s.time)-finite(previous?.time);
  const accel=previous&&dt>0&&dt<.3?clamp((speed-Math.abs(finite(previous.speed)))/dt,-18,12):0;
  const throttle=Number.isFinite(s.throttle)?clamp(s.throttle):clamp(.22+accel*.13+(rpm/8500)*.22);
  const brake=clamp(finite(s.braking,s.braking?1:0));
  const load=throttle*(1-brake*.82);
  const pace=ease(speed/80), rolling=ease(speed/35);
  const steer=Math.abs(finite(s.steering));
  const slip=clamp(Math.max(finite(s.slip),s.drifting?.82:0,ease((speed-17)/43)*ease((steer-.28)/.72)*.35,brake*ease((speed-14)/45)*.18));
  return {speed,rpm,fire:rpm/20,load,pace,rolling,slip,brake,gear:s.gear,accel,
    scrape:clamp(finite(s.scrape,s.scraping?1:0))};
}
const set=(param,value,t,lag=.055)=>param.setTargetAtTime(value,t,lag);
function noise(c,seconds=2.1,seed=125) {
  const n=Math.round(c.sampleRate*seconds),buffer=c.createBuffer(1,n,c.sampleRate);
  const a=buffer.getChannelData(0);
  for(let i=0;i<n;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;a[i]=seed/0x80000000-1}
  // Stitch the transition at the loop seam to avoid a click.
  const fade=Math.min(128,n>>2);
  for(let i=0;i<fade;i++){const w=i/fade;a[i]*=w;a[n-1-i]*=w}
  return buffer;
}
function filter(c,type,hz,q=.7){const x=c.createBiquadFilter();x.type=type;x.frequency.value=hz;x.Q.value=q;return x}
function gain(c,value=0){const g=c.createGain();g.gain.value=value;return g}
function wire(...nodes){for(let i=0;i<nodes.length-1;i++)nodes[i].connect(nodes[i+1]);return nodes.at(-1)}
function periodic(c,coefficients) {
  // Mostly asymmetric exhaust pulse, rolled-off harmonics instead of a raw sawtooth.
  return c.createPeriodicWave(new Float32Array(coefficients.length),Float32Array.from(coefficients));
}
export function engineLoopWeights(rpm,anchors=[1055,2000,3120]){
 const w=anchors.map(()=>0);if(!anchors.length)return w;
 if(rpm<=anchors[0]){w[0]=1;return w}if(rpm>=anchors.at(-1)){w[w.length-1]=1;return w}
 const r=Math.log(Math.max(1,rpm)),a=anchors.map(Math.log),i=a.findIndex((x,i)=>i>0&&r<=x)-1;
 const t=ease((r-a[i])/(a[i+1]-a[i]));w[i]=Math.sqrt(1-t);w[i+1]=Math.sqrt(t);return w
}
// Keep recorded weather audible as ambience, never the foreground engine.
// Gain targets are calibrated against the actual roof/glass and Turbo loop RMS.
export function rainMixGains(weather,camera,engineLoad=0){
 if(weather!=="rain")return [0,0];
 const duck=1-.28*clamp(finite(engineLoad));
 if(import.meta.env?.VITE_SWIM_VISION!=='true'){
  if(camera==='driver-cockpit')return [.16*duck,.14*duck];
  if(camera==='driver-hood')return [.23*duck,.37*duck];
 }
 return camera===1?[.23*duck,.37*duck]:[.32*duck,.24*duck];
}
// One muted metal-body thud; stronger contacts change level and tone, not the source.
export function collisionMix(severity,kind='body'){
 const force=clamp(finite(severity,0));
 return {light:(.047+.16*force**.70)*(kind==='rail'?.8:1),force};
}
export function scrapeMix(scrape,speed){
 return .13*ease((clamp(finite(scrape))-.12)/.85)*ease(Math.abs(finite(speed))/7);
}
export class DriveAudio{
  constructor(recordings=[],hornURL=null,ambience={}){this.ambience=ambience;this.engineOnly=!!ambience.engineOnly;this.calm=false;this.rainSources=[];this.rainLoading=false;this.passbyBuffer=null;this.impactBuffers={};this.scrapeRecording=null;this.lastPassby=-99;this.recordings=recordings;this.hornURL=hornURL;this.hornBuffer=null;this.shortHornBuffer=null;this.lastHorn=-99;this.recorded=[];this.muted=false;this.active=false;this.lastImpact=-99;this.lastShift=-99;this.previous=null;this.suspendTimer=null;this.sources=[];this.transients=new Set();this.resultCue=null;this.resultBuffer=null}
  setMix(mix){
    const calm=mix==='calm';if(this.calm===calm)return;this.calm=calm;
    if(!calm||!this.ctx)return;
    this.stopResultCue();
    for(const source of this.transients)try{source.stop()}catch{}
    const time=this.ctx.currentTime;
    for(const node of [this.tire?.gain,this.scrape?.gain,this.scrapeRecording?.level,...(this.patrolVoices||[]).map(v=>v.level)])if(node)set(node.gain,0,time,.025);
  }
  start(){
    if(this.ctx){if(this.ctx.state==='suspended'&&this.active&&!this.muted)this.ctx.resume().catch(()=>{});return}
    try{
      const A=window.AudioContext||window.webkitAudioContext;if(!A)return;
      const c=this.ctx=new A();
      this.master=gain(c,0);this.compressor=c.createDynamicsCompressor();
      Object.assign(this.compressor.threshold,{value:-13});this.compressor.knee.value=14;this.compressor.ratio.value=8;this.compressor.attack.value=.003;this.compressor.release.value=.13;
      wire(this.master,this.compressor,c.destination);
      this.engineGain=gain(c,.16);this.engineFilter=filter(c,'lowpass',600,.7);
      wire(this.engineFilter,this.engineGain,this.master);
      const osc=(wave,level,target)=>{const o=c.createOscillator();if(typeof wave==='string')o.type=wave;else o.setPeriodicWave(wave);const g=gain(c,level);wire(o,g,target);o.frequency.value=45;o.start();this.sources.push(o);return o};
      this.engine=osc(periodic(c,[0,1,.59,.36,.23,.12,.085,.05]),.60,this.engineFilter);
      this.crank=osc(periodic(c,[0,1,.14,.25,.08]),.32,this.engineFilter);
      this.intakeFilter=filter(c,'bandpass',650,1.3);this.intakeGain=gain(c,0);
      wire(this.intakeFilter,this.intakeGain,this.master);
      this.mechanical=osc(periodic(c,[0,1,.27,.12,.09]),.25,this.intakeFilter);
      if(this.ambience.ev){this.evGain=gain(c,0);wire(this.evGain,this.master);this.motorTone=osc('sine',.80,this.evGain);this.driveTone=osc('sine',.23,this.evGain);}
      this.noise=noise(c,2.3);
      const bed=(type,hz,q,target,buffer=this.noise)=>{const source=c.createBufferSource(),f=filter(c,type,hz,q),g=gain(c,0);source.buffer=buffer;source.loop=true;wire(source,f,g,target);source.start();this.sources.push(source);return{source,filter:f,gain:g}};
      this.tire=bed('bandpass',1360,6.0,this.master);
      this.scrape=bed('bandpass',520,1.6,this.master);
      this.patrolVoices=Array.from({length:3},()=>{const level=gain(c,0),pan=c.createStereoPanner?.();if(pan)wire(level,pan,this.master);else level.connect(this.master);return{level,pan,tone:osc(periodic(c,[0,1,.24,.14,.075]),.65,level)}});
      if(this.recordings.length)this.loadRecordings(c);if(this.hornURL)this.loadHorn(c);if(this.ambience.shortHornURL)this.loadHorn(c,this.ambience.shortHornURL,true);if(this.ambience.ambientSiren)this.loadPassby(c);if(this.ambience.impactLight||this.ambience.scrapeMetal)this.loadCollisionAudio(c);
      this.hidden=()=>{if(document.hidden){this.stopResultCue();this.active=false;this.previous=null;this.quiet();if(c.state==='running')c.suspend().catch(()=>{})}};
      this.pageHide=()=>this.dispose();
      if(typeof document!=='undefined')document.addEventListener('visibilitychange',this.hidden);
      if(typeof window!=='undefined')window.addEventListener('pagehide',this.pageHide,{once:true});
    }catch{this.dispose()}
  }
  // Call synchronously on an ordinary driving gesture. A menu-created context
  // may have parked; never change the user's explicit mute or play when hidden.
  usesRegularEngineMix(){
    const eligible=this.ambience.regularEngineMix;
    return eligible===true||(typeof eligible==='function'&&eligible()===true);
  }
  unlockForDrive(){
    if(!this.usesRegularEngineMix()||this.muted||(typeof document!=='undefined'&&document.hidden))return false;
    if(!this.ctx)this.start();
    const c=this.ctx;
    if(!c||c.state==='closed')return false;
    if(c.state==='suspended'||c.state==='interrupted')c.resume().catch(()=>{});
    return true;
  }
  async loadRecordings(c){
    try{
      const buffers=await Promise.all(this.recordings.map(async({url})=>{const response=await fetch(url);if(!response.ok)throw Error('Recorded engine unavailable');return c.decodeAudioData(await response.arrayBuffer())}));
      if(this.ctx!==c||c.state==='closed')return;
      this.recordedFilter=filter(c,'lowpass',3000,.7);wire(this.recordedFilter,this.master);
      this.recorded=buffers.map((buffer,i)=>{const source=c.createBufferSource(),level=gain(c,0);source.buffer=buffer;source.loop=true;wire(source,level,this.recordedFilter);source.start();this.sources.push(source);return{source,level,rpm:this.recordings[i].rpm,layer:this.recordings[i].layer||"on"}});
      if(typeof document!=='undefined')document.body.dataset.engineAudio='recorded';
    }catch{if(typeof document!=='undefined')document.body.dataset.engineAudio='synthetic-fallback'}
  }
  async loadHorn(c,url=this.hornURL,short=false){try{let r=await fetch(url);if(!r.ok)return;let buffer=await c.decodeAudioData(await r.arrayBuffer());if(this.ctx===c)this[short?'shortHornBuffer':'hornBuffer']=buffer}catch{}}
  honk(distance=12,pan=0,style='tap'){
   if(this.calm||this.engineOnly||!this.ctx||this.muted||!this.active||this.ctx.state!=='running')return false;
   const long=style==='long',buffer=long?this.hornBuffer||this.shortHornBuffer:this.shortHornBuffer||this.hornBuffer;
   if(!buffer)return false;
   const c=this.ctx,t=c.currentTime;if(t-this.lastHorn<2.8)return false;this.lastHorn=t;
   const gainValue=(long?.68:.48)/(1+Math.max(0,distance)/28);
   const source=c.createBufferSource(),g=gain(c,gainValue),f=filter(c,'lowpass',Math.max(800,6600-distance*55));
   source.buffer=buffer;source.playbackRate.value=.98+Math.random()*.045;
   const stereo=c.createStereoPanner?.();if(stereo){stereo.pan.value=clamp(pan,-1,1);wire(source,f,g,stereo,this.master)}else wire(source,f,g,this.master);
   this.transients.add(source);source.onended=()=>{source.disconnect();f.disconnect();g.disconnect();stereo?.disconnect();this.transients.delete(source)};
   source.start(t);
   // During startup, don't turn a quick warning into a long blast just
   // because the short file hasn't decoded. Fade the long sample instead.
   if(!long&&buffer===this.hornBuffer&&buffer.duration>.45){
    g.gain.setValueAtTime(gainValue,t+.25);g.gain.exponentialRampToValueAtTime(.0001,t+.40);source.stop(t+.41);
   }
   return true;
  }
  async loadCollisionAudio(c){
   const decode=async url=>{const r=await fetch(url);if(!r.ok)throw Error('Collision recording unavailable');return c.decodeAudioData(await r.arrayBuffer())};
   await Promise.allSettled([
    ...[['light',this.ambience.impactLight]].filter(x=>x[1]).map(async ([kind,url])=>{const b=await decode(url);if(this.ctx===c&&c.state!=='closed')this.impactBuffers[kind]=b}),
    ...(this.ambience.scrapeMetal?[decode(this.ambience.scrapeMetal).then(buffer=>{
      if(this.ctx!==c||c.state==='closed')return;
      const source=c.createBufferSource(),level=gain(c,0),tone=filter(c,'lowpass',3600,.7);
      source.buffer=buffer;source.loop=true;wire(source,tone,level,this.master);source.start();
      this.sources.push(source);this.scrapeRecording={source,level,tone};
    })]:[])
   ]);
  }
  recordedCollision(severity,kind){
   const c=this.ctx;if(!c||c.state!=='running'||this.muted||!this.active)return false;
   const buffer=this.impactBuffers.light;if(!buffer)return false;
   const mix=collisionMix(severity,kind),source=c.createBufferSource(),g=gain(c,mix.light),tone=filter(c,'lowpass',1000+mix.force*850,.68);
   source.buffer=buffer;source.playbackRate.value=1.0+.045*mix.force+(Math.random()-.5)*.04;
   wire(source,tone,g,this.master);this.transients.add(source);
   source.onended=()=>{source.disconnect();tone.disconnect();g.disconnect();this.transients.delete(source)};
   const t=c.currentTime,span=.20+.045*mix.force;g.gain.setValueAtTime(mix.light,t+.075);g.gain.exponentialRampToValueAtTime(.0001,t+span);source.start(t);source.stop(t+span);return true;
  }
  async loadRain(c){
   if(this.rainLoading||this.rainSources.length||!this.ambience.rainRoof)return;
   this.rainLoading=true;try{
    const data=await Promise.all([this.ambience.rainRoof,this.ambience.rainGlass].map(async url=>{let r=await fetch(url);if(!r.ok)throw Error('rain source unavailable');return c.decodeAudioData(await r.arrayBuffer())}));
    if(this.ctx!==c)return;this.rainSources=data.map(buffer=>{let source=c.createBufferSource(),level=gain(c,0);source.buffer=buffer;source.loop=true;wire(source,level,this.master);source.start();this.sources.push(source);return {source,level}});
   }catch{}finally{this.rainLoading=false}
  }
  async loadPassby(c){try{let r=await fetch(this.ambience.ambientSiren);if(!r.ok)return;let buf=await c.decodeAudioData(await r.arrayBuffer());if(this.ctx===c)this.passbyBuffer=buf}catch{}}
  emergencyPass(distance=30,pan=0){
   if(this.calm||this.engineOnly||!this.ctx||!this.passbyBuffer||!this.active||this.muted)return false;const c=this.ctx,t=c.currentTime;if(t-this.lastPassby<7)return false;this.lastPassby=t;
   const src=c.createBufferSource(),g=gain(c,.90/(1+distance/38)),panner=c.createStereoPanner?.();src.buffer=this.passbyBuffer;if(panner){panner.pan.value=clamp(pan,-1,1);wire(src,g,panner,this.master)}else wire(src,g,this.master);
   this.transients.add(src);src.onended=()=>{src.disconnect();g.disconnect();panner?.disconnect();this.transients.delete(src)};src.start();return true;
  }
  playResult(title){
    const c=this.ctx;
    if(title!=='WASTED'||this.resultCue||!c||c.state!=='running'||this.muted||this.calm||this.engineOnly||(typeof document!=='undefined'&&document.hidden))return false;
    if(!this.resultBuffer){
      const pcm=wastedWave(c.sampleRate);this.resultBuffer=c.createBuffer(1,pcm.length,c.sampleRate);
      this.resultBuffer.getChannelData(0).set(pcm);
    }
    const source=c.createBufferSource(),level=gain(c,.72);source.buffer=this.resultBuffer;
    // Independent of the gameplay master fade, but still inside the same output limiter.
    wire(source,level,this.compressor);
    this.resultCue={source,level};
    if(this.suspendTimer){clearTimeout(this.suspendTimer);this.suspendTimer=null}
    source.onended=()=>{if(this.resultCue?.source!==source)return;this.stopResultCue(false);if(!this.active)this.park()};
    source.start(c.currentTime+WASTED_DELAY);return true;
  }
  stopResultCue(stop=true){
    const cue=this.resultCue;if(!cue)return;this.resultCue=null;
    cue.source.onended=null;if(stop)try{cue.source.stop()}catch{}
    cue.source.disconnect();cue.level.disconnect();
  }
  quiet(){if(!this.ctx||!this.master)return;set(this.master.gain,0,this.ctx.currentTime,.018)}
  park(){
    this.quiet();
    if(this.muted)this.stopResultCue();
    if(this.resultCue||this.suspendTimer||!this.ctx||this.ctx.state!=='running')return;
    this.suspendTimer=setTimeout(()=>{this.suspendTimer=null;if(this.ctx&&(!this.active||this.muted)&&this.ctx.state==='running')this.ctx.suspend().catch(()=>{})},220);
  }
  update(s,active){
    if(!this.ctx)return;
    const c=this.ctx,t=c.currentTime;
    this.active=!!active&&!(typeof document!=='undefined'&&document.hidden);
    if(this.resultCue&&(this.active||s.pursuit?.result!=='Caught'))this.stopResultCue();
    if(!this.active||this.muted){this.park();this.previous=null;return}
    if(this.suspendTimer){clearTimeout(this.suspendTimer);this.suspendTimer=null}
    if(c.state==='suspended'){if(!this.resuming){this.resuming=true;c.resume().catch(()=>{}).finally(()=>{this.resuming=false})}return}
    const p=driveSoundState(s,this.previous);const rain=!this.engineOnly&&s.weather==="rain";if(rain&&!this.rainSources.length)this.loadRain(c);if(this.rainSources.length){const levels=rainMixGains(rain?"rain":"dry",s.camera,p.load);for(let i=0;i<this.rainSources.length;i++)set(this.rainSources[i].level.gain,levels[i]??0,t,.22);}
    const shift=this.previous&&s.gear!==this.previous.gear&&finite(s.time)>finite(this.previous.time)&&p.speed>4;
    if(shift&&t-this.lastShift>.18){
      this.lastShift=t;
      // Do not play the old synthetic vocal-like descending shift transient
      // over the recorded Turbo engine. The existing RPM drop and unload
      // envelope provide the authentic shift; visual exhaust pops are silent.

    }
    const unload=t-this.lastShift<.12?.77:1;
    set(this.master.gain,.68,t,.055);
    const fire=p.fire*(this.ambience.cylinders??6)/6;
    set(this.engine.frequency,fire,t,shift?.035:.075);
    set(this.crank.frequency,fire/3,t,.075);
    set(this.mechanical.frequency,fire*2,t,.07);
    const regularEngineMix=this.usesRegularEngineMix();
    const real=this.recorded.length>0;
    const ev=this.ambience.ev;
    if(ev){const hz=this.ambience.vehicleId==='tesla'?66+p.speed*10.2:52+p.speed*8.4;set(this.motorTone.frequency,hz,t,.13);set(this.driveTone.frequency,hz*1.97,t,.14);
     set(this.evGain.gain,Math.min(1,p.speed/3)*(.010*p.load+.005*p.rolling)*(regularEngineMix?2:1),t,.14)}
    set(this.engineGain.gain,(.105+p.load*.17+p.rpm/8800*.045)*unload*(real||ev?0:1)*(regularEngineMix?1.5:1),t,.065);
    if(real){
      const on=this.recorded.filter(x=>x.layer==='on'),off=this.recorded.filter(x=>x.layer==='off');
      const load=p.load*ease((p.rpm-2000)/1700);
      for(const [layers,mix] of [[on,off.length?Math.sqrt(load):1],[off,Math.sqrt(1-load)]]){
        const weights=engineLoopWeights(p.rpm,layers.map(x=>x.rpm));
        for(let i=0;i<layers.length;i++){const layer=layers[i];set(layer.source.playbackRate,clamp(p.rpm/layer.rpm,.42,1.8),t,shift?.05:.10);set(layer.level.gain,weights[i]*mix*(.66+p.load*.50)*unload*(regularEngineMix?2:1),t,.095)}
      }
      set(this.recordedFilter.frequency,1500+6500*p.load+1000*p.rpm/8800,t,.11);
    }
    set(this.engineFilter.frequency,350+p.rpm*.12+p.load*650,t,.07);
    set(this.intakeFilter.frequency,500+p.rpm*.18,t,.12);
    set(this.intakeGain.gain,(.019+p.load*.075)*unload*(real||ev?0:1)*(regularEngineMix?1.5:1),t,.065);
    set(this.tire.filter.frequency,890+p.speed*13,t,.08);

    set(this.tire.gain.gain,(this.engineOnly||this.calm)?0:ease((p.slip-.26)/.74)*.075,t,.045);
    const rubbing=(this.engineOnly||this.calm)?0:scrapeMix(p.scrape,p.speed);
    if(this.scrapeRecording){set(this.scrape.gain.gain,0,t,.04);set(this.scrapeRecording.level.gain,rubbing,t,.045);set(this.scrapeRecording.source.playbackRate,clamp(.78+p.speed*.008,.78,1.2),t,.14);set(this.scrapeRecording.tone.frequency,1400+2400*clamp(p.scrape),t,.10)}
    else set(this.scrape.gain.gain,rubbing*.18,t,.045);const patrol=!this.engineOnly&&!this.calm&&s.pursuit?.phase==='chase'&&!s.pursuit?.result;for(let i=0;i<this.patrolVoices.length;i++){const own=!this.engineOnly&&!this.calm&&!!s.playerEmergency, v=this.patrolVoices[i],unit=own&&i===0?{id:-1,distance:8,pan:0}:patrol?s.pursuit.sirens?.[i-(own?1:0)]:null,dist=unit?.distance??300,phase=((unit?.id||i)%7)*.89;set(v.tone.frequency,620+360*(.5+.5*Math.sin(finite(s.time)*(2.6+i*.14)+phase)),t,.066);set(v.level.gain,unit&&dist<130?.095/(1+dist/24):0,t,.11);if(v.pan)set(v.pan.pan,unit?.pan??0,t,.14);}

    this.previous={time:s.time,speed:s.speed,gear:s.gear};
  }
  transient(kind,strength){
    if(!this.ctx||this.muted||!this.active||this.ctx.state!=='running')return;
    try{
      const c=this.ctx,t=c.currentTime;
      const collision=kind==='impact',duration=collision?.48:.13;
      // A short crunchy metal/plastic transient plus a downward low-frequency body knock.
      let g=gain(c,0),f=filter(c,'bandpass',collision?1150:400,collision?.75:1.1),n=c.createBufferSource();
      n.buffer=this.noise;wire(n,f,g,this.master);
      const amplitude=(collision?.38:.14)*strength;
      g.gain.setValueAtTime(amplitude,t);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
      f.frequency.setValueAtTime(collision?1700:650,t);f.frequency.exponentialRampToValueAtTime(collision?180:160,t+duration);
      let knock=c.createOscillator(),kg=gain(c,0);knock.type='sine';wire(knock,kg,this.master);
      knock.frequency.setValueAtTime(collision?90:125,t);knock.frequency.exponentialRampToValueAtTime(collision?32:58,t+duration*.7);
      kg.gain.setValueAtTime((collision?.43:.10)*strength,t);kg.gain.exponentialRampToValueAtTime(.0001,t+duration*.75);
      this.transients.add(n);this.transients.add(knock);
      n.onended=()=>{n.disconnect();f.disconnect();g.disconnect();this.transients.delete(n)};
      knock.onended=()=>{knock.disconnect();kg.disconnect();this.transients.delete(knock)};
      n.start(t,Math.min(.65,Math.random()*.65));n.stop(t+duration);knock.start(t);knock.stop(t+duration);
    }catch{}
  }
  impact(severity=1,kind='body'){
    if(this.engineOnly||this.calm)return;
    if(!this.ctx||this.muted||!this.active)return;
    const t=this.ctx.currentTime;if(t-this.lastImpact<.18)return;
    this.lastImpact=t;if(!this.recordedCollision(severity,kind))this.transient('impact',(.08+.28*clamp(finite(severity,0)))*(kind==='rail'?.6:1));
  }
  toggle(){this.start();this.muted=!this.muted;if(this.muted)this.park();else if(this.active&&this.ctx?.state==='suspended')this.ctx.resume().catch(()=>{});return this.muted}
  dispose(){
    this.stopResultCue();this.resultBuffer=null;
    if(this.suspendTimer){clearTimeout(this.suspendTimer);this.suspendTimer=null}
    if(typeof document!=='undefined'&&this.hidden)document.removeEventListener('visibilitychange',this.hidden);
    if(typeof window!=='undefined'&&this.pageHide)window.removeEventListener('pagehide',this.pageHide);
    for(const source of [...this.sources,...this.transients])try{source.stop();source.disconnect()}catch{}
    this.sources=[];this.recorded=[];this.rainSources=[];this.rainLoading=false;this.passbyBuffer=null;this.hornBuffer=null;this.shortHornBuffer=null;this.impactBuffers={};this.scrapeRecording=null;this.transients.clear();
    if(this.ctx){try{this.ctx.close().catch(()=>{})}catch{}this.ctx=null}
    this.previous=null;this.active=false;this.lastImpact=-99;this.lastShift=-99;
  }
}
