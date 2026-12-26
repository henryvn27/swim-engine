/* Consent-gated, anonymous game lifecycle event contract. No network, SDK,
 * storage, identity, URL, gameplay input or simulator dependency. The caller
 * supplies a best-effort transport and actual user-visible state transitions. */
export const GAME_USAGE_LIMIT=60;
export const GAME_USAGE_SCHEMA=Object.freeze({
 games:Object.freeze(['swim','swim_fsd','number_match','orbit','reaction']),
 swimModes:Object.freeze(['endless','group','pursuit','patrol','daily']),
 fsdModes:Object.freeze(['manual','ap1','ap2']),
 maps:Object.freeze(['connector','rural','parking']),
 vehicles:Object.freeze(['porsche','mustang','concept','tesla','crv','odyssey','prius','impala','armada','lincoln','truck','hgv','ambulance','police']),
 reasons:Object.freeze(['completed','caught','escaped','crash','restart','menu','leave','mode_change']),
 durations:Object.freeze(['lt15s','15to59s','1to2m','3to9m','10mplus']),
 features:Object.freeze(['replay_opened','share_completed'])
});
const has=(values,value)=>values.includes(value);
const S=GAME_USAGE_SCHEMA;
const dntActive=v=>v===true||v===1||v==='1'||String(v).toLowerCase()==='yes';
export function browserPrivacySignals(host=globalThis){
 const n=host.navigator;
 return {dnt:[n?.doNotTrack,n?.msDoNotTrack,host.doNotTrack].some(dntActive),gpc:n?.globalPrivacyControl===true||host.globalPrivacyControl===true};
}
function contextFor(game,c){
 if(!c||c.state!=='running'||c.playable!==true||c.visible!==true||c.paused!==false||c.ranked||c.replay||c.qa)return null;
 if(game!=='swim'&&game!=='swim_fsd')return {game};
 if(!has(game==='swim'?S.swimModes:S.fsdModes,c.mode)||!has(S.maps,c.map)||!has(S.vehicles,c.vehicle))return null;
 if(game==='swim'&&c.map==='parking')return null;
 return {game,mode:c.mode,map:c.map,vehicle:c.vehicle};
}
function durationBucket(ms){return ms<15000?'lt15s':ms<60000?'15to59s':ms<180000?'1to2m':ms<600000?'3to9m':'10mplus'}
export function createGameUsage({game,publicBuild=false,clock=()=>globalThis.performance.now(),privacySignals=browserPrivacySignals,transport}={}){
 let consent=false,attempts=0,run=null,lastClock=-Infinity;
 const eligible=()=>{
  if(publicBuild!==true||!consent||!has(S.games,game)||typeof transport!=='function')return false;
  try{const p=privacySignals();return !!p&&!p.gpc&&!dntActive(p.dnt);}catch{return false;}
 };
 const permitted=()=>{if(eligible())return true;run=null;return false;};
 const time=()=>{try{const n=clock();if(!Number.isFinite(n)||n<0)return null;lastClock=Math.max(lastClock,n);return lastClock;}catch{return null;}};
 const emit=(event,props)=>{
  if(!permitted()||attempts>=GAME_USAGE_LIMIT)return false;
  attempts++;
  // Do not await, retry, buffer, sample inputs or throw into the game.
  try{Promise.resolve(transport(event,Object.freeze({...props}))).catch(()=>{});}catch{}
  return true;
 };
 const stopClock=()=>{
  if(!run||run.since===null)return true;
  const now=time();if(now===null){run=null;return false;}
  run.elapsed+=now-run.since;run.since=null;return true;
 };
 return Object.freeze({
  // Shared privacy settings UI must call on initial explicit preference and
  // every change. Revoking destroys active measurement; accepting mid-run
  // does not retrospectively start it. No provider/network on consent alone.
  setConsent(value){consent=value===true;if(!eligible())run=null;return consent&&eligible();},
  // Only call once per actual playable run boundary (not menu or intro),
  // after first real accepted play. Repeated calls while active are ignored.
  start(context){
   if(!permitted()||run||attempts>GAME_USAGE_LIMIT-2)return false;
   const props=contextFor(game,context),now=time();if(!props||now===null)return false;
   if(!emit('game_start',props))return false;
   run={props,elapsed:0,since:now};return true;
  },
  // Transition hook: call on pause/resume/visibility/playing changes only.
  // FSD may still simulate in the background; hidden time never counts.
  setActivity({visible,paused,playing}={}){
   if(!permitted()||!run)return false;
   if(visible===true&&paused===false&&playing===true){if(run.since===null){const now=time();if(now===null){run=null;return false;}run.since=now;}return true;}
   return stopClock();
  },
  end(reason){
   if(!permitted()||!run)return false;
   if(!has(S.reasons,reason)){run=null;return false;}
   if(!stopClock()||!run)return false;
   const props={...run.props,duration:durationBucket(run.elapsed),reason};run=null;
   return emit('game_end',props);
  },
  // Call solely after a user-initiated, actually successful action. This
  // intentionally excludes scores, replay contents, share text and URLs.
  feature(feature,{userInitiated,completed,ranked,replay,qa}={}){
   if(!permitted()||!has(S.features,feature)||userInitiated!==true||completed!==true||ranked||replay||qa)return false;
   if(feature!=='share_completed'&&game!=='swim')return false;
   if(run&&attempts>=GAME_USAGE_LIMIT-1)return false; // reserve end slot
   return emit('feature_use',{game,feature});
  }
 });
}
