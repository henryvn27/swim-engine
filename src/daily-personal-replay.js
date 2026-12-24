// This is a private browser recording, not a public leaderboard replay.
import {DAILY_SECONDS} from './daily-swim.js';
import {DT} from './sim.js';

const KEY='swim.daily.personal-replay.v1', VERSION=1;
const MAX_STEPS=Math.ceil(DAILY_SECONDS/DT)+1;
const MAX_BYTES=750_000;
const values=['throttle','brake','steer','handbrake'];
const cloneControls=input=>values.map(key=>Number.isFinite(input[key])?input[key]:0);
const same=(a,b)=>a.every((value,i)=>value===b[i]);
const rounded=n=>Math.round(n*1000);
const signature=s=>[s.best,s.impacts,rounded(s.time),rounded(s.x),rounded(s.z),rounded(s.yaw)];
const roundsMatch=(a,b)=>a.key===b.key&&a.seed===b.seed&&a.route===b.route&&a.weather===b.weather&&a.time===b.time;
const settings=run=>({key:run.key,seed:run.seed,route:run.challenge.route,weather:run.challenge.weather,time:run.challenge.time});

export function recordDailyReplay(){
 let count=0,rows=[];
 return {
  add(input,previousState){
   if(previousState==='ready'&&!input.throttle&&!input.brake&&!input.steer)return;
   if(++count>MAX_STEPS)return;
   const row=cloneControls(input),last=rows.at(-1);
   if(last&&same(last.slice(1),row))last[0]++;
   else rows.push([1,...row]);
  },
  finish(run,snapshot){
   if(!run.complete||count<1||count>MAX_STEPS||!['crash','time'].includes(run.endReason))return null;
   const result={v:VERSION,...settings(run),count,end:run.endReason,finish:signature(snapshot),rows};
   rows=[];count=0;
   return result;
  },
 };
}
function parse(raw,run,best){
 if(typeof raw!=='string'||raw.length>MAX_BYTES)return null;
 const record=JSON.parse(raw);
 if(!record||record.v!==VERSION||!roundsMatch(record,settings(run))||record.finish?.[0]!==best||
  !Array.isArray(record.finish)||record.finish.length!==6||!record.finish.every(Number.isSafeInteger)||
  !Number.isInteger(record.count)||record.count<1||record.count>MAX_STEPS||
  !Array.isArray(record.rows)||record.rows.length>record.count||
  !['crash','time'].includes(record.end))return null;
 let steps=0;
 for(const row of record.rows){
  if(!Array.isArray(row)||row.length!==5||!Number.isInteger(row[0])||row[0]<1||
     !row.slice(1).every((v,i)=>Number.isFinite(v)&&v>=-(i===2?1:0)&&v<=1))return null;
  steps+=row[0];
 }
 return steps===record.count?record:null;
}
export function readBestDailyReplay(storage,run,best){
 try{return parse(storage.getItem(KEY),run,best);}catch{return null;}
}
export function saveBestDailyReplay(storage,record){
 try{
  const raw=JSON.stringify(record);
  if(raw.length<=MAX_BYTES)storage.setItem(KEY,raw);
 }catch{}
}
export function playDailyReplay(record,makeSimulation){
 let sim,previous,current,stepCount,rowIndex,left;
 function restart(){
  sim?.car.dispose();
  sim=makeSimulation(record);
  previous=current=sim.snapshot();stepCount=0;rowIndex=0;left=record.rows[0][0];
 }
 restart();
 return {
  restart,
  dispose(){sim?.car.dispose();sim=null;},
  get previous(){return previous;},get current(){return current;},
  get duration(){return record.count*DT;},get ended(){return stepCount===record.count;},
  get compatible(){return stepCount!==record.count||same(signature(current),record.finish);},
  step(){
   if(stepCount===record.count)return;
   const input=Object.fromEntries(values.map((v,i)=>[v,record.rows[rowIndex][i+1]]));
   previous=current;sim.step(input,DT);current=sim.snapshot();stepCount++;
   if(--left===0&&stepCount<record.count)left=record.rows[++rowIndex][0];
  },
 };
}
