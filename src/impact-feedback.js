// Local regular-game presentation only. Consume authoritative per-step events,
// not score UI text or accumulated impact values sampled at HUD cadence.
const ranks={bump:1,streak:2,crash:3};
const bounded=n=>Number.isFinite(n)?Math.max(0,Math.min(1,n)):.25;
export const IMPACT_PREF_KEY='swim.impact-feedback.v1';
const valid=value=>['off','subtle','strong'].includes(value);
export function loadImpactPreference(storage){try{const value=storage.getItem(IMPACT_PREF_KEY);return valid(value)?value:'subtle';}catch{return 'subtle';}}
export function saveImpactPreference(storage,value){if(!valid(value))return false;try{storage.setItem(IMPACT_PREF_KEY,value);return true;}catch{return false;}}
export function impactCue(previous,current,dailyEndReason=null){
 if(!previous||!current||current.seed!==previous.seed||current.time<=previous.time)return null;
 const freshImpact=current.impacts>previous.impacts;
 const physical=current.impactEvent;
 const freshEvent=physical?.id!=null&&physical.id!==previous.impactEvent?.id&&freshImpact;
 const scrape=current.scrape>=.18&&(previous.scrape??0)<.06;
 const strength=freshEvent?bounded(physical.strength):freshImpact ? .25 : scrape ? bounded(current.scrape) : 0;
 const lost=current.scoreEvent?.kind==='crashed'&&current.scoreEvent.id!==previous.scoreEvent?.id&&current.scoreEvent.points>0;
 // Ordinary rigid impacts can break a streak without ending the drive. Daily
 // ends on the first impact; pursuit/patrol completion uses "crashed" even
 // for successful outcomes. Never interpret those result states as impact.
 const terminal=current.state==='crashed'&&previous.state!=='crashed'&&!current.pursuit&&!current.patrol;
 if((dailyEndReason==='crash'||terminal)&&freshImpact)return {kind:'crash',strength};
 if(lost)return {kind:'streak',strength};
 return freshImpact||scrape?{kind:'bump',strength}:null;
}
export function strongerCue(a,b){
 if(!a)return b;if(!b)return a;
 return ranks[b.kind]>ranks[a.kind]||a.kind===b.kind&&b.strength>a.strength?b:a;
}
export function pulseSpec(cue,preference,reducedMotion=false){
 if(!cue||!valid(preference)||preference==='off'||reducedMotion)return null;
 const strength=bounded(cue.strength);
 const base={bump:[.10+.07*strength,105,620],streak:[.24+.05*strength,125,820],crash:[.36+.04*strength,145,1040]}[cue.kind];
 if(!base)return null;
 return {opacity:Math.min(.52,base[0]*(preference==='strong'?1.30:1)),attack:base[1],duration:base[2]};
}
// One slow pulse; repeated scrape/bump cannot retrigger a rapid burst. A
// stronger event may merge into the current pulse with no snap to zero.
export function acceptPulse(previous,now,cue){
 const rank=ranks[cue?.kind];if(!rank||!Number.isFinite(now))return null;
 const elapsed=now-(previous?.time??-Infinity);
 if(previous&&elapsed<Math.max(720,previous.duration??0)&&rank<=previous.rank)return null;
 return {time:now,rank,duration:pulseSpec(cue,'subtle').duration};
}
export function createImpactFlash(element,reducedMotion){
 let gate=null,animation=null;
 function clear(){if(animation){animation.onfinish=null;animation.cancel();animation=null;}element.hidden=true;delete element.dataset.kind;gate=null;}
 function pulse(cue,preference,now){
  const spec=pulseSpec(cue,preference,reducedMotion.matches);
  if(!spec){if(preference==='off'||reducedMotion.matches)clear();return;}
  const accepted=acceptPulse(gate,now,cue);if(!accepted)return;
  // Retarget from the visible opacity, never a second zero-to-red flash on top
  // of an existing one. If a stronger pulse followed an ongoing edge cue, keep
  // its smooth decay; sibling contacts get no independent animation.
  const from=element.hidden?0:Math.max(0,Number(getComputedStyle(element).opacity)||0);
  if(animation){animation.onfinish=null;animation.cancel();}
  gate=accepted;element.hidden=false;element.dataset.kind=cue.kind;
  const peak=Math.max(from,spec.opacity);
  animation=element.animate([{opacity:from},{opacity:peak,offset:spec.attack/spec.duration,easing:'ease-out'},{opacity:0}],
    {duration:spec.duration,easing:'linear',fill:'both'});
  animation.onfinish=()=>{clear();gate=accepted;};
 }
 reducedMotion.addEventListener?.('change',()=>{if(reducedMotion.matches)clear();});
 return {clear,pulse};
}
