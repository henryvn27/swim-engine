import {detectLanePair} from './camera-lane-perception.js';

// Passive experimental evidence only. This module cannot access the sim or issue controls.
export function createLaneEvidenceGate({maxAge=.85, minConfidence=.30, maxOffsetJump=.24,retainPriorReasons=[],retainPriorSeconds=0,detector=(bundle,prior)=>detectLanePair(bundle.frames?.find(f=>f.id==='front-main'),prior)}={}){
 let last=-Infinity, previous=null, result=null, count=0, lastVisible=null, retained=false;
 const reset=()=>{last=-Infinity;previous=null;result=null;count=0;lastVisible=null;retained=false;};
 const unavailable=reason=>{previous=null;count=0;retained=retainPriorReasons.includes(reason)&&!!lastVisible;if(!retained)lastVisible=null;return result={status:'unavailable',reason};};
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
  if(!lane.valid)return unavailable(lane.reason);
  if(lane.confidence<minConfidence)return unavailable('Lane markings have low confidence');
  if(!timely||previous===null||Math.abs(previous-lane.crossTrackNormalized)>maxOffsetJump)count=0;
  previous=lane.crossTrackNormalized;
  count=Math.min(2,count+1);
  if(count===2){lastVisible={time:t,lane};retained=false;}
  return result=count===2?{status:'visible',lane,sourceTime:t}:{status:'acquiring',reason:'Waiting for a second consistent frame'};
 }
 return {inspect,reset};
}
