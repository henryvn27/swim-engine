// Shared wire protocol. A trace is only controls, never positions or a claimed
// score. The same inputs must be passed to the game's fixed-step simulation.
export const TICK_HZ = 60;
export const MAX_RANKED_FRAMES = TICK_HZ * 600;
const FIELDS = ['throttle','brake','steer','handbrake'];
const finiteRange = (x,min,max) => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max;
const validVersion = s => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s);

function values(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    throw new TypeError('Control input must be an object');
  const [throttle, brake, steer, handbrake] = FIELDS.map(k=>raw[k] ?? 0);
  if (![throttle, brake, handbrake].every(x=>finiteRange(x,0,1)) || !finiteRange(steer,-1,1))
    throw new RangeError('Control inputs out of range');
  return [throttle, brake, steer, handbrake].map(x=>x===0?0:x);
}

export class ReplayRecorder {
  constructor(rulesVersion){
    if(!validVersion(rulesVersion))throw new TypeError('Unknown rules version');
    this.version=rulesVersion;this.frames=0;this.segments=[];
  }
  add(input){
    if(this.frames>=MAX_RANKED_FRAMES)return false;
    const v=values(input),last=this.segments.at(-1);
    if(last&&v.every((x,i)=>x===last[i+1]))last[0]++;
    else this.segments.push([1,...v]);
    this.frames++;
    return true;
  }
  export(){return {rulesVersion:this.version,segments:this.segments.map(s=>s.slice())};}
}

export function validateReplay(replay,expectedVersion){
  if(!replay||typeof replay!=='object'||Array.isArray(replay)||Object.keys(replay).length!==2||
     !Object.hasOwn(replay,'rulesVersion')||!Object.hasOwn(replay,'segments'))
    throw new TypeError('Invalid replay fields');
  if(!validVersion(replay.rulesVersion)||replay.rulesVersion!==expectedVersion)
    throw new Error('Unsupported rules version');
  const source=replay.segments;
  if(!Array.isArray(source)||source.length<1||source.length>MAX_RANKED_FRAMES)
    throw new RangeError('Invalid replay length');
  let frames=0,segments=[];
  for(const s of source){
    if(!Array.isArray(s)||s.length!==5||!Number.isSafeInteger(s[0])||s[0]<=0)
      throw new TypeError('Invalid control segment');
    frames+=s[0];
    if(frames>MAX_RANKED_FRAMES)throw new RangeError('Ranked window exceeded');
    const v=values({throttle:s[1],brake:s[2],steer:s[3],handbrake:s[4]});
    // Explicit null/undefined controls in the wire format are invalid; only
    // the local recorder fills omitted input fields.
    if(s.slice(1).some(x=>typeof x!=='number'))throw new TypeError('Invalid control value');
    segments.push([s[0],...v]);
  }
  return {frames,segments};
}
