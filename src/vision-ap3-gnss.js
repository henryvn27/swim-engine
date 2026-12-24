// A simulated GNSS/map-matching transducer. Raw virtual world coordinates
// are used only here to synthesize a noisy, quantized geographic fix. The
// navigation system receives ONLY a coarse map segment and progress, not
// position, lane identity, road geometry, or steering path.
import {NAV_JUNCTIONS,navRoadGeometry} from './vision-ap3-road.js';
import {DISTRICT_START,DISTRICT_END,districtMapMatch} from './vision-ap3-district.js';
const q=(v,step)=>Math.round(v/step)*step;
export function mapMatchNavigationFix({eastM,northM,time}={}){
 if(![eastM,northM,time].every(Number.isFinite)||northM<0||northM>DISTRICT_END)return null;
 if(northM>=DISTRICT_START)return districtMapMatch({eastM,northM,time});
 const a=NAV_JUNCTIONS.interchange,b=NAV_JUNCTIONS.exit,c=NAV_JUNCTIONS.alternate;
 const possibilities=navRoadGeometry(northM).roads.filter(r=>eastM>=r.left-1.2&&eastM<=r.right+1.2);
 // At a fork or between independently separated roads, do not resolve an
 // ambiguous fix by guessing which route the user intended to take.
 if(possibilities.length!==1)return null;
 const r=possibilities[0];
 let id,origin;
 if(r.id==='main'){id=northM<a.start?'connector-approach':northM<c.start?'connector-through':'connector-north';origin=northM<a.start?0:northM<c.start?a.start:c.start;}
 if(r.id==='west-exit'){id=northM<c.end?'west-ramp':northM<1600?'west-approach':'downtown-west';origin=northM<c.end?c.start:northM<1600?c.end:1600;}
 if(r.id==='east'){id=northM<a.end?'east-ramp':northM<b.start?'east-freeway':'east-through';origin=northM<a.end?a.start:northM<b.start?a.end:b.start;}
 if(r.id==='exit'){id=northM<b.end?'downtown-exit':'downtown';origin=northM<b.end?b.start:b.end;}
 if(!id)return null;
 const confident=eastM>=r.left&&eastM<=r.right;
 return Object.freeze({segmentId:id,progressM:q(northM-origin,10),confidence:confident?.85:.60,time});
}
export function createNavigationGnss({seed=43,cadence=1}={}){
 let lastTime=-Infinity,lastSample=null,clock=-Infinity;
 function sample(position,time){
  if(!Number.isFinite(time)||time<clock||!Number.isFinite(position?.x)||!Number.isFinite(position?.z))return null;
  clock=time;
  if(time-lastTime<cadence)return lastSample;
  const phase=seed*.019+Math.floor(time)*.83;
  // Small deterministic simulated errors and 5m/10m quantization. These are
  // explicit simulator assumptions, not Tesla sensor specifications.
  const eastM=q(position.x+Math.sin(phase)*1.3,5),northM=q(-position.z+Math.cos(phase*.71)*3,10);
  lastTime=time;lastSample=mapMatchNavigationFix({eastM,northM,time});return lastSample;
 }
 function reset(){lastTime=-Infinity;lastSample=null;clock=-Infinity;}
 return {sample,reset};
}
