import {RankedClient} from '../leaderboard/client.mjs';
import {ReplayRecorder,TICK_HZ} from '../leaderboard/protocol.mjs';
import {DAILY_SECONDS,dailyKey} from './daily-swim.js';
import {dailyBestStatus,bestConsentedDailyRun} from './daily-score-status.js';
import {dailyResultShare,writeDailyClipboard} from './daily-result-share.js';

const prefix='/api/swim-ranked-public',postedKey='swim.daily.posted.v1',noticeKey='swim.daily.exit-note.v1',candidateKey='swim.daily.public-candidate.v2';
const maxFrames=DAILY_SECONDS*TICK_HZ;
const format=n=>n.toLocaleString('en-US');
const validRound=r=>r&&/^20\d{2}-\d\d-\d\d$/.test(r.key)&&r.car==='porsche'&&r.mode==='endless'&&r.class==='stock'&&
 ['connector','rural'].includes(r.route)&&['dry','rain'].includes(r.weather)&&['day','sunset','night'].includes(r.time)&&
 r.seconds===DAILY_SECONDS&&r.maxFrames===maxFrames&&r.tickHz===TICK_HZ&&Number.isInteger(r.seed)&&r.seed>=0&&r.seed<=0xffffffff&&
 typeof r.name==='string'&&r.name.length<90&&/^[a-f0-9]{64}$/.test(r.rulesVersion)&&Number.isSafeInteger(r.endsAt);
const matches=(run,round)=>run&&round&&['key','seed','route','weather','time'].every(k=>run[k]===round[k]);
function readPublicCandidate(){
 try{
  const raw=localStorage.getItem(candidateKey);
  if(!raw||raw.length>768*1024)return null;
  const run=JSON.parse(raw);
  if(run.intent!=='disclosed-play-v2'||run.key!==dailyKey()||!Number.isSafeInteger(run.score)||run.score<=0||!Array.isArray(run.segments))return null;
  return run;
 }catch{return null;}
}
function writePublicCandidate(run){
 try{if(run)localStorage.setItem(candidateKey,JSON.stringify(run));else localStorage.removeItem(candidateKey);}catch{}
}
export function installPublicDaily({history,result,syncRound,localBest,onLocalStatusChange,prepareUsageShare}){
 const client=new RankedClient({publicBoard:true,fetcher:(url,options)=>fetch(url,{
  ...options,...(options.method==='GET'?{cache:'no-store',signal:AbortSignal.timeout(6500)}:{})
 })});
 const board=document.querySelector('#daily-inline-board');
 board.hidden=false;history.hidden=false;
 const retry=document.querySelector('#daily-retry-save');
 let retryCandidate=readPublicCandidate();
 const canRetry=()=>!!retryCandidate&&retryCandidate.key===dailyKey()&&(!publicIdentity||!retryCandidate.alias||retryCandidate.alias===publicIdentity)&&retryCandidate.score>(round?.key===dailyKey()?publicScore:0);
 const refreshRetry=()=>{retry.hidden=!canRetry();retry.disabled=submitting;};
 const scores=board.querySelector('#daily-standings'),inlineNote=board.querySelector('#daily-board-state'),share=board.querySelector('#daily-share');
 const notice=document.createElement('p');notice.id='public-daily-result';notice.setAttribute('role','status');notice.hidden=true;
 result.querySelector('.panel-actions').before(notice);
 let round,trace=null,submitting=false,loading=null,session=null,writable=false,publicScore=0,publicIdentity=null,publicRows=[],exitStatus='',statusKnown=false,boardAvailable=false,confirmationTimer=null,confirmationKey='',sharing=false,copyOnly=false;
 try{exitStatus=sessionStorage.getItem(noticeKey)||'';sessionStorage.removeItem(noticeKey);}catch{}
 refreshRetry();retry.onclick=()=>post(retryCandidate);
 // A cached replay receipt is not evidence of the current browser owner.
 function hasCurrentOwner(){return statusKnown&&!!publicIdentity&&client.alias===publicIdentity;}
 function displayBest(legacyScore=0){
  const active=round?.key===dailyKey()&&round.endsAt>Date.now(),posted=active&&hasCurrentOwner()?publicScore:0;
  const visible=active&&publicLink(round.key,posted).verified?posted:0;
  const outsideTop=active&&statusKnown&&posted>0&&!visible&&publicRows.length===50&&publicRows[49].score>=posted;
  const best=dailyBestStatus({posted,visible,local:Math.max(legacyScore,localBest()||0),exit:submitting?exitStatus:'',
   inSession:!!session?.candidate,retryAvailable:canRetry(),outsideTop});
  return !statusKnown&&best.score>0&&!submitting&&!session?.candidate
   ?{...best,status:'Local best · leaderboard unconfirmed'}:best;
 }
 // Both share surfaces use the exact same server-row verification gate.
 function publicLink(key,score,allowPublic=true){
  return dailyResultShare({origin:location.origin,key,round,alias:publicIdentity,
   publicScore,publicRows,score,allowPublic:allowPublic&&hasCurrentOwner()});
 }
 function refreshShareLabel(){
  const verified=publicLink(dailyKey(),publicScore).verified;
  share.textContent=copyOnly?'Copy link':verified?'Share result':'Share';
  share.setAttribute('aria-label',copyOnly?'Copy Daily link':verified?'Share verified Daily result':'Share Daily Swim');
  if(boardAvailable&&scores.hidden)inlineNote.textContent=publicScore>0&&hasCurrentOwner()&&!verified?'Your result is not visible yet.':'No verified scores yet.';
  if(verified){
   // Only clear the retry copy once the accepted score is actually visible.
   forgetCandidate({key:round.key,score:publicScore});
   if(confirmationTimer!==null){clearTimeout(confirmationTimer);confirmationTimer=null;}
  }
  refreshRetry();
 }
 // The public board is CDN cached for up to 60s. A single bounded read after
 // that window reconciles a fresh accepted save without another POST.
 function queueBoardConfirmation(){
  if(!hasCurrentOwner()||publicScore<1||!round||round.key!==dailyKey()||round.endsAt<=Date.now()||
   publicLink(round.key,publicScore).verified||
   publicRows.length===50&&publicRows[49].score>=publicScore)return;
  const key=round.key+':'+round.rulesVersion+':'+publicIdentity+':'+publicScore;
  if(confirmationKey===key)return;
  if(confirmationTimer!==null)clearTimeout(confirmationTimer);
  confirmationKey=key;
  const delay=Math.min(65000,round.endsAt-Date.now()-1000);
  if(delay<1000)return;
  confirmationTimer=setTimeout(()=>{confirmationTimer=null;void refresh();},delay);

 }
 // Revalidate at the explicit user action, not just the last refresh. The
 // same known owner must still own this exact score; each read shares one
 // bounded deadline. Anonymous/local/pending shares need no owner read.
 async function actionLink(key,score,allowPublic=true){
  const initial=publicLink(key,score,allowPublic);
  if(!initial.verified)return initial;
  const expected={alias:publicIdentity,rulesVersion:round.rulesVersion};
  try{
   const signal=AbortSignal.timeout(6500);
   const before=await request('session',undefined,signal);
   if(before.alias!==expected.alias)throw new Error('Owner changed');
   const status=await request('daily-status',undefined,signal);
   if(status.key!==key||status.publicBest!==score)throw new Error('Result changed');
   const after=await request('session',undefined,signal);
   if(after.alias!==expected.alias||publicIdentity!==expected.alias||round?.rulesVersion!==expected.rulesVersion)throw new Error('Owner changed');
   const current=publicLink(key,score,allowPublic);
   if(current.verified&&current.url===initial.url)return current;
  }catch{/* Unknown or changed ownership never creates a personalized link. */}
  if(publicIdentity===expected.alias&&round?.rulesVersion===expected.rulesVersion){statusKnown=false;refreshShareLabel();onLocalStatusChange();}
  return publicLink(key,score,false);
 }
 share.onclick=async e=>{
  if(sharing)return;sharing=true;
  let recordUsageShare=()=>{};try{const candidate=prepareUsageShare?.(e?.isTrusted===true);if(typeof candidate==='function')recordUsageShare=candidate;}catch{}
  const link=actionLink(dailyKey(),publicScore).then(r=>r.url);
  try{
   if(navigator.share&&!copyOnly){
    const url=await link;
    try{await navigator.share({title:'Daily Swim',url});try{recordUsageShare();}catch{}return;}
    catch(error){if(error.name==='AbortError')return;}
   }
   // If native share lost transient activation during the owner check, a
   // second explicit Copy link tap starts ClipboardItem before the read.
   await writeDailyClipboard(link);copyOnly=false;share.textContent='Link copied';try{recordUsageShare();}catch{}
   setTimeout(refreshShareLabel,2200);
  }catch{
   copyOnly=!!navigator.clipboard;
   if(copyOnly)refreshShareLabel();else {share.textContent='Couldn’t share';setTimeout(refreshShareLabel,2200);}
  }
  finally{sharing=false;}
 };
 async function request(action,body,signal=AbortSignal.timeout(6500)){
  const read=body===undefined;
  const res=await fetch(prefix+'/'+action,{method:read?'GET':'POST',...(read?{cache:'no-store'}:{}),credentials:read&&action==='daily'?'omit':'same-origin',redirect:'error',
   signal,headers:read?{Accept:'application/json'}:{Accept:'application/json','Content-Type':'application/json'},...(read?{}:{body:JSON.stringify(body)})});
  const data=await res.json();
  if(!res.ok){const error=new Error(data.error||'Daily unavailable');error.status=res.status;throw error;}
  return data;
 }
 function refresh(){return loading??=load().finally(()=>{loading=null;});}
 async function load(){
  // While confirmation is in flight, do not present the previous owner's
  // verified result as current. Preserve receipts and consented candidates.
  statusKnown=false;refreshShareLabel();onLocalStatusChange();
  try{
   const data=await request('daily');
   if(!validRound(data.round)||data.round.key!==dailyKey()||data.round.endsAt<=Date.now()||!Array.isArray(data.records))throw new Error('Invalid Daily board');
   if(round&&(round.key!==data.round.key||round.rulesVersion!==data.round.rulesVersion)){
    publicScore=0;publicIdentity=null;confirmationKey='';if(confirmationTimer!==null){clearTimeout(confirmationTimer);confirmationTimer=null;}
   }
   round=data.round;statusKnown=false;boardAvailable=true;writable=data.bestOnly===true&&data.offlineSubmissions===true&&data.writesEnabled===true;syncRound(round);
   scores.replaceChildren();publicRows=[];
   for(const [position,row] of data.records.slice(0,50).entries()){
    if(typeof row.alias!=='string'||!/^[A-Za-z0-9][A-Za-z0-9 _-]{1,18}[A-Za-z0-9]$/.test(row.alias)||!Number.isSafeInteger(row.score)||row.score<1)continue;
    const item=document.createElement('li'),rank=document.createElement('span'),name=document.createElement('span'),score=document.createElement('strong');
    rank.textContent=String(position+1);name.textContent=row.alias;score.textContent=format(row.score);
    item.append(rank,name,score);scores.append(item);publicRows.push({alias:row.alias,score:row.score});
   }
   scores.hidden=scores.children.length===0;
   inlineNote.hidden=!scores.hidden;inlineNote.textContent=scores.hidden?'No verified scores yet.':'';
   if(data.bestOnly===true){
    try{
     // Owner status does not include the nickname. Confirm that the same
     // authenticated owner is present on both sides of that read, rather
     // than attaching another browser session's status to a stale nickname.
     if(!client.status)await client.info();
     const before=await client.resume();
     const status=await request('daily-status');
     if(status.key===round.key&&Number.isSafeInteger(status.publicBest)&&status.publicBest>=0){
      const identity=await client.resume();
      if(identity&&identity===before){
       // Keep an acknowledged score only while the same owner is confirmed.
       publicScore=identity===publicIdentity?Math.max(publicScore,status.publicBest):status.publicBest;
       publicIdentity=identity;statusKnown=true;
       try{localStorage.setItem(postedKey,JSON.stringify({key:round.key,best:publicScore,alias:identity}));}catch{}
      }else if(!identity){
       // Expired between reads. The stored receipt/retry remains intact,
       // but the browser currently has no personalized public result.
       publicScore=0;publicIdentity=null;statusKnown=true;
      }
     }
    }catch(error){if(error.status===401){publicScore=0;publicIdentity=null;statusKnown=true;client.alias=null;}/* Can still play. */}
   }
   refreshShareLabel();queueBoardConfirmation();onLocalStatusChange();
  }catch{
   writable=false;statusKnown=false;boardAvailable=false;publicRows=[];scores.hidden=true;inlineNote.hidden=false;inlineNote.textContent='Standings unavailable offline.';refreshShareLabel();onLocalStatusChange();
  }
 }
 async function rankedAlias(requiredAlias){
  if(!client.status)await client.info();
  const existing=await client.resume();
  if(requiredAlias&&existing!==requiredAlias)throw new Error('Original game nickname unavailable');
  if(existing)return existing;
  for(let i=0;i<3;i++){
   const suffix=crypto.getRandomValues(new Uint32Array(1))[0].toString(36).padStart(7,'0');
   try{return await client.join('Swimmer '+suffix,true);}
   catch(error){if(error.status!==409)throw error;}
  }
  throw new Error('Couldn’t reserve a game nickname');
 }
 function exitMessage(message){
  exitStatus=message;notice.hidden=false;notice.textContent=message;
  try{sessionStorage.setItem(noticeKey,message);}catch{}
 }
 async function post(run){
  if(!run||submitting)return;
  submitting=true;refreshRetry();
  notice.hidden=false;notice.textContent='Saving your Daily best…';
  exitStatus='Saving your Daily best…';onLocalStatusChange();
  try{
   await refresh();
   if(!writable||!statusKnown||!matches(run,round))throw new Error('Round unavailable');
   const alias=await rankedAlias(run.alias);
   if(publicIdentity===alias&&run.score<=publicScore){exitMessage(publicLink(round.key,publicScore).verified?'On leaderboard':'Awaiting leaderboard confirmation');refreshShareLabel();queueBoardConfirmation();return;}
   if(run.alias!==alias){
    run={...run,alias};
    if(!retryCandidate||run.score>=retryCandidate.score){retryCandidate=run;writePublicCandidate(run);}
   }
   const verified=await request('daily-save',{key:run.key,expectedScore:run.score,replay:{rulesVersion:round.rulesVersion,segments:run.segments}});
   if(verified.key!==run.key||verified.rulesVersion!==round.rulesVersion||verified.score!==run.score)throw new Error('Replay result differed');
   publicScore=Math.max(publicIdentity===alias?publicScore:0,verified.score);publicIdentity=alias;statusKnown=true;
   try{localStorage.setItem(postedKey,JSON.stringify({key:run.key,best:publicScore,alias}));}catch{}
   exitMessage('Awaiting leaderboard confirmation');refreshShareLabel();queueBoardConfirmation();void refresh();
  }catch{
   exitMessage(canRetry()?'Local best · retry available':'Local best · not on leaderboard');void refresh();
  }finally{submitting=false;refreshRetry();onLocalStatusChange();}
 }
 function forgetCandidate(run){
  if(retryCandidate&&retryCandidate.key===run.key&&retryCandidate.alias===publicIdentity&&retryCandidate.score<=run.score){
   retryCandidate=null;writePublicCandidate(null);
  }
 }
 async function leave(){
  const run=bestConsentedDailyRun(session?.candidate,retryCandidate);session=null;trace=null;
  if(!run)return;
  // Preserve only runs started by a fresh, disclosed Public Play. No storage
  // used by the previous opt-in settings or private/local replays is imported.
  if(!retryCandidate||run.score>=retryCandidate.score){
   retryCandidate=run;writePublicCandidate(run);
  }
  return post(run);
 }
 return {
  refresh,displayBest,leave,busy:()=>submitting,
  async resultShare(attempt){
   // Choosing Private Play never attaches a public nickname/result link.
   const link=await actionLink(attempt.key,attempt.best,!!session);
   const pending=!!session?.candidate&&session.candidate.key===attempt.key&&
    session.candidate.score===attempt.best&&attempt.best>(hasCurrentOwner()?publicScore:0);
   return {...link,pending};
  },
  choose(publish){session=publish?{candidate:null}:null;trace=null;exitStatus='';try{sessionStorage.removeItem(noticeKey);}catch{}},
  begin(){
   trace=session?new ReplayRecorder('0'.repeat(64)):null;notice.hidden=true;
  },
  step(input){
   if(trace&&trace.frames<maxFrames&&(trace.frames||input.throttle||input.brake||input.steer))trace.add(input);
  },
  finish(attempt){
   notice.hidden=false;
   if(!session){notice.textContent='Private run. Saved on this device.';return;}
   if(!trace||!trace.frames||attempt.best<1){notice.textContent='No score to post';return;}
   const {segments}=trace.export();trace=null;
   const {route,weather,time}=attempt.challenge;
   const run={intent:'disclosed-play-v2',alias:client.alias??null,key:attempt.key,seed:attempt.seed,route,weather,time,score:attempt.best,segments};
   if(run.score>(session.candidate?.score??0))session.candidate=run;
   notice.textContent=(!hasCurrentOwner()||session.candidate.score>publicScore)?'Your best goes to verification when you leave Daily Swim. Share it from the leaderboard once verified.':publicLink(attempt.key,publicScore).verified?'Your best is on the leaderboard.':'Awaiting leaderboard confirmation';
   onLocalStatusChange();
  }
 };
}
