const points=score=>score.toLocaleString('en-US');

export function dailyBestStatus({posted=0,local=0,exit='',inSession=false}){
 const score=Math.max(local,posted);
 if(local>posted){
  if(exit==='Saved to leaderboard'||exit==='Your leaderboard best is already saved')
   return {score,status:`Best on this device · ${points(posted)} on the leaderboard`};
  if(exit)return {score,status:exit};
  if(posted)return {score,status:`Best on this device · ${points(posted)} on the leaderboard`};
 }
 return {score,status:exit||(inSession?'Best goes to the public board when you leave.':local>posted?'Saved on this device':posted>0?'On the leaderboard':'')};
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
