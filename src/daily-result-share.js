import {dailyKey} from './daily-swim.js';
const ALIAS=/^[A-Za-z0-9][A-Za-z0-9 _-]{1,18}[A-Za-z0-9]$/;

// The website's result card resolves only an active, verified public row.
// A local score (even higher than a published best) is not proof of that row.
export function dailyResultShare({origin,key,round,alias,publicScore,publicRows=[],score=publicScore,allowPublic=true,now=Date.now()}){
 const url=new URL('/games/swim/daily',origin);
 const verified=allowPublic===true&&Number.isFinite(now)&&key===dailyKey(new Date(now))&&round?.key===key&&
  Number.isSafeInteger(round.endsAt)&&round.endsAt>now&&typeof alias==='string'&&ALIAS.test(alias)&&
  Number.isSafeInteger(score)&&score>0&&score===publicScore&&Array.isArray(publicRows)&&
  publicRows.some(row=>row?.alias===alias&&row.score===score);
 if(verified)url.pathname+='/'+key+'/'+encodeURIComponent(alias.toLowerCase());
 return {url:url.href,verified};
}

// A local result is a self-reported score on an explicit Copy result action.
// Never turn a local score into a public nickname, rank, or verified receipt.
export const MAX_LOCAL_SHARE_SCORE=99999999;
export function localDailyResultShare({origin,key,route,score,complete,share,now=Date.now()}){
 if(share?.verified===true)return share;
 if(complete!==true||typeof key!=='string'||!/^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(key)||
  !Number.isFinite(now)||key>dailyKey(new Date(now))||!['connector','rural'].includes(route)||
  !Number.isSafeInteger(score)||score<0||score>MAX_LOCAL_SHARE_SCORE)return share;
 const date=new Date(key+'T00:00:00Z');
 if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==key)return share;
 const url=new URL('/games/swim/daily/local/'+key+'/'+route+'/'+score,origin);
 return {url:url.href,verified:false,local:true,...(share?.pending===true?{pending:true}:{})};
}
 
export function dailyResultCopy({dayLabel,name,score,share,pending=false}){
 const status=share.verified?'Matches your verified leaderboard best':pending?
  'Public result pending verification':
  'Local result · not verified on the leaderboard';
 const label=share.verified?'View verified result: ':share.local?'View local result: ':'Play today: ';
 return 'Daily Swim · '+dayLabel+' · '+name+'\n'+score.toLocaleString('en-US')+' points · Best clean streak\n'+status+'\n'+label+share.url;
}


// Start a deferred ClipboardItem write inside the user's click, before its
// bounded read completes. Older browsers can still use writeText.
export async function writeDailyClipboard(value,clipboard=globalThis.navigator?.clipboard,Item=globalThis.ClipboardItem){
 const text=Promise.resolve(value);
 if(clipboard?.write&&typeof Item==='function'){
  try{await clipboard.write([new Item({'text/plain':text.then(s=>new Blob([s],{type:'text/plain'}))})]);return;}
  catch{/* ClipboardItem or this permission may not be supported. */}
 }
 await clipboard.writeText(await text);
}
