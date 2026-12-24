import {performance} from 'node:perf_hooks';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
import {ReplayRecorder,MAX_RANKED_FRAMES,TICK_HZ} from './protocol.mjs';
import {RULES_VERSION,verifyReplay} from './replay.mjs';

const seconds=Number(process.argv[2]??60);
const frames=seconds*TICK_HZ;
if(!Number.isSafeInteger(frames)||frames<1||frames>MAX_RANKED_FRAMES)throw new Error('Choose a duration within ranked-window cap');
await initRigidPhysics();
const now=Date.now();
const ticket={rulesVersion:RULES_VERSION,seed:43,mode:'endless',car:'porsche',weather:'dry',class:'stock',issuedAt:now-seconds*1000-1000,expiresAt:now+1000};
const recorder=new ReplayRecorder(RULES_VERSION);
for(let i=0;i<frames;i++)recorder.add({throttle:1,steer:i%180===0?.1:0});
const start=performance.now(),cpu=process.cpuUsage();
const result=await verifyReplay(ticket,recorder.export(),{now});
const wallMs=performance.now()-start,usage=process.cpuUsage(cpu);
console.log(JSON.stringify({seconds,frames,wallMs,cpuMs:(usage.user+usage.system)/1000,score:result.score,impacts:result.impacts,peakRssMiB:process.resourceUsage().maxRSS/1024},null,2));
