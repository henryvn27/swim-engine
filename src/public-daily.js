import {RankedClient} from '../leaderboard/client.mjs';
import {ReplayRecorder,TICK_HZ} from '../leaderboard/protocol.mjs';
import {DAILY_SECONDS,dailyKey} from './daily-swim.js';
import {dailyBestStatus,bestConsentedDailyRun} from './daily-score-status.js';

const prefix='/api/swim-ranked-public',postedKey='swim.daily.posted.v1',noticeKey='swim.daily.exit-note.v1',candidateKey='swim.daily.public-candidate.v2';
const maxFrames=DAILY_SECONDS*TICK_HZ;
const format=n=>n.toLocaleString('en-US');
const validRound=r=>r&&/^20\d{2}-\d\d-\d\d$/.test(r.key)&&r.car==='porsche'&&r.mode==='endless'&&r.class==='stock'&&
 ['connector','rural'].includes(r.route)&&['dry','rain'].includes(r.weather)&&['day','sunset','night'].includes(r.time)&&
 r.seconds===DAILY_SECONDS&&r.maxFrames===maxFrames&&r.tickHz===TICK_HZ&&Number.isInteger(r.seed)&&r.seed>=0&&r.seed<=0xffffffff&&
 typeof r.name==='string'&&r.name.length<90&&/^[a-f0-9]{64}$/.test(r.rulesVersion)&&Number.isSafeInteger(r.endsAt);
const matches=(run,round)=>run&&round&&['key','seed','route','weather','time'].every(k=>run[k]===round[k]);
function postedRecord(){
 try{
  const posted=JSON.parse(localStorage.getItem(postedKey));
  return posted?.key===dailyKey()&&Number.isSafeInteger(posted.best)?posted:null;
 }catch{return null;}
}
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
const postedBest=()=>postedRecord()?.best??0;
export function installPublicDaily({history,result,syncRound,localBest,onLocalStatusChange}){
 const client=new RankedClient({publicBoard:true});
 const board=document.querySelector('#daily-inline-board');
 board.hidden=false;history.hidden=false;
 const retry=document.querySelector('#daily-retry-save');
 let retryCandidate=readPublicCandidate();
 const refreshRetry=()=>{retry.hidden=!retryCandidate;retry.disabled=submitting;};
 const scores=board.querySelector('#daily-standings'),inlineNote=board.querySelector('#daily-board-state'),share=board.querySelector('#daily-share');
 const notice=document.createElement('p');notice.id='public-daily-result';notice.setAttribute('role','status');notice.hidden=true;
 result.querySelector('.panel-actions').before(notice);
 let round,trace=null,submitting=false,loading=null,session=null,writable=false,publicScore=postedBest(),publicRows=[],exitStatus='';
 try{exitStatus=sessionStorage.getItem(noticeKey)||'';sessionStorage.removeItem(noticeKey);}catch{}
 refreshRetry();retry.onclick=()=>post(retryCandidate);
 function displayBest(legacyScore=0){
  return dailyBestStatus({posted:publicScore,local:Math.max(legacyScore,localBest()||0),exit:exitStatus,inSession:!!session?.candidate});
 }
 share.onclick=async()=>{
  const url=new URL('/games/swim/daily',location.origin);
  const alias=client.alias??postedRecord()?.alias;
  if(round?.key===dailyKey()&&alias&&publicRows.some(row=>row.alias===alias&&row.score===publicScore)){
   url.pathname='/games/swim/daily/'+round.key+'/'+encodeURIComponent(alias.toLowerCase());
   url.search='';
  }
  if(navigator.share)try{await navigator.share({title:'Daily Swim',url:url.href});return;}
  catch(error){if(error.name==='AbortError')return;}
  try{await navigator.clipboard.writeText(url.href);share.textContent='Link copied';}
  catch{share.textContent='Couldn’t share';}
  setTimeout(()=>{share.textContent='Share';},2200);
 };
 async function request(action,body){
  const read=body===undefined;
  const res=await fetch(prefix+'/'+action,{method:read?'GET':'POST',credentials:read&&action==='daily'?'omit':'same-origin',redirect:'error',
   signal:AbortSignal.timeout(6500),headers:read?{Accept:'application/json'}:{Accept:'application/json','Content-Type':'application/json'},...(read?{}:{body:JSON.stringify(body)})});
  const data=await res.json();
  if(!res.ok){const error=new Error(data.error||'Daily unavailable');error.status=res.status;throw error;}
  return data;
 }
 function refresh(){return loading??=load().finally(()=>{loading=null;});}
 async function load(){
  try{
   const data=await request('daily');
   if(!validRound(data.round)||!Array.isArray(data.records))throw new Error('Invalid Daily board');
   round=data.round;writable=data.bestOnly===true&&data.offlineSubmissions===true&&data.writesEnabled===true;syncRound(round);
   scores.replaceChildren();publicRows=[];
   for(const [position,row] of data.records.slice(0,50).entries()){
    if(typeof row.alias!=='string'||!/^[A-Za-z0-9][A-Za-z0-9 _-]{1,18}[A-Za-z0-9]$/.test(row.alias)||!Number.isSafeInteger(row.score)||row.score<1)continue;
    const item=document.createElement('li'),rank=document.createElement('span'),name=document.createElement('span'),score=document.createElement('strong');
    rank.textContent=String(position+1);name.textContent=row.alias;score.textContent=format(row.score);
    item.append(rank,name,score);scores.append(item);publicRows.push({alias:row.alias,score:row.score});
   }
   scores.hidden=scores.children.length===0;
   inlineNote.hidden=!scores.hidden;inlineNote.textContent=scores.hidden?'No verified scores yet.':'';
   if(writable){
    try{
     const status=await request('daily-status');
     if(status.key===round.key&&Number.isSafeInteger(status.publicBest)&&status.publicBest>=0){
      publicScore=status.publicBest;
      if(!client.status)await client.info();await client.resume();
      try{localStorage.setItem(postedKey,JSON.stringify({key:round.key,best:publicScore,alias:client.alias}));}catch{}
     }
    }catch(error){if(error.status===401)publicScore=0;/* Can still play. */}
   }
   onLocalStatusChange();
  }catch{
   writable=false;publicRows=[];scores.hidden=true;inlineNote.hidden=false;inlineNote.textContent='Standings unavailable offline.';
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
   if(!writable||!matches(run,round))throw new Error('Round unavailable');
   const alias=await rankedAlias(run.alias);
   if(run.score<=publicScore){exitMessage('Your leaderboard best is already saved');forgetCandidate(run);return;}
   if(run.alias!==alias){
    run={...run,alias};
    if(!retryCandidate||run.score>=retryCandidate.score){retryCandidate=run;writePublicCandidate(run);}
   }
   const verified=await request('daily-save',{key:run.key,expectedScore:run.score,replay:{rulesVersion:round.rulesVersion,segments:run.segments}});
   if(verified.key!==run.key||verified.rulesVersion!==round.rulesVersion||verified.score!==run.score)throw new Error('Replay result differed');
   publicScore=Math.max(publicScore,verified.score);
   try{localStorage.setItem(postedKey,JSON.stringify({key:run.key,best:publicScore,alias}));}catch{}
   forgetCandidate(run);exitMessage('Saved to leaderboard');void refresh();
  }catch{
   exitMessage('Saved on this device. Not sent to the leaderboard.');
  }finally{submitting=false;refreshRetry();onLocalStatusChange();}
 }
 function forgetCandidate(run){
  if(retryCandidate&&retryCandidate.key===run.key&&retryCandidate.score<=run.score){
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
   notice.textContent=session.candidate?'Best goes to the public board when you leave.':'Your leaderboard best is already saved';
   onLocalStatusChange();
  }
 };
}
