import {detectLanePair} from './camera-lane-perception.js';

// Passive experimental evidence only. This module cannot access the sim or issue controls.
export function createLaneEvidenceGate({maxAge=.85, minConfidence=.30, maxOffsetJump=.24,retainPriorReasons=[],retainPriorSeconds=0,intermittentSeconds=0,discontinuitySeconds=0,detector=(bundle,prior)=>detectLanePair(bundle.frames?.find(f=>f.id==='front-main'),prior)}={}){
 let last=-Infinity, previous=null, result=null, count=0, lastVisible=null, retained=false, candidate=null, trusted=null;
 const reset=()=>{last=-Infinity;previous=null;result=null;count=0;lastVisible=null;retained=false;candidate=null;trusted=null;};
 const unavailable=(reason,mayBridge=false)=>{previous=null;count=0;if(!mayBridge||!intermittentSeconds)candidate=null;if(!mayBridge)trusted=null;retained=retainPriorReasons.includes(reason)&&!!lastVisible;if(!retained)lastVisible=null;return result={status:'unavailable',reason};};
 function inspect(bundle,now){
  const t=bundle?.time;
  if(!Number.isFinite(t)||!Number.isFinite(now)||t>now||now-t>maxAge||t<last){
   return unavailable('Camera frame missing, stale, or out of order');
  }
  if(t===last)return result;
  const timely=t-last<=maxAge;
  last=t;
  // Retained context is only an optional search hint; the detector must
  // independently confirm new pixels and the normal two-frame gate.
  const prior=timely&&result?.status==='visible'?result.lane:retained&&lastVisible&&t-lastVisible.time<=retainPriorSeconds?lastVisible.lane:null;
  if(retained&&!prior){retained=false;lastVisible=null;}
  const lane=detector(bundle,prior);
  if(!lane.valid)return unavailable(lane.reason,['Both lane boundaries not visible','Low confidence','Forward cameras disagree','Lane markings have low confidence','Inconsistent lane geometry'].includes(lane.reason));
  if(lane.confidence<minConfidence)return unavailable('Lane markings have low confidence',true);
  // Abrupt low-confidence corridor jumps across a single rain/glare gap
  // are unconfirmed, even if two such frames agree with each other.
  // A new measured fit must recover; the prior itself never steers.
  if(discontinuitySeconds>0&&trusted&&t-trusted.time<=discontinuitySeconds&&t>trusted.time&&lane.confidence<.46&&!lane.partial){
   const old=trusted.lane,oldWidth=old.right?.x-old.left?.x,width=lane.right?.x-lane.left?.x;
   if(Math.abs(lane.crossTrackNormalized-old.crossTrackNormalized)>.32||Math.abs(lane.headingNormalized-old.headingNormalized)>.17||(oldWidth>20&&Math.abs(width-oldWidth)>oldWidth*.27))return unavailable('Lane fit discontinuity',true);
  }
  if(!timely||previous===null||Math.abs(previous-lane.crossTrackNormalized)>maxOffsetJump)count=0;
  // A fresh full fit may corroborate a recent independent fit across a
  // brief noisy frame. Missing evidence itself is never emitted as visible.
  const measuredWidths=k=>[k.right?.x-k.left?.x,k.farRight?.x-k.farLeft?.x];
  const comparable=(a,b)=>{
   if(a.partial||b.partial||!Number.isFinite(a.crossTrackNormalized)||!Number.isFinite(b.crossTrackNormalized)||!Number.isFinite(a.headingNormalized)||!Number.isFinite(b.headingNormalized))return false;
   const aw=measuredWidths(a),bw=measuredWidths(b);
   return Math.abs(a.crossTrackNormalized-b.crossTrackNormalized)<=.12&&Math.abs(a.headingNormalized-b.headingNormalized)<=.09&&aw.every((w,i)=>Number.isFinite(w)&&w>10&&Number.isFinite(bw[i])&&Math.abs(w-bw[i])<=w*.15);
  };
  const bridged=intermittentSeconds>0&&count===0&&candidate&&t>candidate.time&&t-candidate.time<=intermittentSeconds&&comparable(candidate.lane,lane);
  previous=lane.crossTrackNormalized;
  candidate=lane.partial?null:{time:t,lane};
  count=bridged?2:Math.min(2,count+1);
  if(count===2){lastVisible={time:t,lane};if(!lane.partial)trusted={time:t,lane};retained=false;}
  return result=count===2?{status:'visible',lane,sourceTime:t}:{status:'acquiring',reason:'Waiting for a second consistent frame'};
 }
 return {inspect,reset};
}
