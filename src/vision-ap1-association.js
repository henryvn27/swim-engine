// Experimental SWIM simulation only: combine measured radar returns with the
// independent RGB-derived lane corridor. No access to world state, IDs or map.
const RAD=Math.PI/180;
export function projectRadarFootprint(returnValue,{width=320,height=180,hfov=60,pitch=-5,cameraHeight=1.45,radarAheadOfCamera=1.92}={}){
 const r=returnValue.rangeM,b=returnValue.bearingDeg*RAD,p=pitch*RAD;
 if(!Number.isFinite(r)||r<=0||!Number.isFinite(b))return null;
 const x=r*Math.sin(b),forward=r*Math.cos(b)+radarAheadOfCamera;
 const y=-cameraHeight,z=-forward;
 // Camera inverse pitch transform.
 const cy=y*Math.cos(p)+z*Math.sin(p),cz=-y*Math.sin(p)+z*Math.cos(p);
 if(cz>=-.01)return null;
 const f=width*.5/Math.tan(hfov*.5*RAD);
 return {x:width*.5+f*x/-cz,y:height*.5-f*cy/-cz};
}
const at=(near,far,y)=>far.x+(near.x-far.x)*(y-far.y)/(near.y-far.y);
const median=values=>{const a=[...values].sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
export function associateForwardLead(radar,evidence,now,{maxAge=.25,maxSkew=.15,margin=.14,maxUncertainRangeM=55,farExtension=10,minWidth=12,extendedConfidence=.38}={}){
 const unavailable=reason=>({status:'unresolved',reason});
 if(!radar||!Number.isFinite(radar.time)||!Number.isFinite(now)||now-radar.time>maxAge||radar.time>now+.02)return unavailable('stale radar');
 if(evidence?.status!=='visible'||!Number.isFinite(evidence.sourceTime)||now-evidence.sourceTime>maxAge||Math.abs(radar.time-evidence.sourceTime)>maxSkew)return unavailable('no synchronized lane evidence');
 const lane=evidence.lane;
 if(!lane?.farLeft||!lane.farRight||!lane.left||!lane.right||lane.confidence<.30)return unavailable('insufficient lane geometry');
 const matches=[];let ambiguous=false;
 for(const ret of radar.returns??[]){
  if(!Number.isFinite(ret.rangeRateMps))continue;
  const px=projectRadarFootprint(ret);if(!px)continue;
  // The reference fit is calibrated within the observed image region.
  // A small permitted far-reference extension handles a distant return,
  // but a return beyond that range remains unknown, not a clear road.
  const far=Math.max(lane.farLeft.y,lane.farRight.y),near=Math.min(lane.left.y,lane.right.y);
  const extended=px.y<far-10;
  const allowedExtension=extended&&!lane.partial&&lane.confidence>=extendedConfidence?farExtension:10;
  if(px.y<far-allowedExtension||px.y>near+2){
   // A distant echo below the supported projection is not an immediate
   // following target. A near central echo outside the fit is uncertain.
   if(ret.rangeM<maxUncertainRangeM&&Math.abs(ret.bearingDeg)<3)ambiguous=true;
   continue;
  }
  const l=at(lane.left,lane.farLeft,px.y),r=at(lane.right,lane.farRight,px.y),w=r-l;
  if(!Number.isFinite(w)||w<(extended&&allowedExtension>10?minWidth:12)){if(Math.abs(ret.bearingDeg)<3&&ret.rangeM<maxUncertainRangeM)ambiguous=true;continue;}
  if(px.x<l+w*margin||px.x>r-w*margin){if(px.x>=l-w*.10&&px.x<=r+w*.10)ambiguous=true;continue;}
  matches.push({...ret});
 }
 const groups=[];
 for(const ret of matches.sort((a,b)=>a.bearingDeg-b.bearingDeg)){
  const group=groups.at(-1),prev=group?.at(-1);
  if(!prev||ret.bearingDeg-prev.bearingDeg>1.5||Math.abs(ret.rangeM-prev.rangeM)>2.5)groups.push([ret]);else group.push(ret);
 }
 const candidates=groups.filter(g=>g.length>=2).map(g=>({rangeM:median(g.map(p=>p.rangeM)),rangeRateMps:median(g.map(p=>p.rangeRateMps)),bearingDeg:median(g.map(p=>p.bearingDeg)),returnCount:g.length,support:g.map(({bearingDeg,rangeM})=>({bearingDeg,rangeM}))})).sort((a,b)=>a.rangeM-b.rangeM);
 if(candidates.length)return {status:'tracked',lead:candidates[0],time:radar.time};
 if(matches.length||ambiguous)return unavailable('in-lane return uncertain');
 return {status:'clear',time:radar.time,reason:'no supported in-lane target'};
}

// Detect only an extended, stationary, longitudinal radar surface whose
// returns lie well outside the projected lane. This cannot certify a clear
// gap: it is used solely to distinguish an exterior wall from unresolved
// compact targets during a maneuver. No object identities or road map.
function exteriorStationarySurfaces(returns,lane,speed){
 const groups=[];let run=[];
 for(const ret of [...returns].sort((a,b)=>a.bearingDeg-b.bearingDeg)){
  const px=projectRadarFootprint(ret),l=px&&at(lane.left,lane.farLeft,px.y),r=px&&at(lane.right,lane.farRight,px.y),w=r-l;
  const side=w>=12?(px.x<l-w*.45?-1:px.x>r+w*.45?1:0):0;
  const stationary=Number.isFinite(ret.rangeRateMps)&&Math.abs(ret.rangeRateMps+speed*Math.cos(ret.bearingDeg*RAD))<1.5;
  const prev=run.at(-1);
  if(!stationary||!side||(prev&&(prev.side!==side||ret.bearingDeg-prev.ret.bearingDeg>1.05||Math.abs(ret.rangeM-prev.ret.rangeM)>22))){
   if(run.length)groups.push(run);run=[];
  }
  if(stationary&&side)run.push({ret,side,x:ret.rangeM*Math.sin(ret.bearingDeg*RAD),z:ret.rangeM*Math.cos(ret.bearingDeg*RAD)});
 }
 if(run.length)groups.push(run);
 const exterior=new Set();
 for(const group of groups)for(const g of [group,group.slice(0,-1),group.slice(1)]){
  if(g.length<9)continue;
  const z=g.map(p=>p.z),x=g.map(p=>p.x),mz=z.reduce((a,b)=>a+b,0)/z.length,mx=x.reduce((a,b)=>a+b,0)/x.length;
  const spread=Math.max(...z)-Math.min(...z),den=z.reduce((a,b)=>a+(b-mz)**2,0);
  if(spread<25||!den)continue;
  const m=g.reduce((a,p)=>a+(p.z-mz)*(p.x-mx),0)/den;
  if(Math.abs(m)>.35||g.some(p=>Math.abs(p.x-mx-m*(p.z-mz))>.45))continue;
  for(const p of g)exterior.add(p.ret);
  // Far continuation of the same resolved surface can be narrower than
  // the normal image-fit gate. It remains caution, not a clear-road claim.
  for(const ret of returns){
   if(ret.rangeM<60||Math.abs(ret.rangeRateMps+speed*Math.cos(ret.bearingDeg*RAD))>=1.5)continue;
   const px=projectRadarFootprint(ret);if(!px)continue;
   const l=at(lane.left,lane.farLeft,px.y),r=at(lane.right,lane.farRight,px.y),w=r-l;
   if(w<5||(g[0].side<0?px.x>=l-w*.45:px.x<=r+w*.45))continue;
   const rz=ret.rangeM*Math.cos(ret.bearingDeg*RAD),rx=ret.rangeM*Math.sin(ret.bearingDeg*RAD);
   if(Math.min(...g.map(p=>Math.abs(p.ret.bearingDeg-ret.bearingDeg)))>3.05||rz>Math.max(...z)+35||rz<Math.min(...z))continue;
   // Integer-degree radar bins have a growing lateral uncertainty with
   // range. Include the half-bin error plus the fitted-surface residual,
   // capped at the existing maximum; never broaden the nearby fit itself.
   const continuationTolerance=Math.min(1.5,Math.max(.6,ret.rangeM*Math.sin(.5*RAD)+.45));
   if(Math.abs(rx-mx-m*(rz-mz))>continuationTolerance)continue;
   exterior.add(ret);
  }
 }
 return exterior;
}

// A lane-change request must reject nearby ambiguous returns, but a distant
// measured echo beyond the maneuver's closing envelope is not a current
// conflict. Preserve the regular cruise association and all timestamp gates.
export function associateLaneChangeConflict(radar,evidence,now,speed,{followingSeconds=1.8,finishCentering=false}={}){
 if(!Number.isFinite(speed)||speed<0)return {status:'unresolved',reason:'ego speed unavailable'};
 const horizon=ret=>Math.max(22,speed*1.45)+Math.max(0,-ret.rangeRateMps)*4.5;
 if(!radar)return {status:'unresolved',reason:'radar unavailable'};
 const relevant=(radar.returns??[]).filter(r=>!Number.isFinite(r.rangeM)||!Number.isFinite(r.rangeRateMps)||r.rangeM<=horizon(r));
 const result=associateForwardLead({...radar,returns:relevant},evidence,now,{maxUncertainRangeM:Infinity});
 if(result.status==='tracked'){
  const {rangeM,rangeRateMps}=result.lead,closing=Math.max(0,-rangeRateMps);
  if(rangeM>horizon(result.lead))return {...result,status:'clear'};
  // A confirmed moving car far enough ahead can be followed after changing
  // lanes. This does not admit ambiguous echoes, stopped traffic, or a
  // rapidly shrinking gap. Preserve the user's selected gap at entry.
  const followable=speed+rangeRateMps>3&&rangeM>=Math.max(30,6+followingSeconds*speed)&&rangeM-3*closing>=Math.max(18,6+1.2*speed)&&(closing<.1||rangeM/closing>=6);
  return {...result,status:followable?'followable':'occupied'};
 }
 if(result.status==='unresolved'&&result.reason==='in-lane return uncertain'){
  // An ambiguous *distant* return is not a clear target lane. Once crossing,
  // however, a camera-confirmed lane may be centered cautiously while cruise
  // decelerates, rather than relinquishing steering in the middle of a lane.
  // A nearby, fast-closing, malformed or stale return remains unresolved.
  const lane=evidence.lane, far=Math.max(lane.farLeft.y,lane.farRight.y),near=Math.min(lane.left.y,lane.right.y);
  const possible=[];let remoteExterior=false;
  const exterior=exteriorStationarySurfaces(relevant,lane,speed);
  for(const ret of relevant){
   if(!Number.isFinite(ret.rangeM)||!Number.isFinite(ret.rangeRateMps))return result;
   const px=projectRadarFootprint(ret);if(!px)continue;
   if(exterior.has(ret)){remoteExterior=true;continue;}
   const l=at(lane.left,lane.farLeft,px.y),r=at(lane.right,lane.farRight,px.y),w=r-l;
   if(px.y<far-10||px.y>near+2||w<12){
    if(Math.abs(ret.bearingDeg)>=3)continue;
    // A remote return well beyond the extrapolated outside boundary is
    // insufficient to certify safety, but can be handled as caution rather
    // than an immediate conflict during an already observed crossing.
    if(ret.rangeM>60&&w>=12&&(px.x<l-w*.25||px.x>r+w*.25)){remoteExterior=true;continue;}
    possible.push(ret);continue;
   }
   if(px.x>=l-w*.10&&px.x<=r+w*.10)possible.push(ret);
  }
  // An exterior-only return still means caution, not a certified gap.
  if((possible.length||remoteExterior)&&possible.every(ret=>{const closing=Math.max(0,-ret.rangeRateMps);return ret.rangeM>=Math.max(30,6+1.2*speed)&&ret.rangeM-2.5*closing>=Math.max(18,6+speed)&&(closing<.1||ret.rangeM/closing>=6);}))return {status:'caution',reason:'Distant unconfirmed return',time:radar.time};
  // A measured moving return just beyond the target boundary may overlap
  // its uncertainty margin. During an existing maneuver, require a wide
  // supported corridor, an independently resolved exterior surface, and
  // a six-second closing horizon plus a conservative braking reserve.
  // This is strong slowing, not a clear gap; interior, stopped, nearer,
  // or fast-closing returns still cause the usual handoff.
  if(remoteExterior&&possible.length&&possible.every(ret=>{
   const px=projectRadarFootprint(ret),l=at(lane.left,lane.farLeft,px.y),r=at(lane.right,lane.farRight,px.y),w=r-l,closing=Math.max(0,-ret.rangeRateMps);
   return px.y>=far-10&&px.y<=near+2&&w>=12&&(px.x<l||px.x>r)&&speed+ret.rangeRateMps>3&&ret.rangeM>=Math.max(35,6+1.5*speed)&&(closing<.1||ret.rangeM/closing>=6)&&ret.rangeM-closing*closing/5>=Math.max(18,6+speed);
  }))return {status:'caution',reason:'Distant closing echo',time:radar.time};
  // An unresolved echo well beyond the immediate crossing remains a
  // caution, never permission to initiate. Actively decelerate and check
  // fresh evidence each step; any closer or tracked conflict still blocks.
  const broadStationary=remoteExterior&&possible.length>=(finishCentering?2:3)&&Math.max(...possible.map(r=>r.rangeM))-Math.min(...possible.map(r=>r.rangeM))>=(finishCentering?5:10)&&possible.every(r=>Math.abs(r.rangeRateMps+speed*Math.cos(r.bearingDeg*RAD))<1.5);
  if(possible.length&&possible.every(ret=>{const closing=Math.max(0,-ret.rangeRateMps);return ret.rangeM>=Math.max(broadStationary?65:80,12+speed*.5+closing*closing/9)&&(closing<.1||ret.rangeM/closing>=(broadStationary?4:3.8));}))return {status:'caution',reason:'Distant closing echo',time:radar.time};
 }
 return result;
}
