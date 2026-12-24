// Simulation-only row-reference refinement from gyro, observed RGB paint
// orientation, and the actual side ultrasonic row-angle estimate.
// Never infer orientation from a single ambiguous camera view or echo.
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const mean=vs=>Math.atan2(vs.reduce((a,v)=>a+Math.sin(v.reference),0),vs.reduce((a,v)=>a+Math.cos(v.reference),0));
const agreeing=(votes,tolerance)=>votes.filter(v=>votes.some(w=>Math.abs(v.time-w.time)>.09&&Math.abs(wrap(v.reference-w.reference))<tolerance));
export function createParkingRowRefinement(){
 let cameraVotes=[],echoVotes=[],seen=new Set(),lastEcho=-Infinity;
 function reset(){cameraVotes=[];echoVotes=[];seen.clear();lastEcho=-Infinity;}
 function update({now,heading,yawRate=0,reference,scanStartedAt,cameraEvidence=[],sonarAngle,sonarTime,travel}={}){
  if(![now,heading,reference,scanStartedAt,travel].every(Number.isFinite))return null;
  const views=cameraEvidence.filter(f=>Number.isFinite(f.time)&&f.time<=now&&now-f.time<=.35&&f.time>scanStartedAt&&Number.isFinite(f.rowAngle)&&f.rowPaintCount>0)
   .map(f=>({...f,angle:wrap(f.rowAngle+yawRate*(now-f.time))}));
  const sonarFresh=Number.isFinite(sonarAngle)&&Number.isFinite(sonarTime)&&sonarTime<=now&&now-sonarTime<=.25;
  if(sonarFresh&&sonarTime!==lastEcho){
   lastEcho=sonarTime;
   // Do not let two side echoes alone make an invisible parking row.
   // Actual supported image paint must broadly corroborate its orientation.
   if(views.some(f=>Math.abs(wrap(f.angle-sonarAngle))<.30))echoVotes.push({reference:wrap(heading-sonarAngle),time:sonarTime,travel});
  }
  echoVotes=echoVotes.filter(v=>now-v.time<.9);
  for(const f of views.filter(f=>Math.abs(f.angle)<.28&&now-f.time<=.30)){
   const key=f.id+':'+f.time;if(seen.has(key))continue;seen.add(key);
   const corroborated=views.some(g=>g.id!==f.id&&Math.abs(wrap(g.angle-f.angle))<.065)||sonarFresh&&Math.abs(wrap(sonarAngle-f.angle))<.08;
   if(corroborated)cameraVotes.push({reference:wrap(heading-f.angle),time:f.time,id:f.id});
  }
  cameraVotes=cameraVotes.filter(v=>now-v.time<.7);
  const echo=agreeing(echoVotes,.035),camera=agreeing(cameraVotes,.045);
  // A changing set of echo hit-points must remain consistent across
  // actual ego movement, so a single bumper edge cannot rotate the map.
  const echoTravel=echo.length?Math.max(...echo.map(v=>v.travel))-Math.min(...echo.map(v=>v.travel)):0;
  // Two independent painted-camera views are the more direct estimate
  // of stripe orientation. Bumper side echoes can be biased by curved
  // vehicle corners even when temporally consistent. Use echoes only
  // as corroboration/fallback, not to override agreeing paint.
  const cameraStrong=camera.length>=2&&new Set(camera.map(v=>v.id)).size>=2;
  const useEcho=!cameraStrong&&echo.length>=3&&echoTravel>=.20;
  const votes=useEcho?echo:camera;
  if(votes.length<2)return null;
  const observed=mean(votes),delta=wrap(observed-reference);
  const largeCamera=!useEcho&&camera.length>=3&&new Set(camera.map(v=>v.id)).size>=2&&Math.max(...camera.map(v=>v.time))-Math.min(...camera.map(v=>v.time))>=.20;
  if(Math.abs(delta)<=.055||Math.abs(delta)>=(useEcho?.30:largeCamera?.35:.22))return null;
  return {reference:observed,delta,source:useEcho?'camera+sonar':'camera'};
 }
 return{update,reset};
}

// Actual side echo or genuinely supported painted stripe / row geometry.
// A lone noisy line is not enough to keep accelerating into empty pavement.
export function hasParkingRowSupport({now,cameraEvidence=[],sideDistance}={}){
 if(Number.isFinite(sideDistance))return true;
 return cameraEvidence.some(f=>Number.isFinite(f.time)&&f.time<=now&&now-f.time<=.35&&f.rowPaintCount>0&&
  (f.rowParallel||f.rowDominant||f.lateralPaint?.some(p=>p.span>=1.5&&p.pixels>=16&&p.coverage>=.72)));
}
