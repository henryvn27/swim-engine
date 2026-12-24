// Experimental closed-course game controller. A tracked sensor return limits
// the user's selected speed; missing/uncertain evidence must not accelerate.
const MPH=2.23693629;
export function followingSeconds(setting=3){return [1.2,1.5,1.8,2.1,2.4,2.7,3][Math.max(1,Math.min(7,Math.round(Number.isFinite(setting)?setting:3)))-1];}
export function leadCruiseLimit(association,speed,now,setMph=55,followingDistance=3){
 if(!association||!Number.isFinite(association.time)||now-association.time>.25||association.time>now+.02)return {waitingForLead:true};
 if(association.status==='clear')return {preferRegen:true};
 if(association.status!=='tracked')return {waitingForLead:true};
 const {rangeM,rangeRateMps}=association.lead||{};
 if(!Number.isFinite(rangeM)||!Number.isFinite(rangeRateMps)||rangeM<=0||!Number.isFinite(speed))return {waitingForLead:true};
 const seconds=followingSeconds(followingDistance);
 const gap=6+seconds*Math.max(0,speed);
 const leadSpeed=Math.max(0,speed+rangeRateMps);
 // A near stationary target requires a standstill hold, not indefinite creep.
 if(leadSpeed<.5&&speed<2.5&&rangeM<=12)return {targetLimitMph:0,hold:true};
 const closingTime=rangeRateMps<-.1?rangeM/-rangeRateMps:Infinity;
 const closing=Math.max(0,-rangeRateMps),requiredDecel=closing*closing/(2*Math.max(.5,rangeM-6));
 if(closing>3&&(requiredDecel>4.2||closingTime<2.25))return {targetLimitMph:0,urgentBrake:true};
 const requested=Math.max(0,setMph/MPH),closingAtSet=Math.max(0,requested-leadSpeed);
 const followAtSet=6+seconds*requested,approachBuffer=closingAtSet*closingAtSet/4;
 if(rangeM>=followAtSet+approachBuffer&&closingTime>=3)return {preferRegen:true};
 // Stop adding drive if the gap is short or the measured closing time is low.
 const limit=rangeM<4||closingTime<2.5?0:Math.max(0,leadSpeed+.28*(rangeM-gap));
 return {targetLimitMph:limit*MPH,preferRegen:rangeM>=gap&&closingTime>=3};
}

// A short observation dropout must not open the throttle. A fresh, measured
// clear road must persist before discarding a previously tracked lead. This
// guard only consumes the association packet, speed and elapsed sensor time.
export function createLeadCruiseGuard({clearConfirm=.4,transient=.25,distantCaution=false,observedCorridorCaution=false}={}){
 let lastTracked=-Infinity,lastOptions=null,clearSince=null;
 function reset(){lastTracked=-Infinity;lastOptions=null;clearSince=null;}
 function restrained(speed,setMph){return lastOptions?.hold?{targetLimitMph:0,hold:true}:lastOptions?.urgentBrake?{targetLimitMph:0,urgentBrake:true}:{targetLimitMph:Math.min(setMph,Math.max(0,speed*MPH),lastOptions?.targetLimitMph??setMph),preventAcceleration:true};}
 function update(association,speed,now,setMph=55,followingDistance=3){
  const raw=leadCruiseLimit(association,speed,now,setMph,followingDistance);
  if(distantCaution&&association?.status==='caution'&&Number.isFinite(association.time)&&now-association.time<=.25&&association.time<=now+.02&&Number.isFinite(speed)){
   clearSince=null;
   if(lastOptions?.hold||lastOptions?.urgentBrake)return restrained(speed,setMph);
   // AP3 simulator-only: an independently observed curved corridor with
   // confirmed exterior near returns may permit a bounded cautious pace,
   // not the user's full set speed or an assertion of a clear road.
   if(observedCorridorCaution&&association.reason==='Observed curved corridor · remote stationary surface'&&Number.isFinite(association.speedLimitMph)&&association.speedLimitMph>=0&&association.speedLimitMph<=25)return {targetLimitMph:Math.min(setMph,association.speedLimitMph),cautionFollow:true,preferRegen:true};
   if(association.lead){
    const measured=leadCruiseLimit({...association,status:'tracked'},speed,now,setMph,followingDistance);
    if(measured.hold||measured.urgentBrake)return measured;
    if(!measured.waitingForLead){
     // The fresh radar return is a moving speed cap, not confirmation that
     // the target occupies the lane. No acceleration beyond its measured pace.
     const leadPace=Math.max(0,speed+association.lead.rangeRateMps)*MPH;
     lastTracked=association.time;lastOptions={...measured,targetLimitMph:Math.min(setMph,leadPace,measured.targetLimitMph??setMph)};
     return {...lastOptions,cautionFollow:true};
    }
   }
   return {targetLimitMph:Math.min(setMph,speed*MPH,lastOptions?.targetLimitMph??setMph),cautionHold:true};
  }
  if(association?.status==='tracked'&&!raw.waitingForLead){lastTracked=association.time;lastOptions=raw;clearSince=null;return raw;}
  if(association?.status==='clear'&&!raw.waitingForLead){
   if(!lastOptions)return raw;
   clearSince??=association.time;
   if(association.time-clearSince>=clearConfirm){reset();return raw;}
   return restrained(speed,setMph);
  }
  clearSince=null;
  if(lastOptions?.hold&&speed<2.5)return {targetLimitMph:0,hold:true};
  if(lastOptions&&now-lastTracked<=transient)return restrained(speed,setMph);
  return raw;
 }
 return {update,reset};
}
