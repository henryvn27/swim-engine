// Independent game-only AP2-inspired warnings/braking. Calibrated for SWIM,
// not Tesla hardware calibration or advice for any physical vehicle. No map,
// vehicle ID, collision geometry or simulator world state reaches this policy.
export function createAP2Safety(){
 let prior=null,departureUntil=-Infinity,braking=false,lastConfirmedRisk=-Infinity;
 function reset(){prior=null;departureUntil=-Infinity;braking=false;lastConfirmedRisk=-Infinity;}
 function update({association,evidence,speed,now,control,activeSteering=false,laneChangeRequested=false}={}){
  const fresh=t=>Number.isFinite(t)&&Number.isFinite(now)&&now>=t&&now-t<=.22;
  let emergency=false,departure=false,confirmed=false;
  if(Number.isFinite(speed)&&speed>2.5&&association?.status==='tracked'&&fresh(association.time)){
   const {rangeM,rangeRateMps,returnCount}=association.lead??{};
   if(Number.isFinite(rangeM)&&rangeM>0&&Number.isFinite(rangeRateMps)&&returnCount>=2){
    const closing=Math.max(0,-rangeRateMps);
    const timeToContact=closing>0?rangeM/closing:Infinity;
    const demand=closing*closing/(2*Math.max(.5,rangeM-3));
    confirmed=true;emergency=closing>3&&(timeToContact<1.8||demand>4.6)||braking&&closing>1.5&&rangeM<Math.max(15,speed*1.25);if(emergency)lastConfirmedRisk=association.time;
   }
  }
  // Maintain a previously confirmed intervention through one short missed
  // simulated sensor cycle. This cannot initiate braking on stale evidence,
  // and a fresh clear-path observation terminates the latch immediately.
  const freshClear=association?.status==='clear'&&fresh(association.time);
  if(!confirmed&&!freshClear&&braking&&speed>2.5&&now-lastConfirmedRisk<=.35)emergency=true;
  braking=emergency;
  const lane=evidence?.lane,offset=lane?.offsetNormalized,t=evidence?.sourceTime;
  // Match the minimum visible-lane evidence floor. An advisory still needs two
  // successive same-side widening full measurements; partial or stale paint cannot initiate it.
  if(evidence?.status==='visible'&&!lane?.partial&&lane?.confidence>=.30&&fresh(t)&&Number.isFinite(offset)){
   if(!activeSteering&&!laneChangeRequested&&speed>8&&prior&&t>prior.time&&t-prior.time<.25&&Math.sign(offset)===Math.sign(prior.offset)){
    const delta=Math.abs(offset)-Math.abs(prior.offset),rate=delta/(t-prior.time);
    const nearingBoundary=Math.abs(offset)>.65&&delta>.025;
    const rapidlyApproaching=Math.abs(offset)>.40&&delta>.05&&rate>0&&(1-Math.abs(offset))/rate<.45;
    if(nearingBoundary||rapidlyApproaching)departureUntil=now+.35;
   }
   if(!prior||t>prior.time)prior={time:t,offset};
  }else prior=null;
  if(activeSteering||laneChangeRequested)departureUntil=-Infinity;
  departure=now<departureUntil;
  return {emergency,departure,control:emergency?{...control,throttle:0,brake:1}:control};
 }
 return {update,reset};
}
