// Server-side only: re-execute stock simulation from a database-issued seed.
// This is not a proof of human play; it is an authoritative score calculation.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { RigidSimulation } from '../src/rigid-sim.js';
import { initRigidPhysics } from '../src/rigid-vehicle.js';
import { PLAYER_CARS } from '../src/player-cars.js';
import { DT } from '../src/sim.js';
import { TICK_HZ, validateReplay } from './protocol.mjs';

const hash=createHash('sha256');
// Hash physics, controllers, road and replay protocol dependencies, including
// transitive source coverage if a future source imports a new JS module.
const pending=['src/rigid-sim.js','leaderboard/protocol.mjs','leaderboard/replay.mjs','package-lock.json'];
const hashed=new Set();
while(pending.length){
  pending.sort();
  const name=pending.shift();
  if(hashed.has(name))continue;
  hashed.add(name);
  const url=new URL('../'+name,import.meta.url);
  const bytes=readFileSync(url);
  hash.update(name+'\0').update(bytes).update('\0');
  if(name.endsWith('.js')||name.endsWith('.mjs')){
    for(const m of bytes.toString().matchAll(/(?:import|export)\s*(?:[^;'"]*?\sfrom\s*)?['"]([.][.\/][^'"]+)['"]/g)){
      const dep=new URL(m[1],url);
      const relative=decodeURIComponent(dep.pathname.slice(new URL('../',import.meta.url).pathname.length));
      if(/^(src|leaderboard)\/.+\.(js|mjs)$/.test(relative))pending.push(relative);
    }
  }
}
export const RULES_VERSION=hash.digest('hex');

export const validClass = ({mode,car,weather, class:category}) =>
  ['endless','pursuit'].includes(mode) && Object.hasOwn(PLAYER_CARS,car) &&
  ['dry','rain','snow'].includes(weather) && category==='stock';

export function checkRun(ticket,replay,now=Date.now()){
  if(!ticket||typeof ticket!=='object'||ticket.rulesVersion!==RULES_VERSION||!validClass(ticket)||
     !Number.isInteger(ticket.seed)||ticket.seed<0||ticket.seed>0xffffffff)
    throw new Error('Unsupported ranked run');
  if(!Number.isSafeInteger(ticket.issuedAt)||!Number.isSafeInteger(ticket.expiresAt)||
     ticket.issuedAt>now||ticket.expiresAt<now)throw new Error('Run expired or unavailable');
  const trace=validateReplay(replay,RULES_VERSION);
  if(trace.frames*1000/TICK_HZ>now-ticket.issuedAt+250)throw new Error('Replay submitted too early');
  return trace;
}

export async function verifyReplay(ticket,replay,{now=Date.now(),timeoutMs=120_000}={}){
  const trace=checkRun(ticket,replay,now);
  if(DT!==1/TICK_HZ)throw new Error('Ranked physics step changed');
  await initRigidPhysics();
  const sim=new RigidSimulation(ticket.seed,ticket.car);
  const started=performance.now();
  let tick=0;
  try{
    if(ticket.mode!=='endless')sim.setMode(ticket.mode);
    sim.car.wet=ticket.weather==='rain';
    for(const [frames,throttle,brake,steer,handbrake] of trace.segments){
      const input={throttle,brake,steer,handbrake};
      for(let i=0;i<frames;i++){
        if(sim.state==='crashed')throw new Error('Replay continued after terminal result');
        if(tick%120===0&&performance.now()-started>timeoutMs)
          throw new Error('Replay verification budget exceeded');
        sim.step(input,DT);
        tick++;
      }
    }
    const {best,score,impacts}=sim.snapshot();
    if(!Number.isSafeInteger(best)||!Number.isSafeInteger(score)||best<score||score<0)
      throw new Error('Invalid physics outcome');
    return Object.freeze({
      rulesVersion:RULES_VERSION,mode:ticket.mode,car:ticket.car,weather:ticket.weather,class:ticket.class,
      frames:tick,score:best,currentStreak:score,impacts
    });
  } finally {sim.car.dispose();}
}
