const points=score=>score.toLocaleString('en-US');

// A replay acceptance/owner status is not a visible public leaderboard row.
// A stale local receipt or a stale CDN response must not imply published rank.
export function dailyBestStatus({posted=0,visible=0,local=0,exit='',inSession=false,retryAvailable=false,outsideTop=false}){
 const score=Math.max(local,posted);
 if(exit==='Saving your Daily best…')return {score,status:'Verifying…'};
 if(local>posted){
  if(posted>0&&visible===posted)return {score,status:`Local best · ${points(posted)} on leaderboard`};
  if(inSession)return {score,status:'Local best · awaiting verification'};
  if(retryAvailable)return {score,status:'Local best · retry available'};
  return {score,status:'Local best · not on leaderboard'};
 }
 if(posted>0){
  if(visible===posted)return {score,status:'On leaderboard'};
  if(outsideTop)return {score,status:'Saved · outside top 50'};
  return {score,status:'Awaiting leaderboard confirmation'};
 }
 return {score,status:score?'Local best · not on leaderboard':''};
}

export function bestConsentedDailyRun(current,earlier){
 // Earlier candidates can only be reused if explicitly public and for the
 // exact same round. Never merge known different browser identities.
 if(!current)return null;
 if(!earlier||earlier.intent!=='disclosed-play-v2'||earlier.score<=current.score||
  ['key','seed','route','weather','time'].some(k=>current[k]!==earlier[k])||
  earlier.alias&&current.alias&&earlier.alias!==current.alias)return current;
 return earlier;
}
