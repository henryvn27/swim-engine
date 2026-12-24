// A versioned fixed-length stock Endless run, isolated from normal records.
export const DAILY_SECONDS=90;
const interval=.05,maxFrames=Math.round(DAILY_SECONDS/interval)+1;
const recordKey='swim.daily.v1',historyKey='swim.daily.history.v1';
const epoch='2026-12-23',dayMs=86400000;
const classic=Object.freeze({route:'connector',weather:'dry',time:'day',name:'Connector Run'});
const rotation=Object.freeze([
 {route:'rural',weather:'dry',time:'sunset',name:'Pine County Sunset'},
 {route:'connector',weather:'rain',time:'night',name:'Rain on the Connector'},
 {route:'rural',weather:'dry',time:'day',name:'Pine County Backroads'},
 {route:'connector',weather:'dry',time:'sunset',name:'Connector at Dusk'},
 {route:'rural',weather:'rain',time:'day',name:'Pine County Rain'},
 {route:'connector',weather:'dry',time:'night',name:'Midnight Connector'},
 classic
].map(Object.freeze));
const dayNumber=key=>Date.parse(key+'T00:00:00Z')/dayMs;
const keyAt=n=>new Date(n*dayMs).toISOString().slice(0,10);
const validDay=key=>typeof key==='string'&&/^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(key)&&Number.isFinite(dayNumber(key))&&keyAt(dayNumber(key))===key;
export function dailyChallenge(key){
 if(!validDay(key)||key<epoch)return classic;
 return rotation[(dayNumber(key)-dayNumber(epoch))%rotation.length];
}
function completionDays(storage){
 let list=[];
 try{
  const stored=JSON.parse(storage.getItem(historyKey));
  if(Array.isArray(stored))list=stored.slice(-35).filter(validDay);
 }catch{}
 try{
  const legacy=JSON.parse(storage.getItem(recordKey));
  if(validDay(legacy?.key)&&readDailyRecord(storage,legacy.key))list.push(legacy.key);
 }catch{}
 return [...new Set(list)].sort().slice(-35);
}
export function readDailyHistory(storage,key){
 const latest=dayNumber(key),played=new Set(completionDays(storage));
 const days=Array.from({length:7},(_,i)=>{const date=keyAt(latest-6+i);return {key:date,done:played.has(date)};});
 let streak=0,n=latest-(played.has(key)?0:1);
 while(played.has(keyAt(n))){streak++;n--;}
 return {days,streak};
}
const easternDate=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
export function dailyKey(date=new Date()){
 const d=Object.fromEntries(easternDate.formatToParts(date).map(p=>[p.type,p.value]));
 return d.year+'-'+d.month+'-'+d.day;
}
export function dailySeed(key){
 let hash=2166136261;
 for(const ch of 'swim-daily-v1:'+key)hash=Math.imul(hash^ch.charCodeAt(0),16777619);
 return hash>>>0;
}
const zero=[0,0,0,0],round=n=>Math.round(n*1000)/1000;
export class DailyAttempt {
 constructor(key){this.key=key;this.challenge=dailyChallenge(key);this.seed=dailySeed(key);this.started=false;this.complete=false;this.endReason=null;this.remaining=DAILY_SECONDS;this.best=0;this.frames=[zero];}
 step({time,state,best,x,z,yaw,impacts=0}){
  if(this.complete||state==='ready'||!Number.isFinite(time))return;
  this.started=true;
  this.remaining=Math.max(0,DAILY_SECONDS-time);
  this.best=Math.max(this.best,best);
  this.endReason=state==='crashed'||impacts>0?'crash':this.remaining<1e-8?'time':null;
  this.complete=this.endReason!==null;
  if(this.complete)this.remaining=0;
  if([x,z,yaw].every(Number.isFinite)&&this.frames.length<maxFrames&&(this.complete||time-this.frames.at(-1)[0]>=interval-1e-8)){
   const t=round(Math.min(DAILY_SECONDS,time));
   if(t>this.frames.at(-1)[0])this.frames.push([t,round(x),round(z),round(yaw)]);
  }
 }
}
export function readDailyRecord(storage,key){
 try{
  const data=JSON.parse(storage.getItem(recordKey));
  if(!data||data.key!==key||!Number.isSafeInteger(data.best)||data.best<0||
     (key>=epoch&&data.challenge!==dailyChallenge(key).name))return null;
  const frames=Array.isArray(data.frames)&&data.frames.length<=maxFrames&&data.frames.every((p,i,a)=>Array.isArray(p)&&p.length===4&&p.every(Number.isFinite)&&p[0]>=0&&p[0]<=DAILY_SECONDS&&(!i||p[0]>a[i-1][0]))?data.frames:[];
  return {best:data.best,frames};
 }catch{return null}
}
export function saveDailyRecord(storage,attempt){
 if(!attempt.complete||!validDay(attempt.key))return false;
 const days=completionDays(storage);
 if(!days.includes(attempt.key)){
  try{storage.setItem(historyKey,JSON.stringify([...days,attempt.key].sort().slice(-35)));}catch{}
 }
 if(attempt.best<=(readDailyRecord(storage,attempt.key)?.best??0))return false;
 try{storage.setItem(recordKey,JSON.stringify({key:attempt.key,challenge:dailyChallenge(attempt.key).name,best:attempt.best,frames:attempt.frames,endReason:attempt.endReason}));return true;}catch{return false}
}
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
// Monotone cubic Hermite. Adjacent samples share a tangent, but a stop,
// turn, or sparse final frame can't extrapolate the 911 outside that segment.
function trackSample(frames,lo,hi,index,t,yaw=false){
 const a=frames[lo],b=frames[hi],dt=b[0]-a[0];
 if(dt<=0)return a[index];
 const delta=(u,v)=>yaw?angleDelta(u[index],v[index]):v[index]-u[index];
 const d=delta(a,b),v=d/dt;
 const tangent=(u,v,h0,h1)=>u*v<=0?0:3*(h0+h1)/((2*h1+h0)/u+(h1+2*h0)/v);
 const past=frames[lo-1],next=frames[hi+1];
 const u=past?tangent(delta(past,a)/(a[0]-past[0]),v,a[0]-past[0],dt):v;
 const w=next?tangent(v,delta(b,next)/(next[0]-b[0]),dt,next[0]-b[0]):v;
 return a[index]+d*t*t*(3-2*t)+dt*t*(1-t)*((1-t)*u-t*w);
}
export function ghostPose(frames,time){
 const end=frames.at(-1);if(!end||!Number.isFinite(time)||time<frames[0][0]||time>end[0])return null;
 let lo=0,hi=frames.length-1;
 while(hi-lo>1){const mid=(hi+lo)>>1;if(frames[mid][0]<=time)lo=mid;else hi=mid;}
 const a=frames[lo],b=frames[hi],t=b[0]>a[0]?(time-a[0])/(b[0]-a[0]):0;
 return {x:trackSample(frames,lo,hi,1,t),z:trackSample(frames,lo,hi,2,t),yaw:trackSample(frames,lo,hi,3,t,true)};
}
export function dailyGhostFrame(frames,previousTime,time,alpha,player){
 // Exactly the same fixed-step rendering clock as the displayed player and traffic.
 const visualTime=previousTime+(time-previousTime)*Math.min(1,Math.max(0,alpha));
 const pose=ghostPose(frames,visualTime);
 if(!pose)return null;
 const ease=t=>{const a=Math.max(0,Math.min(1,t));return a*a*(3-2*a);};
 const dx=pose.x-player.x,dz=pose.z-player.z,yaw=player.yaw||0;
 const side=Math.cos(yaw)*dx-Math.sin(yaw)*dz,ahead=Math.sin(yaw)*dx+Math.cos(yaw)*dz;
 // Deliberately smaller than the actual 1.93 × 4.4 m body footprint so
 // another lane or a neighboring car never enables the occlusion accent.
 const bodyOverlap=Math.hypot(side/1.60,ahead/3.70);
 const near=ease((Math.hypot(dx,dz)-.60)/4.25);
 const tail=Math.min(1,(frames.at(-1)[0]-visualTime)/.35);
 return {pose,opacity:(.29+.71*near)*tail,occlusion:(1-ease((bodyOverlap-.18)/.82))*tail,visualTime};
}
