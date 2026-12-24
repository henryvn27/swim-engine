// During an already authorized simulated lane change, recover a missing
// target boundary using synchronized independent forward camera pixels.
// The prior is only a track association gate; it never supplies paint.
import {AP2_MAIN,AP2_WIDE,AP2_NARROW,createWideRectifier,pixelGround,groundPixel} from './vision-ap2-fusion.js';
import {trackTargetLane} from './vision-ap1-adjacent-lanes.js';
import {measuredLanePose,measuredLaneWidth} from './vision-ap1-lane-change.js';
export function createAP3TargetTracker(){
 const cameras=[['front-wide',AP2_WIDE],['front-narrow',AP2_NARROW]].map(([id,optics])=>({id,optics,rectify:createWideRectifier(AP2_MAIN,optics)}));
 return ({bundle,primary,prior,lastFullTime,now})=>{
  const invalidPose=!!primary?.available&&!measuredLanePose(primary);
  if(primary?.available&&!primary.partial&&!invalidPose)return primary;
  if(!bundle||!Number.isFinite(now)||!Number.isFinite(bundle.time)||now-bundle.time<0||now-bundle.time>.25||!Number.isFinite(lastFullTime)||bundle.time-lastFullTime<0||bundle.time-lastFullTime>.75)return primary;
  const old=measuredLanePose(prior);if(!old)return primary;
  const alternatives=[];
  for(const {id,optics,rectify} of bundle.time-lastFullTime<=.5?cameras:[]){
   const raw=bundle.frames?.find(f=>f.id===id),frame=rectify(raw);if(!frame)continue;
   const target=trackTargetLane(frame,prior,{allowInnerGap:false}),pose=measuredLanePose(target),width=measuredLaneWidth(target);
   // An active crossing has already passed the stricter admission width.
   // A slight perspective estimation deviation is acceptable only for a
   // fully sampled corridor still consistent with the prior target.
   if(!pose||target.confidence<.40||!width||Math.min(width.near,width.far)<3.30||Math.max(width.near,width.far)>4.50||Math.abs(width.near-width.far)>.38||Math.abs(pose.offset-old.offset)>.5||Math.abs(pose.heading-old.heading)>.10)continue;
   const source=points=>points.map(p=>{const g=pixelGround(p,AP2_MAIN);return g&&groundPixel(g,optics);}).filter(p=>p&&p.x>=0&&p.x<320&&p.y>=0&&p.y<180);
   alternatives.push({target,pose,id,samples:{inner:source(target.inner.samples),outer:source(target.outer.samples)}});
  }
  if(!alternatives.length){
   // During a signaled crossing the shared dashed line can be confused
   // with rain or road glare. Never select between competing inner tracks.
   // Only continue the existing short outside-only mode if a second
   // physical camera independently sees the very same outside stripe.
   const normalGap=primary?.partial==='inner'&&!invalidPose;
   if(!invalidPose&&!normalGap&&primary?.reason!=='Inner: Competing target marking tracks are ambiguous'||bundle.time-lastFullTime>(normalGap ? .75 : .35))return primary;
   const main=bundle.frames?.find(f=>f.id==='front-main');
   const mainOuter=primary?.partial==='inner'&&!invalidPose?primary:trackTargetLane(main,prior,{allowInnerGap:true,allowInnerAmbiguity:true,preferObservedOuter:invalidPose}),mainPose=measuredLanePose(mainOuter);
   // When the inner paint is ambiguous, the previous FULL measured lane
   // can be a low-confidence estimate despite a very crisp current outside
   // stripe. Compare both cameras' actual outside supports, not their
   // competing inner fits. Never promote whole-lane confidence.
   const w=measuredLaneWidth(prior),lowPrior=mainOuter.confidence<.4&&primary?.reason==='Inner: Competing target marking tracks are ambiguous'&&prior.confidence>=.30&&bundle.time-lastFullTime<=.15&&w&&Math.min(w.near,w.far)>=3.3&&Math.max(w.near,w.far)<=4.1&&Math.abs(w.near-w.far)<=.35&&mainOuter.observedOuterConfidence>=.60;
   if(!mainOuter.partial||!mainPose||mainOuter.confidence<.4&&!lowPrior||Math.abs(mainPose.offset-old.offset)>.5||Math.abs(mainPose.heading-old.heading)>.10)return primary;
   const at=(l,y)=>l.far.x+(l.near.x-l.far.x)*(y-l.far.y)/(l.near.y-l.far.y);
   for(const {id,optics,rectify} of cameras){
    const frame=rectify(bundle.frames?.find(f=>f.id===id));if(!frame)continue;
    const other=trackTargetLane(frame,prior,{allowInnerGap:true,allowInnerAmbiguity:true,preferObservedOuter:invalidPose||!!lowPrior}),otherPose=measuredLanePose(other);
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
