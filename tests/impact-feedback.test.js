import {test} from 'node:test';
import assert from 'node:assert/strict';
import {impactCue,strongerCue,pulseSpec,acceptPulse,loadImpactPreference,saveImpactPreference,createImpactFlash,IMPACT_PREF_KEY} from '../src/impact-feedback.js';
const snapshot=(o={})=>({seed:43,time:1,state:'running',impacts:0,scrape:0,impactEvent:null,scoreEvent:null,...o});
const body={id:1,time:1.02,kind:'body',strength:.25};
const impact=snapshot({time:1.02,impacts:1,impactEvent:body});
const loss={id:2,time:1.02,kind:'crashed',label:'Streak ended',points:100};
test('fresh actual contact or planar impact only, no repeated impact or generic message',()=>{
 assert.deepEqual(impactCue(snapshot(),impact),{kind:'bump',strength:.25});
 assert.equal(impactCue(impact,{...impact,time:1.04}),null);
 assert.equal(impactCue(snapshot(),snapshot({time:1.02,message:'CONTACT',combo:1})),null);
 assert.deepEqual(impactCue(snapshot(),snapshot({time:1.02,impacts:1})),{kind:'bump',strength:.25});
});
test('real scrape onset from existing contact-friction signal; continuous scrape no repeated pulse',()=>{
 const scrape=snapshot({time:1.02,scrape:.2});
 assert.deepEqual(impactCue(snapshot(),scrape),{kind:'bump',strength:.2});
 assert.equal(impactCue(scrape,{...scrape,time:1.04,scrape:.7}),null);
 assert.equal(impactCue(snapshot(),snapshot({time:1.02,scrape:.01})),null);
});
test('authoritative lost streak wins simultaneous bump; no generic score drop, pass or combo expiry',()=>{
 const both={...impact,scoreEvent:loss};
 assert.deepEqual(impactCue(snapshot(),both),{kind:'streak',strength:.25});
 assert.equal(impactCue(both,{...both,time:1.04}),null);
 assert.equal(impactCue(snapshot({score:120,combo:2}),snapshot({time:1.02,score:0,combo:1,message:'CLEAN PASS'})),null);
 assert.equal(impactCue(snapshot(),snapshot({time:1.02,scoreEvent:{...loss,kind:'pass'}})),null);
 assert.equal(impactCue(snapshot(),snapshot({time:1.02,scoreEvent:{...loss,points:0}})),null);
});
test('Daily first impact is actual crash; time limit and pursuit/patrol terminal state are not physical crashes',()=>{
 assert.deepEqual(impactCue(snapshot(),{...impact,scoreEvent:loss},'crash'),{kind:'crash',strength:.25});
 assert.equal(impactCue(snapshot(),snapshot({time:1.02}),'time'),null);
 assert.equal(impactCue(snapshot(),snapshot({time:1.02,state:'crashed',pursuit:{result:'Escaped'}})),null);
 assert.equal(impactCue(snapshot(),snapshot({time:1.02,state:'crashed',patrol:{result:'Stopped target'}})),null);
 assert.deepEqual(impactCue(snapshot(),{...impact,state:'crashed'}),{kind:'crash',strength:.25});
 assert.equal(impactCue({...impact,state:'crashed'},{...impact,time:1.04,state:'crashed'},'crash'),null);
});
test('new seed and time rewind never replay old cue',()=>{
 assert.equal(impactCue(snapshot(),{...impact,seed:44}),null);
 assert.equal(impactCue(snapshot({time:2}),impact),null);
});
test('most severe observed substep is one cue; no later downgrade',()=>{
 const bump={kind:'bump',strength:.8},streak={kind:'streak',strength:.2},crash={kind:'crash',strength:.3};
 assert.equal(strongerCue(bump,streak),streak);
 assert.equal(strongerCue(crash,bump),crash);
 assert.equal(strongerCue({kind:'bump',strength:.1},bump),bump);
});
test('preferences persist separately; invalid/storage blocked safe; reduced motion always no flash',()=>{
 const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 assert.equal(loadImpactPreference(storage),'subtle');assert.ok(saveImpactPreference(storage,'strong'));assert.equal(loadImpactPreference(storage),'strong');
 assert.ok(saveImpactPreference(storage,'off'));assert.equal(m.get(IMPACT_PREF_KEY),'off');assert.ok(!saveImpactPreference(storage,'bad'));assert.equal(loadImpactPreference(storage),'off');
 assert.equal(loadImpactPreference({getItem(){throw Error()}}),'subtle');
 assert.equal(pulseSpec({kind:'crash',strength:1},'strong',true),null);assert.equal(pulseSpec({kind:'crash',strength:1},'off'),null);
});
test('edge effect modest, ordered severity, bounded and slow; no high-frequency restarts',()=>{
 for(const pref of ['subtle','strong']){
  const levels=['bump','streak','crash'].map(kind=>pulseSpec({kind,strength:.5},pref));
  assert.ok(levels[0].opacity<levels[1].opacity&&levels[1].opacity<levels[2].opacity);
  for(const l of levels){assert.ok(l.opacity<=.52&&l.attack>=100&&l.duration>=600);}
 }
 const bump={kind:'bump',strength:.2},crash={kind:'crash',strength:.5};
 let gate=acceptPulse(null,100,bump);
 assert.ok(gate);assert.equal(acceptPulse(gate,110,bump),null);
 // Severity can upgrade once without resetting opacity; same/lower cannot.
 gate=acceptPulse(gate,200,crash);assert.ok(gate);assert.equal(acceptPulse(gate,300,bump),null);assert.equal(acceptPulse(gate,600,crash),null);
 assert.ok(acceptPulse(gate,1250,bump));
});

test('single animation retargets from current opacity, cancels on Off or reduced motion and never intercepts UI',()=>{
 const original=globalThis.getComputedStyle;
 const animations=[];let onChange=null;
 const motion={matches:false,addEventListener:(kind,fn)=>{assert.equal(kind,'change');onChange=fn}};
 const element={hidden:true,dataset:{},animate(frames,options){const a={frames,options,cancelled:false,cancel(){this.cancelled=true}};animations.push(a);return a;}};
 globalThis.getComputedStyle=()=>({opacity:'.12'});
 try{
  const flash=createImpactFlash(element,motion),bump={kind:'bump',strength:.2},crash={kind:'crash',strength:.8};
  flash.pulse(bump,'subtle',100);assert.equal(element.hidden,false);assert.equal(animations.length,1);assert.equal(animations[0].frames[0].opacity,0);
  flash.pulse(bump,'subtle',200);assert.equal(animations.length,1);
  flash.pulse(crash,'strong',300);assert.equal(animations.length,2);assert.equal(animations[0].cancelled,true);assert.equal(animations[1].frames[0].opacity,.12);
  flash.pulse(bump,'off',350);assert.equal(element.hidden,true);assert.equal(animations[1].cancelled,true);
  flash.pulse(crash,'strong',400);assert.equal(element.hidden,false);
  motion.matches=true;onChange();assert.equal(element.hidden,true);assert.equal(animations[2].cancelled,true);
  flash.pulse(crash,'strong',450);assert.equal(animations.length,3);
 }finally{globalThis.getComputedStyle=original;}
});
