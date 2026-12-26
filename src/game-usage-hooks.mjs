import {createGameUsage} from './game-usage.mjs';
const ROUTES=Object.freeze({swim:Object.freeze(['/games/swim','/games/swim/index.html']),swim_fsd:Object.freeze(['/swim-fsd/simulator','/games/swim-fsd/index.html'])});
const CAMPAIGN=Object.freeze({utm_source:Object.freeze(['instagram','tiktok','youtube','x','linkedin','github','bio']),utm_campaign:Object.freeze(['swim','swim_fsd','pomelo','portfolio'])});
const SWIM_QUERY=Object.freeze({mode:Object.freeze(['endless','pursuit','patrol','group']),challenge:Object.freeze(['daily'])});
const FSD_QUERY=Object.freeze({ap:Object.freeze(['1','2'])});
function allowedGameQuery(game,search){
 if(search!=null&&(typeof search!=='string'||/%(?![0-9a-f]{2})/i.test(search)))return false;
 const allowed={...CAMPAIGN,...(game==='swim'?SWIM_QUERY:FSD_QUERY)},seen=new Set();
 for(const [key,value] of new URLSearchParams(search||'')){
  if(seen.has(key)||!Object.hasOwn(allowed,key)||!allowed[key].includes(value))return false;
  seen.add(key);
 }
 return !(seen.has('mode')&&seen.has('challenge'));
}
export function isPublicGameUsageRoute(game,location,production){
 try{return production===true&&location?.protocol==='https:'&&['https://henryvanness.com','https://www.henryvanness.com'].includes(location.origin)&&location.origin==='https://'+location.hostname&&Object.hasOwn(ROUTES,game)&&typeof location.pathname==='string'&&ROUTES[game].includes(location.pathname.replace(/\/$/,''))&&allowedGameQuery(game,location.search);}catch{return false;}
}
// No display text is sent. Unknown outcome strings omit the event; ordinary
// terminal simulation crashes, without a named mode outcome, are crashes.
export function gameEndReason({daily=false,dailyReason,patrolResult,pursuitResult}={}){
 if(daily)return dailyReason==='time'?'completed':dailyReason==='crash'?'crash':null;
 if(patrolResult!=null)return patrolResult==='Suspect caught'?'caught':patrolResult==='Suspect escaped'?'escaped':patrolResult==='Time ran out'?'completed':null;
 if(pursuitResult!=null)return pursuitResult==='Caught'?'caught':pursuitResult==='Escaped'?'escaped':null;
 return 'crash';
}
export function createBrowserGameUsage({game,production,host=globalThis,clock,privacySignals}={}){
 let observed=false,provider=null,unsubscribe=null,consentEpoch=0,allowed=false;
 const publicBuild=isPublicGameUsageRoute(game,host.location,production);
 const currentConsent=()=>{try{return publicBuild&&isPublicGameUsageRoute(game,host.location,production)&&provider&&host.siteAnalytics===provider&&provider.getConsent()===true;}catch{return false;}};
 const core=createGameUsage({game,publicBuild,clock,privacySignals,transport:(event,props)=>{
  if(currentConsent())return provider.track(event,props);
 }});
 const syncConsent=()=>{const next=core.setConsent(currentConsent()===true);if(next!==allowed){allowed=next;consentEpoch++;}return allowed;};
 function attach(){
  try{
   const next=host.siteAnalytics;if(next===provider&&provider){syncConsent();return;}
   try{unsubscribe?.();}catch{} unsubscribe=null;provider=null;syncConsent();
   if(!publicBuild||!next||typeof next.getConsent!=='function'||typeof next.subscribe!=='function'||typeof next.track!=='function')return;
   provider=next;unsubscribe=provider.subscribe(syncConsent);syncConsent();
  }catch{provider=null;syncConsent();}
 }
 if(publicBuild){attach();try{host.addEventListener('siteanalytics:ready',attach);}catch{}}
 return Object.freeze({
  // Record a real playable boundary even when consent is not present. Later
  // consent/adapter readiness must not synthesize a start for that old run.
  start(context){if(observed||context?.state!=='running'||context.playable!==true)return false;observed=true;syncConsent();return core.start(context);},
  activity(context){syncConsent();return core.setActivity(context);},
  end(reason){observed=false;syncConsent();return core.end(reason);},
  feature(name,context){syncConsent();return core.feature(name,context);},
  // Async feature completion is admitted only if consent was effective at
  // deliberate action time AND remained effective through completion.
  prepareFeature(name,{userInitiated,ranked,replay,qa}={}){
   const admitted=syncConsent()&&userInitiated===true&&!ranked&&!replay&&!qa,epoch=consentEpoch;let consumed=false;
   return ()=>{if(consumed)return false;consumed=true;return admitted&&syncConsent()&&epoch===consentEpoch&&core.feature(name,{userInitiated:true,completed:true});};
  }
 });
}
