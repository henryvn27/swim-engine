// Daily rules have their own identity. The existing public all-time and
// invite-only rules hashes and records are not changed by Daily.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {dailyChallenge,dailyKey,dailySeed,DAILY_SECONDS} from '../src/daily-swim.js';
import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
import {DT} from '../src/sim.js';
import {RULES_VERSION} from './replay.mjs';
import {TICK_HZ,validateReplay} from './protocol.mjs';

export const DAILY_MAX_FRAMES=DAILY_SECONDS*TICK_HZ;
export const DAILY_RULES_VERSION=createHash('sha256')
 .update('swim-daily-ranked-v1\0').update(RULES_VERSION)
 .update(readFileSync(new URL('./daily-replay.mjs',import.meta.url)))
 .update(JSON.stringify(Array.from({length:7},(_,i)=>{const key='2026-12-'+(23+i);return [dailySeed(key),dailyChallenge(key)];})))
 .digest('hex');
const dayMsec=86_400_000;
export function currentDailyRound(now){
 const key=dailyKey(new Date(now));
 // One cutover worldwide, midnight America/New_York. Use the same calendar
 // as prior local Daily saves, including the 23/25-hour DST transition days.
 let lower=now,upper=now+dayMsec*2;
 while(upper-lower>1){const mid=Math.floor((lower+upper)/2);if(dailyKey(new Date(mid))===key)lower=mid;else upper=mid;}
 return {key,seed:dailySeed(key),...dailyChallenge(key),car:'porsche',mode:'endless',class:'stock',seconds:DAILY_SECONDS,maxFrames:DAILY_MAX_FRAMES,tickHz:TICK_HZ,rulesVersion:DAILY_RULES_VERSION,endsAt:upper};
}
export function checkDailyReplay(ticket,replay,now){
 const round=currentDailyRound(now);
 if(!ticket||['key','seed','route','weather','car','rulesVersion'].some(k=>ticket[k]!==round[k])
  ||!Number.isSafeInteger(ticket.issuedAt)||!Number.isSafeInteger(ticket.expiresAt)
  ||ticket.issuedAt>now||ticket.expiresAt<=now)throw new Error('Daily round expired or unavailable');
 const trace=validateReplay(replay,DAILY_RULES_VERSION);
 if(trace.frames>DAILY_MAX_FRAMES)throw new Error('Ranked window exceeded');
 if(trace.frames*1000/TICK_HZ>now-ticket.issuedAt+200)throw new Error('Replay submitted too early');
 // The browser skips idle countdown controls before the simulation starts.
 if(!trace.segments[0].slice(1,4).some(Boolean))throw new Error('Invalid replay: no starting input');
 return trace;
}
export async function verifyDailyReplay(ticket,replay,{now=Date.now(),timeoutMs=90_000}={}){
 if(DT!==1/TICK_HZ)throw new Error('Ranked physics step changed');
 const trace=checkDailyReplay(ticket,replay,now);
 await initRigidPhysics();
 const sim=new RigidSimulation(ticket.seed,ticket.car),started=performance.now();
 let tick=0,finish=null;
 try{
  sim.setRoute(ticket.route);
  sim.car.wet=ticket.weather==='rain';
  for(const [frames,throttle,brake,steer,handbrake] of trace.segments){
   for(let i=0;i<frames;i++){
    if(finish)throw new Error('Invalid replay: controls after Daily finish');
    if(tick%120===0&&performance.now()-started>timeoutMs)throw new Error('Ranked verification budget exceeded');
    sim.step({throttle,brake,steer,handbrake},DT);tick++;
    if(sim.impacts>0||sim.state==='crashed')finish='crash';
    else if(tick===DAILY_MAX_FRAMES)finish='time';
   }
  }
  if(!finish)throw new Error('Invalid replay: unfinished Daily');
  const {best,impacts}=sim.snapshot();
  if(!Number.isSafeInteger(best)||best<0)throw new Error('Invalid physics outcome');
  return {key:ticket.key,rulesVersion:DAILY_RULES_VERSION,score:best,frames:tick,impacts,finish};
 }finally{sim.car.dispose();}
}
