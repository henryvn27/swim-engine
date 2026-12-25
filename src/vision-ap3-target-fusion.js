// During an already authorized simulated lane change, recover a missing
// target boundary using synchronized independent forward camera pixels.
// The prior is only a track association gate; it never supplies paint.
import {AP2_MAIN,AP2_WIDE,AP2_NARROW,createWideRectifier,pixelGround,groundPixel} from './vision-ap2-fusion.js';
import {recoverParallelPaint,recoverSparseInnerPaint,recoverFiniteHorizonSupport} from './vision-ap3-parallel-paint.js';
import {compactGroundLane} from './vision-ap3-compact-lane.js';
import {trackTargetLane,pixelsByRow} from './vision-ap1-adjacent-lanes.js';
import {measuredLanePose,measuredLaneWidth} from './vision-ap1-lane-change.js';
// Native narrower/wider optics retain pixels lost in a rectified image.
// Use them only after matching the native outside stripe to independently
// measured current main-camera paint, then fit actual projected inner
// samples together with that main outside support.
function nativeCrossingPair(raw,optics,id,prior,main){
 if(!raw||!main?.partial||!(main.observedOuterConfidence>=.60))return null;
 const projected={...prior};
 for(const key of ['inner','outer']){
  const line=prior[key],a=pixelGround(line.far,AP2_MAIN),b=pixelGround(line.near,AP2_MAIN);
  if(!a||!b)return null;const far=groundPixel(a,optics),near=groundPixel(b,optics);
  if(!far||!near||![far.x,far.y,near.x,near.y].every(Number.isFinite))return null;
  projected[key]={far,near};
 }
 const native=trackTargetLane(raw,projected,{allowInnerGap:false,suppressRainStreaks:true});
 if(!native.available||native.confidence<.60)return null;
 const outer=main.outer,near=pixelGround(outer.near,AP2_MAIN),far=pixelGround(outer.far,AP2_MAIN);
 if(!near||!far||far.z-near.z<10)return null;
 const m=(far.x-near.x)/(far.z-near.z),line=z=>near.x+m*(z-near.z);
 const matches=native.outer.samples.map(p=>pixelGround(p,optics)).filter(p=>p&&p.z>=near.z&&p.z<=far.z);
 if(matches.length<10||Math.max(...matches.map(p=>p.z))-Math.min(...matches.map(p=>p.z))<8||matches.some(p=>Math.abs(p.x-line(p.z))>.20))return null;
 const q=native.inner.samples.map(p=>pixelGround(p,optics)).filter(Boolean).map(g=>groundPixel(g,AP2_MAIN)).filter(p=>p&&p.x>=0&&p.x<320&&p.y>=0&&p.y<180).sort((a,b)=>a.y-b.y);
 if(q.length<12)return null;
 const x=q.reduce((a,p)=>a+p.x,0)/q.length,y=q.reduce((a,p)=>a+p.y,0)/q.length,den=q.reduce((a,p)=>a+(p.y-y)**2,0);
 if(!den)return null;const slope=q.reduce((a,p)=>a+(p.y-y)*(p.x-x),0)/den,at=v=>x+slope*(v-y);
 const target={available:true,confidence:Math.min(native.confidence,main.observedOuterConfidence),inner:{far:{x:at(q[0].y),y:q[0].y},near:{x:at(q.at(-1).y),y:q.at(-1).y},samples:q},outer,compactOverlap:true,sensorId:id,sourceSamples:{inner:native.inner.samples,outer:native.outer.samples}};
 const result=compactGroundLane(target),old=measuredLanePose(prior);
 return result&&old&&Math.abs(result.pose.offset-old.offset)<=.5&&Math.abs(result.pose.heading-old.heading)<=.10?target:null;
}
// An inferred/short inner stripe cannot supply a reliable heading prior.
// In that case only, compare the actual prior outside paint with the
// independently reconstructed outside lane on overlapping measured depth.
function recoveredAgrees(recovered,prior){
 const old=measuredLanePose(prior),pose=measuredLanePose(recovered);
 if(!old||!pose||Math.abs(pose.offset-old.offset)>.5)return false;
 if(Math.abs(pose.heading-old.heading)<=.10)return true;
 if(!recovered?.nativeExtended||!prior?.partial&&measuredLaneWidth(prior))return false;
 const fit=line=>{
  if(!Array.isArray(line?.samples)||line.samples.length<15)return null;
  const a=pixelGround(line.near,AP2_MAIN),b=pixelGround(line.far,AP2_MAIN);
  if(!a||!b||b.z-a.z<8)return null;
  const slope=(b.x-a.x)/(b.z-a.z),at=z=>a.x+slope*(z-a.z);
  return {a,b,slope,at};
 };
 const a=fit(prior.outer),b=fit(recovered.outer);if(!a||!b||Math.abs(a.slope-b.slope)>.025)return false;
 const lo=Math.max(a.a.z,b.a.z),hi=Math.min(a.b.z,b.b.z);
 return hi-lo>=8&&[lo,hi].every(z=>Math.abs(a.at(z)-b.at(z))<=.22);
}
// A newly ambiguous inner stripe need not invalidate a crisp outside stripe
// already being tracked through a short, measured crossing gap. Associate
// actual native narrow pixels with the current and previous observed outside
// only; the missing inner stays estimated, and is never used as measured
// width. No new crossing or completed maneuver is authorized by this result.
function corroborateAmbiguousOutside(bundle,main,prior){
 if(prior?.partial!=='inner'||main?.partial!=='inner'||!(prior.observedOuterConfidence>=.60)||!(main.observedOuterConfidence>=.60))return null;
 const before=measuredLanePose(prior),now=measuredLanePose(main);
 if(!before||!now||Math.abs(now.offset-before.offset)>.5||Math.abs(now.heading-before.heading)>.10)return null;
 const fit=points=>{
  if(points.length<15)return null;
  const z=points.reduce((a,p)=>a+p.z,0)/points.length,x=points.reduce((a,p)=>a+p.x,0)/points.length,den=points.reduce((a,p)=>a+(p.z-z)**2,0);
  if(!den)return null;
  const slope=points.reduce((a,p)=>a+(p.z-z)*(p.x-x),0)/den,at=d=>x+slope*(d-z),lo=Math.min(...points.map(p=>p.z)),hi=Math.max(...points.map(p=>p.z));
  return hi-lo>=8&&Math.abs(slope)<=.25&&points.every(p=>Math.abs(p.x-at(p.z))<=.12)?{lo,hi,slope,at}:null;
 };
 const observed=mark=>{const p=mark?.samples?.map(v=>pixelGround(v,AP2_MAIN));return p&&p.every(Boolean)?fit(p):null;};
 const a=observed(prior.outer),b=observed(main.outer);
 const agree=(x,y,bound)=>{if(!x||!y||Math.abs(x.slope-y.slope)>.025)return false;const lo=Math.max(x.lo,y.lo),hi=Math.min(x.hi,y.hi);return hi-lo>=8&&[lo,hi].every(z=>Math.abs(x.at(z)-y.at(z))<=bound);};
 if(!agree(a,b,.22))return null;
 const narrow=bundle.frames?.find(f=>f.id==='front-narrow');
 if(narrow?.width!==320||narrow.height!==180||narrow.rgba?.length!==320*180*4)return null;
 const points=pixelsByRow(narrow,true,true).rows.flatMap(r=>r.hits).filter(p=>p.color==='white').map(p=>({p,g:pixelGround(p,AP2_NARROW)})).filter(v=>v.g&&v.g.z>=b.lo&&v.g.z<=b.hi&&Math.abs(v.g.x-b.at(v.g.z))<=.12);
 if(!agree(b,fit(points.map(v=>v.g)),.12))return null;
 return {...main,confidence:Math.min(main.confidence,prior.confidence),corroboratingId:'front-narrow',sourceSamples:{inner:[],outer:points.map(v=>v.p)}};
}
export function createAP3TargetTracker(){
 const cameras=[['front-wide',AP2_WIDE],['front-narrow',AP2_NARROW]].map(([id,optics])=>({id,optics,rectify:createWideRectifier(AP2_MAIN,optics)}));
 return ({bundle,primary,prior,lastFullTime,now})=>{
  const invalidPose=!!primary?.available&&!measuredLanePose(primary);
  if(primary?.available&&!primary.partial&&!invalidPose){
   const w=measuredLaneWidth(primary);
   if(w&&primary.inner?.samples?.length>=6&&primary.inner.samples.length<10&&bundle&&Number.isFinite(bundle.time)&&Number.isFinite(now)&&now>=bundle.time&&now-bundle.time<=.25&&Number.isFinite(lastFullTime)&&bundle.time>=lastFullTime&&bundle.time-lastFullTime<=.75){const recovered=recoverSparseInnerPaint(bundle,primary);if(recoveredAgrees(recovered,prior))return recovered;
    const finite=recoverFiniteHorizonSupport(bundle,primary,prior);if(recoveredAgrees(finite,prior))return finite;
   }
   // A real short common dash may already yield a pose but not a full
   // measured width. Preserve its compact observed geometry for crossing
   // radar association; compact targets cannot initiate or finish a merge.
   if(!w&&bundle&&Number.isFinite(bundle.time)&&Number.isFinite(now)&&now>=bundle.time&&now-bundle.time<=.25&&Number.isFinite(lastFullTime)&&bundle.time>=lastFullTime&&bundle.time-lastFullTime<=.75&&compactGroundLane(primary))return {...primary,compactOverlap:true};
   const n=pixelGround(primary.outer.near,AP2_MAIN),f=pixelGround(primary.outer.far,AP2_MAIN),shortUnmeasured=!w&&n&&f&&f.z-n.z>=10&&f.z-n.z<15,suspect=shortUnmeasured||w&&(Math.min(w.near,w.far)<3.30||Math.abs(w.near-w.far)>.38);
   if(suspect&&bundle&&Number.isFinite(bundle.time)&&Number.isFinite(now)&&now>=bundle.time&&now-bundle.time<=.25&&Number.isFinite(lastFullTime)&&bundle.time>=lastFullTime&&bundle.time-lastFullTime<=.75){
    const recovered=recoverParallelPaint(bundle,primary,prior);
    if(recoveredAgrees(recovered,prior))return recovered;
   }
   return primary;
  }
  if(!bundle||!Number.isFinite(now)||!Number.isFinite(bundle.time)||now-bundle.time<0||now-bundle.time>.25||!Number.isFinite(lastFullTime)||bundle.time-lastFullTime<0||bundle.time-lastFullTime>.75)return primary;
  const old=measuredLanePose(prior);if(!old)return primary;
  if(invalidPose&&!primary.partial&&compactGroundLane(primary))return {...primary,compactOverlap:true};
  if(primary?.partial==='inner'){const recovered=recoverParallelPaint(bundle,primary,prior);if(recoveredAgrees(recovered,prior))return recovered;}
  const alternatives=[];
  for(const {id,optics,rectify} of bundle.time-lastFullTime<=.5?cameras:[]){
   const raw=bundle.frames?.find(f=>f.id===id),frame=rectify(raw);if(!frame)continue;
   const target=trackTargetLane(frame,prior,{allowInnerGap:false,suppressRainStreaks:true}),pose=measuredLanePose(target),width=measuredLaneWidth(target);
   // An active crossing has already passed the stricter admission width.
   // A slight perspective estimation deviation is acceptable only for a
   // fully sampled corridor still consistent with the prior target.
   if(!pose||target.confidence<.40||!width||Math.min(width.near,width.far)<3.30||Math.max(width.near,width.far)>4.50||Math.abs(width.near-width.far)>.38||Math.abs(pose.offset-old.offset)>.5||Math.abs(pose.heading-old.heading)>.10)continue;
   const source=points=>points.map(p=>{const g=pixelGround(p,AP2_MAIN);return g&&groundPixel(g,optics);}).filter(p=>p&&p.x>=0&&p.x<320&&p.y>=0&&p.y<180);
   alternatives.push({target,pose,id,samples:{inner:source(target.inner.samples),outer:source(target.outer.samples)}});
  }
  if(!alternatives.length){
   if(primary?.partial==='inner'&&bundle.time-lastFullTime<=.75){
    const native=cameras.map(({id,optics})=>nativeCrossingPair(bundle.frames?.find(f=>f.id===id),optics,id,prior,primary)).filter(Boolean);
    if(native.length===1)return native[0];
    if(native.length===2){
     const a=measuredLanePose(native[0]),b=measuredLanePose(native[1]);
     if(Math.abs(a.offset-b.offset)<=.25&&Math.abs(a.heading-b.heading)<=.04)return native.sort((a,b)=>b.confidence-a.confidence)[0];
    }
   }
   // During a signaled crossing the shared dashed line can be confused
   // with rain or road glare. Never select between competing inner tracks.
   // Only continue the existing short outside-only mode if a second
   // physical camera independently sees the very same outside stripe.
   const normalGap=primary?.partial==='inner'&&!invalidPose;
   if(!invalidPose&&!normalGap&&primary?.reason!=='Inner: Competing target marking tracks are ambiguous'||bundle.time-lastFullTime>(normalGap ? .75 : .35))return primary;
   const main=bundle.frames?.find(f=>f.id==='front-main');
   const mainOuter=primary?.partial==='inner'&&!invalidPose?primary:trackTargetLane(main,prior,{allowInnerGap:true,suppressRainStreaks:true,allowInnerAmbiguity:true,preferObservedOuter:invalidPose}),mainPose=measuredLanePose(mainOuter);
   // When the inner paint is ambiguous, the previous FULL measured lane
   // can be a low-confidence estimate despite a very crisp current outside
   // stripe. Compare both cameras' actual outside supports, not their
   // competing inner fits. Never promote whole-lane confidence.
   if(primary?.reason==='Inner: Competing target marking tracks are ambiguous'&&bundle.time-lastFullTime<=.35){const supported=corroborateAmbiguousOutside(bundle,mainOuter,prior);if(supported)return supported;}
   const w=measuredLaneWidth(prior),lowPrior=mainOuter.confidence<.4&&primary?.reason==='Inner: Competing target marking tracks are ambiguous'&&prior.confidence>=.30&&bundle.time-lastFullTime<=.15&&w&&Math.min(w.near,w.far)>=3.3&&Math.max(w.near,w.far)<=4.1&&Math.abs(w.near-w.far)<=.35&&mainOuter.observedOuterConfidence>=.60;
   if(!mainOuter.partial||!mainPose||mainOuter.confidence<.4&&!lowPrior||Math.abs(mainPose.offset-old.offset)>.5||Math.abs(mainPose.heading-old.heading)>.10)return primary;
   const at=(l,y)=>l.far.x+(l.near.x-l.far.x)*(y-l.far.y)/(l.near.y-l.far.y);
   for(const {id,optics,rectify} of cameras){
    const frame=rectify(bundle.frames?.find(f=>f.id===id));if(!frame)continue;
    const other=trackTargetLane(frame,prior,{allowInnerGap:true,suppressRainStreaks:true,allowInnerAmbiguity:true,preferObservedOuter:invalidPose||!!lowPrior}),otherPose=measuredLanePose(other);
    if(!otherPose||other.confidence<.4&&!(lowPrior&&other.observedOuterConfidence>=.55)||Math.abs(mainPose.offset-otherPose.offset)>.3||Math.abs(mainPose.heading-otherPose.heading)>.06)continue;
    const l=mainOuter.outer,r=other.outer,lo=Math.max(l.far.y,r.far.y),hi=Math.min(l.near.y,r.near.y);if(hi-lo<12||[lo,hi].some(y=>Math.abs(at(l,y)-at(r,y))>5))continue;
    const outer=other.outer.samples.map(p=>{const g=pixelGround(p,AP2_MAIN);return g&&groundPixel(g,optics);}).filter(p=>p&&p.x>=0&&p.x<320&&p.y>=0&&p.y<180);
    return {...mainOuter,corroboratingId:id,sourceSamples:{inner:[],outer}};
   }
   return primary;
  }
  if(alternatives.length===2&&(Math.abs(alternatives[0].pose.offset-alternatives[1].pose.offset)>.4||Math.abs(alternatives[0].pose.heading-alternatives[1].pose.heading)>.07))return primary;
  const selected=alternatives.sort((a,b)=>b.target.confidence-a.target.confidence)[0];
  return {...selected.target,sensorId:selected.id,sourceSamples:selected.samples};
 };
}
