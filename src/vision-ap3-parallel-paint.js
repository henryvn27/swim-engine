// AP3-only synchronized RGB association. A drifting inner fit can attach
// itself to a glint in a dashed gap. Search for actually observed white
// paint within a plausible metric lane-width band relative to independently
// visible outer paint. Require evidence from both physical cameras; output
// only observed pixel samples, never a fabricated missing marking.
import {AP2_MAIN,AP2_NARROW,pixelGround,groundPixel} from './vision-ap2-fusion.js';
import {pixelsByRow} from './vision-ap1-adjacent-lanes.js';
import {compactGroundLane} from './vision-ap3-compact-lane.js';
import {measuredLaneWidth,measuredLanePose} from './vision-ap1-lane-change.js';
const at=(l,y)=>l.far.x+(l.near.x-l.far.x)*(y-l.far.y)/(l.near.y-l.far.y);
const fit=q=>{const y=q.reduce((a,p)=>a+p.y,0)/q.length,x=q.reduce((a,p)=>a+p.x,0)/q.length,den=q.reduce((a,p)=>a+(p.y-y)**2,0);if(!den)return null;const m=q.reduce((a,p)=>a+(p.y-y)*(p.x-x),0)/den,c=x-m*y;return {far:{x:m*q[0].y+c,y:q[0].y},near:{x:m*q.at(-1).y+c,y:q.at(-1).y},samples:q};};
const median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
export function recoverParallelPaint(bundle,primary,prior){
 if(!primary?.available||primary.partial&&primary.partial!=='inner'||!primary.outer?.samples||!prior?.inner||!prior?.outer)return null;
 const main=bundle.frames?.find(f=>f.id==='front-main'),narrow=bundle.frames?.find(f=>f.id==='front-narrow');
 if(!main||!narrow||[main,narrow].some(f=>f.width!==320||f.height!==180||f.rgba?.length!==320*180*4))return null;
 const outer=primary.outer,n=pixelGround(outer.near,AP2_MAIN),f=pixelGround(outer.far,AP2_MAIN);
 if(!n||!f||n.z>10||f.z-n.z<10)return null;
 const slope=(f.x-n.x)/(f.z-n.z),line=z=>n.x+slope*(z-n.z),sign=Math.sign(at(prior.outer,110)-at(prior.inner,110));
 if(!sign||Math.abs(slope)>.25||outer.samples.length<15||outer.samples.some(p=>{const g=pixelGround(p,AP2_MAIN);return !g||Math.abs(g.x-line(g.z))>.15;}))return null;
 const hits=(raw,optics,maxDepth=f.z)=>pixelsByRow(raw,true,true).rows.flatMap(r=>r.hits).filter(p=>p.color==='white').map(p=>({p,g:pixelGround(p,optics)})).filter(v=>v.g&&v.g.z>=n.z-3&&v.g.z<=maxDepth).map(v=>({...v,w:sign*(line(v.g.z)-v.g.x)}));
 if(f.z-n.z<15)return recoverObservedExtension(hits(main,AP2_MAIN,40),hits(narrow,AP2_NARROW,40),n,f,sign);
 const a=hits(main,AP2_MAIN),b=hits(narrow,AP2_NARROW),near=a.filter(v=>v.w>=3.35&&v.w<=4.2),far=b.filter(v=>v.g.z>=n.z&&v.w>=3.35&&v.w<=4.2),narrowOuter=b.filter(v=>v.g.z>=n.z&&Math.abs(v.w)<.15);
 if(narrowOuter.length<12||Math.max(...narrowOuter.map(v=>v.g.z))-Math.min(...narrowOuter.map(v=>v.g.z))<8)return null;
 if(near.length<12||far.length<7){
  // Native narrow optics can resolve more of the very same shared dash
  // than the main camera. The strong/secondary sample budget is symmetric
  // only for this independently depth-aligned active-crossing recovery:
  // require the existing 12+7 distinct-row minimum, actual cross-camera
  // depth correspondences, and all original metric fit/conflict checks.
  if(primary.partial!=='inner'||!(primary.observedOuterConfidence>=.60))return null;
  const rows=points=>new Set(points.map(v=>v.p.y)).size;
  if(rows(near)<7||rows(far)<12||near.length+far.length<19)return null;
  const matched=(a,b)=>a.filter(v=>b.some(p=>Math.abs(v.g.z-p.g.z)<=2));
  const mn=matched(near,far),mf=matched(far,near),span=points=>Math.max(...points.map(v=>v.g.z))-Math.min(...points.map(v=>v.g.z));
  if(rows(mn)<4||rows(mf)<4||span(mn)<4||span(mf)<4)return null;
  const balanced=recoverDepthAlignedPaint(near,far,narrowOuter,outer,n,f,sign);
  if(balanced)return balanced;
  const shared=trimIsolatedNearGlare(near,far,main);
  const trimmed=shared&&recoverDepthAlignedPaint(shared,far,narrowOuter,outer,n,f,sign);
  return trimmed?{...trimmed,nearGlareTrimmed:true}:null;
 }
 // Association uses measured widths, not an assumed lane-center position.
 // Refuse inconsistent or competing clusters across the two native cameras.
 const am=median(near.map(v=>v.w)),bm=median(far.map(v=>v.w));
 if(Math.abs(am-bm)>.18||near.some(v=>Math.abs(v.w-am)>.20)||far.some(v=>Math.abs(v.w-bm)>.20)){
  return primary.partial==='inner'&&primary.observedOuterConfidence>=.60?recoverDepthAlignedPaint(near,far,narrowOuter,outer,n,f,sign):null;
 }
 const combined=[...near.map(v=>v.p),...far.map(v=>groundPixel(v.g,AP2_MAIN))].filter(p=>p&&p.x>=0&&p.x<320&&p.y>=0&&p.y<180).sort((a,b)=>a.y-b.y);
 if(combined.length<19||combined.at(-1).y-combined[0].y<18)return null;
 const inner=fit(combined);if(!inner)return null;
 const confidence=Math.min(.90,1-Math.max(...near.map(v=>Math.abs(v.w-am)),...far.map(v=>Math.abs(v.w-bm)),Math.abs(am-bm))/.5);
 const target={available:true,confidence,inner,outer,compactOverlap:true,sensorId:'front-narrow',sourceSamples:{inner:far.map(v=>v.p),outer:narrowOuter.map(v=>v.p)},mainSamples:{inner:near.map(v=>v.p),outer:outer.samples}};
 if(compactGroundLane(target))return target;
 // During a longer observed dash, use both cameras' real farther samples
 // rather than a prior extrapolation. This is separate from short compact
 // overlap: both marked edges must have near/mid-depth support and their
 // additional observed points must independently agree on the road.
 if(primary.partial!=='inner'||primary.observedOuterConfidence<.60)return null;
 const cap=Math.min(45,f.z+20),ea=hits(main,AP2_MAIN,cap),eb=hits(narrow,AP2_NARROW,cap);
 const innerHits=vs=>vs.filter(v=>v.w>=3.35&&v.w<=4.2);
 const outerHits=vs=>vs.filter(v=>v.g.z>=n.z&&Math.abs(v.w)<.15);
 const ai=innerHits(ea),bi=innerHits(eb),ao=outerHits(ea),bo=outerHits(eb);
 const depth=v=>Math.max(...v.map(p=>p.g.z));
 if(ai.length<14||bi.length<14||ao.length<18||bo.length<18||
    [ai,bi,ao,bo].some(v=>depth(v)<f.z+8)||
    ai.some(v=>Math.abs(v.w-am)>.32)||bi.some(v=>Math.abs(v.w-bm)>.32))return null;
 const combine=(a,b)=>[...a.map(v=>v.p),...b.map(v=>groundPixel(v.g,AP2_MAIN))].filter(p=>p&&p.x>=0&&p.x<320&&p.y>=0&&p.y<180).sort((a,b)=>a.y-b.y);
 const i=fit(combine(ai,bi)),o=fit(combine(ao,bo));
 if(!i||!o)return null;
 const consistent=m=>{
  const a=pixelGround(m.near,AP2_MAIN),b=pixelGround(m.far,AP2_MAIN);
  if(!a||!b||b.z-a.z<12)return false;
  const slope=(b.x-a.x)/(b.z-a.z);
  return Math.abs(slope)<=.25&&m.samples.every(p=>{const g=pixelGround(p,AP2_MAIN);return g&&Math.abs(g.x-a.x-slope*(g.z-a.z))<=.20;});
 };
 if(!consistent(i)||!consistent(o))return null;
 const result={available:true,confidence,inner:i,outer:o,sensorId:'front-narrow',sourceSamples:{inner:bi.map(v=>v.p),outer:bo.map(v=>v.p)},mainSamples:{inner:ai.map(v=>v.p),outer:ao.map(v=>v.p)}};
 const width=measuredLaneWidth(result),pose=measuredLanePose(result),old=measuredLanePose(prior);
 return width&&Math.min(width.near,width.far)>=3.45&&Math.max(width.near,width.far)<=4.2&&Math.abs(width.near-width.far)<=.25&&pose&&old&&Math.abs(pose.offset-old.offset)<=.5&&Math.abs(pose.heading-old.heading)<=.10?result:null;
}


// Native cameras may observe different lengths of staggered dashed paint.
// Compare their real metric fits at the SAME depth rather than rejecting a
// genuinely changing measured width by comparing independent width medians.
// Both observed inner tracks and the native outside must agree; no prior
// samples or unobserved boundaries enter the output.
const depthFit=(points,minSpan=8)=>{
  const z=points.reduce((a,v)=>a+v.g.z,0)/points.length,x=points.reduce((a,v)=>a+v.g.x,0)/points.length,den=points.reduce((a,v)=>a+(v.g.z-z)**2,0);
  if(!den)return null;
  const slope=points.reduce((a,v)=>a+(v.g.z-z)*(v.g.x-x),0)/den,at=d=>x+slope*(d-z),lo=Math.min(...points.map(v=>v.g.z)),hi=Math.max(...points.map(v=>v.g.z)),error=Math.max(...points.map(v=>Math.abs(v.g.x-at(v.g.z))));
  return Math.abs(slope)<=.25&&error<=.12&&hi-lo>=minSpan?{at,slope,lo,hi,error}:null;
 };
// A sparse FULL crossing target may contain exactly one observed far pixel
// above the calibrated metric horizon. Keep only the finite measured
// outside samples, not a projection of the impossible far endpoint.
// Require fresh native optical corroboration of both stripes before reuse
// of existing compact parallel-paint recovery. No inferred far extension.
export function recoverFiniteHorizonSupport(bundle,primary,prior){
 const outer=primary?.outer,inner=primary?.inner,valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<320&&p.y>=0&&p.y<180;
 if(!primary?.available||primary.partial||!measuredLaneWidth(primary)||!Array.isArray(inner?.samples)||inner.samples.length<6||inner.samples.length>=10||!Array.isArray(outer?.samples)||!valid(outer.near)||!valid(outer.far)||!outer.samples.every(valid)||!inner.samples.every(valid)||!valid(inner.near)||!valid(inner.far)||pixelGround(outer.far,AP2_MAIN)||!pixelGround(outer.near,AP2_MAIN))return null;
 const main=bundle.frames?.find(f=>f.id==='front-main'),narrow=bundle.frames?.find(f=>f.id==='front-narrow');
 if(!main||!narrow||[main,narrow].some(f=>f.width!==320||f.height!==180||f.rgba?.length!==320*180*4))return null;
 const white=frame=>pixelsByRow(frame,true,true).rows.flatMap(r=>r.hits).filter(p=>p.color==='white');
 const mh=white(main),nh=white(narrow),observed=p=>mh.some(v=>v.x===p.x&&v.y===p.y);
 if(!outer.samples.every(observed)||!inner.samples.every(observed))return null;
 const q=outer.samples.map(p=>({p,g:pixelGround(p,AP2_MAIN)})),invalid=q.filter(v=>!v.g),finite=q.filter(v=>v.g),rows=points=>new Set(points.map(v=>v.p.y)).size;
 if(invalid.length!==1||invalid[0].p.y!==outer.far.y||Math.abs(invalid[0].p.x-outer.far.x)>1||finite.some(v=>v.p.y<=outer.far.y||v.p.y>outer.near.y)||rows(finite)<15||!finite.some(v=>v.p.y===outer.near.y&&Math.abs(v.p.x-outer.near.x)<=1))return null;
 const fit=depthFit(finite,10);if(!fit||fit.lo>10)return null;
 const near=groundPixel({x:fit.at(fit.lo),z:fit.lo},AP2_MAIN),far=groundPixel({x:fit.at(fit.hi),z:fit.hi},AP2_MAIN);
 if(!valid(near)||!valid(far))return null;
 const clipped={...primary,outer:{...outer,near,far,samples:finite.map(v=>v.p)}};
 const result=recoverParallelPaint(bundle,clipped,prior);
 if(!result?.compactOverlap||result.outer!==clipped.outer||!Array.isArray(result.mainSamples?.inner)||!Array.isArray(result.sourceSamples?.inner)||!Array.isArray(result.sourceSamples?.outer))return null;
 // The preexisting compact recovery allows shorter real dashes. Apply its
 // strict native sparse-fit minimum 12+12 rows and 4m shared depth, and
 // independently certify the measured outer stripe. Never extrapolate a
 // narrow near hit or a discarded horizon sample.
 const project=(samples,optics)=>samples.map(p=>({p,g:pixelGround(p,optics)}));
 const a=project(result.mainSamples.inner,AP2_MAIN),b=project(result.sourceSamples.inner,AP2_NARROW),o=project(result.sourceSamples.outer,AP2_NARROW);
 if([a,b,o].some(v=>v.some(p=>!p.g)||rows(v)<12))return null;
 if(!result.sourceSamples.inner.concat(result.sourceSamples.outer).every(p=>nh.some(v=>v.x===p.x&&v.y===p.y)))return null;
 const x=depthFit(a,4),y=depthFit(b,4),z=depthFit(o);
 const agree=(u,v,span)=>{if(!u||!v||Math.abs(u.slope-v.slope)>.025)return false;const lo=Math.max(u.lo,v.lo),hi=Math.min(u.hi,v.hi);return hi-lo>=span&&[lo,hi].every(d=>Math.abs(u.at(d)-v.at(d))<=.12);};
 if(!agree(x,y,4)||!agree(fit,z,8))return null;
 const width=measuredLaneWidth(result),pose=measuredLanePose(result);
 if(!width||!pose||Math.min(width.near,width.far)<3.45||Math.max(width.near,width.far)>4.2||Math.abs(width.near-width.far)>.25)return null;
 return {...result,finiteHorizonSupport:true};
}
// A single close pixel outside the independently observed shared-depth
// interval may be a specular response rather than a stripe. Keep only
// actual shared support if both metric fits independently agree and its
// local broad warm reflection is visible in the original main image.
// Never judge that near pixel from an extrapolated narrow image.
function trimIsolatedNearGlare(main,narrow,frame){
 const n=depthFit(narrow);if(!n)return null;
 const shared=main.filter(v=>v.g.z>=n.lo&&v.g.z<=n.hi),rows=a=>new Set(a.map(v=>v.p.y)).size;
 if(rows(shared)<7||rows(narrow)<12||shared.length+narrow.length<19)return null;
 const m=depthFit(shared);if(!m||Math.abs(m.slope-n.slope)>.025)return null;
 const lo=Math.max(m.lo,n.lo),hi=Math.min(m.hi,n.hi);
 if(hi-lo<8||[lo,hi].some(z=>Math.abs(m.at(z)-n.at(z))>.12))return null;
 // Require actual nearby depth correspondences, not just two overlapping
 // extrapolated intervals. These use the same sample budget as the balanced
 // branch and must remain supported after selecting the shared region.
 const matched=(a,b)=>a.filter(v=>b.some(p=>Math.abs(v.g.z-p.g.z)<=2));
 const span=a=>Math.max(...a.map(v=>v.g.z))-Math.min(...a.map(v=>v.g.z));
 const a=matched(shared,narrow),b=matched(narrow,shared);
 if(rows(a)<4||rows(b)<4||span(a)<4||span(b)<4)return null;
 // A conflicting run, second outlier, or disagreement within shared
 // depth is ambiguous. The extrapolated MAIN fit here is only a veto on
 // other candidate pixels, not evidence or output for unseen near paint.
 const conflicts=main.filter(v=>Math.abs(v.g.x-m.at(v.g.z))>.12);
 if(conflicts.length!==1)return null;
 const e=conflicts[0];
 if(e.g.z>=lo-1||main.some(v=>v!==e&&Math.abs(v.p.y-e.p.y)<=8))return null;
 const x=Math.round(e.p.x),y=e.p.y,{width,height,rgba}=frame;
 if(x<14||x>=width-14||y<3||y>=height-3)return null;
 const rgb=(xx,yy)=>{const i=(yy*width+xx)*4;return [rgba[i],rgba[i+1],rgba[i+2]];};
 const lum=p=>.2126*p[0]+.7152*p[1]+.0722*p[2],warm=p=>p[0]-p[2],center=rgb(x,y);
 // The two seven-by-seven flanks distinguish a broad asymmetric bright
 // warm bloom from a narrow light-colored stripe surrounded by dark road.
 // Color alone is insufficient: require both spatial and metric isolation.
 const flank=sign=>{const pixels=[];for(let j=-3;j<=3;j++)for(let k=7;k<=13;k++)pixels.push(rgb(x+sign*k,y+j));
  return {lum:median(pixels.map(lum)),warm:median(pixels.map(warm)),bright:pixels.filter(p=>lum(p)>165).length/pixels.length};};
 const sides=[flank(-1),flank(1)].sort((a,b)=>a.lum-b.lum),[dark,bright]=sides;
 if(lum(center)<160||warm(center)<25||bright.lum<175||bright.lum-dark.lum<40||bright.warm<28||bright.warm-dark.warm<20||bright.bright<.90)return null;
 return shared;
}
function recoverDepthAlignedPaint(main,narrow,narrowOuter,outer,n,f,sign){
 const fit=depthFit;
 const a=fit(main),b=fit(narrow),no=fit(narrowOuter),slope=(f.x-n.x)/(f.z-n.z),outside=z=>n.x+slope*(z-n.z);
 if(!a||!b||!no||Math.abs(a.slope-b.slope)>.025||Math.abs(no.slope-slope)>.025)return null;
 const lo=Math.max(a.lo,b.lo,n.z),hi=Math.min(a.hi,b.hi,f.z),olo=Math.max(no.lo,n.z),ohi=Math.min(no.hi,f.z);
 if(hi-lo<8||ohi-olo<8||[lo,hi].some(z=>Math.abs(a.at(z)-b.at(z))>.12)||[olo,ohi].some(z=>Math.abs(no.at(z)-outside(z))>.12))return null;
 const all=[...main,...narrow],l=fit(all);if(!l||Math.abs(l.slope-slope)>.025)return null;
 const widths=[lo,hi].map(z=>sign*(outside(z)-l.at(z)));
 if(widths.some(w=>w<3.45||w>4.2)||Math.abs(widths[0]-widths[1])>.25)return null;
 const samples=all.map(v=>groundPixel(v.g,AP2_MAIN)).filter(p=>p&&p.x>=0&&p.x<320&&p.y>=0&&p.y<180).sort((a,b)=>a.y-b.y),near=groundPixel({x:l.at(l.lo),z:l.lo},AP2_MAIN),far=groundPixel({x:l.at(l.hi),z:l.hi},AP2_MAIN);
 if(!near||!far||samples.length<19)return null;
 const result={available:true,confidence:Math.min(.85,1-Math.max(a.error,b.error,l.error,no.error)/.5),inner:{near,far,samples},outer,sensorId:'front-narrow',depthAlignedNative:true,mainSamples:{inner:main.map(v=>v.p),outer:outer.samples},sourceSamples:{inner:narrow.map(v=>v.p),outer:narrowOuter.map(v=>v.p)}};
 const width=measuredLaneWidth(result),pose=measuredLanePose(result);
 return width&&pose&&Math.min(width.near,width.far)>=3.45&&Math.max(width.near,width.far)<=4.2&&Math.abs(width.near-width.far)<=.25?result:null;
}

// Current outside paint may be clipped to 10–15m by the tracking window,
// even though both native cameras actually observe farther paint. Refit
// both physical stripes over their observed depth only; reject competing
// bright traces rather than extend a prior or use a guessed inner lane.
function recoverObservedExtension(main,narrow,near,far,sign){
 const depth=v=>v.map(p=>p.g.z),min=v=>Math.min(...depth(v)),max=v=>Math.max(...depth(v)),span=v=>max(v)-min(v);
 const overlap=(a,b)=>Math.min(max(a),max(b))-Math.max(min(a),min(b));
 const outer=points=>points.filter(p=>Math.abs(p.w)<=.12),inner=points=>points.filter(p=>p.w>=3.35&&p.w<=4.2);
 const mo=outer(main),no=outer(narrow),rawInner=inner(main),ni=inner(narrow);let mi=rawInner;
 if(mo.length<18||no.length<18||mi.length<14||ni.length<14||overlap(mo,no)<8||overlap(mi,ni)<8||
    max(mo)<far.z+5||max(no)<far.z+5||[mo,no,mi,ni].some(v=>span(v)<10))return null;
 const line=points=>{
  const z=points.reduce((s,v)=>s+v.g.z,0)/points.length,x=points.reduce((s,v)=>s+v.g.x,0)/points.length;
  const den=points.reduce((s,v)=>s+(v.g.z-z)**2,0);if(!den)return null;
  const slope=points.reduce((s,v)=>s+(v.g.z-z)*(v.g.x-x),0)/den,at=d=>x+slope*(d-z),error=Math.max(...points.map(p=>Math.abs(p.g.x-at(p.g.z))));
  return Math.abs(slope)<=.25&&error<=.12?{slope,at,error}:null;
 };
 // A clean native secondary stripe can independently exclude at most
 // two isolated main-camera glints. Do not discard a competing cluster,
 // and keep exactly the same metric residual and agreement requirements.
 const nativeInner=line(ni);
 if(!line(mi)&&nativeInner){
  const consistent=mi.filter(p=>Math.abs(p.g.x-nativeInner.at(p.g.z))<=.12);
  if(consistent.length>=14&&mi.length-consistent.length<=2&&consistent.length>=mi.length*.90)mi=consistent;
 }
 const paired=(a,b)=>{
  const x=line(a),y=line(b);if(!x||!y||Math.abs(x.slope-y.slope)>.025)return null;
  const lo=Math.max(min(a),min(b)),hi=Math.min(max(a),max(b));
  if([lo,hi].some(z=>Math.abs(x.at(z)-y.at(z))>.12))return null;
  const all=[...a,...b],l=line(all);if(!l)return null;
  const z0=min(all),z1=max(all),marking={near:groundPixel({x:l.at(z0),z:z0},AP2_MAIN),far:groundPixel({x:l.at(z1),z:z1},AP2_MAIN),samples:all.map(p=>groundPixel(p.g,AP2_MAIN)).filter(p=>p&&p.x>=0&&p.x<320&&p.y>=0&&p.y<180).sort((a,b)=>a.y-b.y)};
  return marking.near&&marking.far&&marking.samples.length>=20?{l,marking,z0,z1}:null;
 };
 const o=paired(mo,no),i=paired(mi,ni);if(!o||!i||Math.abs(o.l.slope-i.l.slope)>.025||[near,far].some(p=>Math.abs(p.x-o.l.at(p.z))>.10))return null;
 const sharedNear=Math.max(o.z0,i.z0),sharedFar=Math.min(o.z1,i.z1);
 if(sharedFar-sharedNear<10)return null;
 const w=[sharedNear,sharedFar].map(z=>sign*(o.l.at(z)-i.l.at(z)));
 if(w.some(v=>v<3.45||v>4.2)||Math.abs(w[0]-w[1])>.25)return null;
 const target={available:true,confidence:Math.min(.85,1-Math.max(o.l.error,i.l.error)/.5),outer:o.marking,inner:i.marking,sensorId:'front-narrow',nativeExtended:true,mainSamples:{inner:mi.map(p=>p.p),outer:mo.map(p=>p.p)},sourceSamples:{inner:ni.map(p=>p.p),outer:no.map(p=>p.p)}};
 const width=measuredLaneWidth(target),pose=measuredLanePose(target);
 return width&&pose&&Math.min(width.near,width.far)>=3.45&&Math.max(width.near,width.far)<=4.2&&Math.abs(width.near-width.far)<=.25?target:null;
}


// Sparse but genuinely tracked shared paint can have too few rectified
// samples for radar even while its native images contain ample support.
// Associate only within the current measured stripe, require independent
// native agreement, and retain only their common currently observed depth.
export function recoverSparseInnerPaint(bundle,primary){
 if(!primary?.available||primary.partial||!primary.inner?.samples||primary.inner.samples.length<6||primary.inner.samples.length>=10||!measuredLaneWidth(primary))return null;
 const main=bundle.frames?.find(f=>f.id==='front-main'),narrow=bundle.frames?.find(f=>f.id==='front-narrow');
 if(!main||!narrow||[main,narrow].some(f=>f.width!==320||f.height!==180||f.rgba?.length!==320*180*4))return null;
 const fit=points=>{
  const z=points.reduce((s,p)=>s+p.g.z,0)/points.length,x=points.reduce((s,p)=>s+p.g.x,0)/points.length,den=points.reduce((s,p)=>s+(p.g.z-z)**2,0);
  if(!den)return null;
  const m=points.reduce((s,p)=>s+(p.g.z-z)*(p.g.x-x),0)/den,at=d=>x+m*(d-z),error=Math.max(...points.map(p=>Math.abs(p.g.x-at(p.g.z))));
  return Math.abs(m)<=.25&&error<=.12?{m,at,error}:null;
 };
 const min=v=>Math.min(...v.map(p=>p.g.z)),max=v=>Math.max(...v.map(p=>p.g.z));
 const initial=primary.inner.samples.map(p=>({p,g:pixelGround(p,AP2_MAIN)}));if(initial.some(p=>!p.g)||max(initial)-min(initial)<4)return null;
 const anchor=fit(initial);if(!anchor)return null;
 const hits=(frame,optics)=>pixelsByRow(frame,true,true).rows.flatMap(r=>r.hits).filter(p=>p.color==='white').map(p=>({p,g:pixelGround(p,optics)})).filter(v=>v.g&&v.g.z>=min(initial)-2&&v.g.z<=max(initial)+3&&Math.abs(v.g.x-anchor.at(v.g.z))<=.12);
 let a=hits(main,AP2_MAIN),b=hits(narrow,AP2_NARROW);if(a.length<12||b.length<12)return null;
 const lo=Math.max(min(a),min(b)),hi=Math.min(max(a),max(b));if(hi-lo<4)return null;
 a=a.filter(p=>p.g.z>=lo-.2&&p.g.z<=hi+.2);b=b.filter(p=>p.g.z>=lo-.2&&p.g.z<=hi+.2);if(a.length<12||b.length<12)return null;
 const u=fit(a),v=fit(b);if(!u||!v||Math.abs(u.m-v.m)>.025||[lo,hi].some(z=>Math.abs(u.at(z)-v.at(z))>.12))return null;
 const combined=[...a,...b],l=fit(combined);if(!l)return null;
 const near=groundPixel({x:l.at(min(combined)),z:min(combined)},AP2_MAIN),far=groundPixel({x:l.at(max(combined)),z:max(combined)},AP2_MAIN),samples=combined.map(p=>groundPixel(p.g,AP2_MAIN)).filter(p=>p&&p.x>=0&&p.x<320&&p.y>=0&&p.y<180).sort((a,b)=>a.y-b.y);
 if(!near||!far||samples.length<24)return null;
 const result={...primary,confidence:Math.min(primary.confidence,1-l.error/.5),inner:{near,far,samples},sensorId:'front-narrow',sparseNativeInner:true,mainSamples:{inner:a.map(p=>p.p),outer:primary.outer.samples},sourceSamples:{inner:b.map(p=>p.p),outer:[]}};
 const pose=measuredLanePose(result),old=measuredLanePose(primary);
 return pose&&old&&Math.abs(pose.offset-old.offset)<=.5&&Math.abs(pose.heading-old.heading)<=.10?result:null;
}
