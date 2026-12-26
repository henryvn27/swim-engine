// Experimental pixel-only adjacent boundary observation, NOT a lane-change
// controller or a declaration that a neighboring lane is safe. AP1's 7.1
// manual p.77 requires the outside marking of the target lane to be detected
// during the lane change. This probe returns real current RGB sample points;
// it never generates an outside boundary by copying an assumed lane width.
import {detectLanePair} from './camera-lane-perception.js';

const unavailable=reason=>({available:false,reason});
const bothUnavailable=reason=>({left:unavailable(reason),right:unavailable(reason)});
const at=(a,b,y)=>a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y);
const validPoint=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);

export function pixelsByRow({rgba,width,height},dense=false,suppressRainStreaks=false){
 const step=dense?Math.max(1,Math.round(height/180)):Math.max(2,Math.round(height/90)),shoulder=Math.max(4,Math.round(width*.018));
 const minY=Math.round(height*.39),maxY=Math.round(height*.97),rows=[];
 const lum=(x,y)=>{const i=(y*width+x)*4;return .2126*rgba[i]+.7152*rgba[i+1]+.0722*rgba[i+2];};
 const coolStroke=(xx,yy)=>{
    if(xx<1||xx>=width-1||yy<0||yy>=height)return false;
    const j=(yy*width+xx)*4;return rgba[j+2]-rgba[j]>16&&rgba[j+1]-rgba[j]>7&&rgba[j+2]-rgba[j+1]>5&&lum(xx,yy)>105;
   };
 for(let y=minY;y<=maxY;y+=step){
  const hits=[];let start=-1,whites=0,yellows=0;
  for(let x=shoulder+1;x<width-shoulder-1;x++){
   const i=(y*width+x)*4,r=rgba[i],g=rgba[i+1],b=rgba[i+2],l=lum(x,y);
   const white=Math.max(r,g,b)-Math.min(r,g,b)<45;
   const yellow=r>130&&g>105&&r>=g*.92&&r-g<65&&g-b>26&&r-b>42;
   // AP3 only: thin cool-colored, vertically continuous specular traces
   // are plausible rain streaks, not reliable road paint. This uses RGB
   // alone (no weather flag or world geometry), and does not reject a
   // broad/neutral painted stripe simply because it appears vertical.
   const rain=suppressRainStreaks&&coolStroke(x,y)&&!coolStroke(x-1,y)&&!coolStroke(x+1,y)&&[y-2,y+2].every(yy=>[x-1,x,x+1].some(xx=>coolStroke(xx,yy)));
   const bright=!rain&&l>105&&l-Math.max(lum(x-shoulder,y),lum(x+shoulder,y))>22&&(white||yellow);
   if(bright){
    if(start<0){start=x;whites=0;yellows=0;}
    if(white)whites++;else if(yellow)yellows++;
   }else if(start>=0){
    if(x-start<=Math.max(3,width*.045))hits.push({x:(start+x-1)/2,y,color:yellows>whites?'yellow':'white'});
    start=-1;
   }
  }
  rows.push({y,hits});
 }
 return {step,rows};
}

function leastSquares(points){
 const n=points.length,ym=points.reduce((s,p)=>s+p.y,0)/n,xm=points.reduce((s,p)=>s+p.x,0)/n;
 let num=0,den=0;
 for(const p of points){num+=(p.y-ym)*(p.x-xm);den+=(p.y-ym)**2;}
 if(!den)return null;
 const m=num/den,c=xm-m*ym;
 const rmse=Math.sqrt(points.reduce((s,p)=>s+(p.x-m*p.y-c)**2,0)/n);
 return {m,c,rmse};
}

function sharedPaint(rows,inner,span,width,height,step){
 const tolerance=Math.max(2,width*.011);
 const samples=[];
 for(const row of rows){
  const x=inner(row.y);if(span(row.y)<width*.035||x<8||x>width-8)continue;
  const hit=row.hits.filter(p=>Math.abs(p.x-x)<=tolerance).sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x))[0];
  if(hit)samples.push(hit);
 }
 if(samples.length<6)return null;
 if(samples.filter(s=>s.color==='yellow').length>samples.length*.15)return null;
 // Lane-change initiation requires evidence that the crossed marking is
 // broken white paint. One missed pixel or a distant alias is not a dash gap.
 const runs=[];
 for(const p of samples){
  const last=runs.at(-1);
  if(!last||p.y-last.at(-1).y>step+1)runs.push([p]);
  else last.push(p);
 }
 const supported=runs.filter(r=>r.length>=2);
 let dashed=false;
 for(let i=1;i<supported.length;i++){
  if(supported[i][0].y-supported[i-1].at(-1).y>=step*3&&supported[i][0].y>=height*.445){dashed=true;break;}
 }
 return dashed?samples:null;
}

function observeOutside({rows,step},inner,span,side,width,height){
 const shared=sharedPaint(rows,inner,span,width,height,step);
 if(!shared)return unavailable('Shared boundary is not confidently broken white paint');
 const sign=side==='left'?-1:1,ratio=p=>sign*(p.x-inner(p.y))/span(p.y);
 const candidates=[];
 for(const row of rows){
  if(row.y>height*.75||span(row.y)<width*.05)continue;
  for(const p of row.hits){const r=ratio(p);if(r>=.58&&r<=1.42)candidates.push(p);}
 }
 if(candidates.length<6)return unavailable('Adjacent outside boundary not visible');
 const tolerance=Math.max(1.5,width*.008),minSpan=height*.10;
 const solutions=[];
 for(let i=0;i<candidates.length;i++)for(let j=i+1;j<candidates.length;j++){
  const p=candidates[i],q=candidates[j];
  if(q.y-p.y<minSpan*.6)continue;
  const m=(q.x-p.x)/(q.y-p.y),c=p.x-m*p.y;
  if(sign*m<.4)continue;
  const byRow=new Map();
  for(const s of candidates){
   const error=Math.abs(s.x-(m*s.y+c));
   if(error>tolerance)continue;
   const previous=byRow.get(s.y);
   if(!previous||error<Math.abs(previous.x-(m*previous.y+c)))byRow.set(s.y,s);
  }
  const samples=[...byRow.values()].sort((a,b)=>a.y-b.y);
  if(samples.length<6||samples.at(-1).y-samples[0].y<minSpan)continue;
  const fit=leastSquares(samples);if(!fit||fit.rmse>tolerance*.8)continue;
  const y0=samples[0].y,y1=samples.at(-1).y;
  const ratios=[y0,y1].map(y=>ratio({x:fit.m*y+fit.c,y}));
  // Width is a validation bound on a measured fit, never an instruction to
  // invent a missing stripe. Reject lines that cross or diverge from the lane.
  if(ratios.some(r=>r<.59||r>1.41)||Math.abs(ratios[0]-ratios[1])>.28)continue;
  const support=samples.length/(Math.round((y1-y0)/step)+1);
  if(support<.31)continue;
  const confidence=support*(1-Math.min(.8,fit.rmse/(tolerance*2)));
  if(confidence<.30)continue;
  const score=samples.length+confidence*1.8;
  solutions.push({...fit,samples,y0,y1,confidence,score});
 }
 if(!solutions.length)return unavailable('Adjacent outside boundary lacks coherent paint support');
 solutions.sort((a,b)=>b.score-a.score);
 const best=solutions[0];
 for(const alt of solutions){
  // A long branch must not suppress a shorter, independently supported stripe.
  if(alt.score<best.score*.40)break;
  const lo=Math.max(best.y0,alt.y0),hi=Math.min(best.y1,alt.y1);
  if(hi-lo<height*.045)continue;
  const y=(lo+hi)/2,delta=Math.abs((best.m-alt.m)*y+best.c-alt.c);
  if(delta>Math.max(width*.026,span(y)*.15))return unavailable('Competing outside boundary tracks are ambiguous');
 }
 // Endpoints are fits only within the span of actual observations. Individual
 // samples are the physical pixels, and no output extrapolates to the horizon
 // or lower image where the outside marking may not be observable.
 const line=(samples,fit,y0,y1)=>({far:{x:fit.m*y0+fit.c,y:y0},near:{x:fit.m*y1+fit.c,y:y1},samples:samples.map(({x,y})=>({x,y})),rmse:fit.rmse});
 const innerFit=leastSquares(shared);
 if(!innerFit)return unavailable('Shared boundary lacks fresh paint fit');
 return {available:true,confidence:best.confidence,
  inner:line(shared,innerFit,shared[0].y,shared.at(-1).y),
  outer:line(best.samples,best,best.y0,best.y1)};
}

// A supplied pair must belong to this same RGB frame; even then, fresh raw
// pixel support for both the shared marking and outer marking is mandatory.
// If omitted, the existing pixel detector independently observes the ego lane.
export function detectAdjacentLanes(frame={},pair=null){
 const {rgba,width,height}=frame??{};
 if(!rgba||width<80||height<60||rgba.length!==width*height*4)return bothUnavailable('Invalid image');
 const p=pair??detectLanePair(frame);
 if(!p?.valid||p.confidence<.30||![p.farLeft,p.left,p.farRight,p.right].every(validPoint)||
    p.farLeft.y>=p.left.y||p.farRight.y>=p.right.y)return bothUnavailable('Current lane pair not observed');
 const left=y=>at(p.farLeft,p.left,y),right=y=>at(p.farRight,p.right,y),span=y=>right(y)-left(y);
 const paint=pixelsByRow(frame);
 return {left:observeOutside(paint,left,span,'left',width,height),right:observeOutside(paint,right,span,'right',width,height)};
}

// The prior is an association gate, not lane evidence. A target may drift
// across the center of the camera; do not re-derive it from the ego lane.
function refitTrackedPaint(paint,previous,span,width,height){
 const {rows,step}=paint, predict=y=>at(previous.far,previous.near,y);
 const gate=y=>Math.min(width*.045,Math.max(width*.02,span(y)*.24));
 const lo=Math.max(height*.39,previous.far.y-height*.055);
 const hi=Math.min(height*.97,previous.near.y+height*.16);
 const candidates=[];
 for(const row of rows){
  if(row.y<lo||row.y>hi||span(row.y)<width*.045)continue;
  for(const p of row.hits)if(Math.abs(p.x-predict(p.y))<=gate(p.y))candidates.push(p);
 }
 const tolerance=Math.max(1.5,width*.008),minSpan=height*.09,solutions=[],minSamples=step<=Math.max(1,Math.round(height/180))?9:6;
 for(let i=0;i<candidates.length;i++)for(let j=i+1;j<candidates.length;j++){
  const p=candidates[i],q=candidates[j];if(q.y-p.y<minSpan*.7)continue;
  const m=(q.x-p.x)/(q.y-p.y),c=p.x-m*p.y,byRow=new Map();
  for(const s of candidates){
   const err=Math.abs(s.x-(m*s.y+c));if(err>tolerance)continue;
   const old=byRow.get(s.y);
   if(!old||err<Math.abs(old.x-(m*old.y+c)))byRow.set(s.y,s);
  }
  const samples=[...byRow.values()].sort((a,b)=>a.y-b.y);
  if(samples.length<minSamples||samples.at(-1).y-samples[0].y<minSpan)continue;
  const fit=leastSquares(samples);if(!fit||fit.rmse>tolerance*.8)continue;
  const y0=samples[0].y,y1=samples.at(-1).y;
  if([y0,y1].some(y=>Math.abs(fit.m*y+fit.c-predict(y))>gate(y)))continue;
  // Require overlap with prior observed support; extrapolated prior points
  // beyond its observed span are only a search window, not valid evidence.
  if(Math.min(previous.near.y,y1)-Math.max(previous.far.y,y0)<height*.045)continue;
  const support=samples.length/(Math.round((y1-y0)/step)+1);
  const confidence=support*(1-Math.min(.8,fit.rmse/(tolerance*2)));
  if(confidence<.30)continue;
  const drift=samples.reduce((sum,p)=>sum+Math.abs(p.x-predict(p.y))/gate(p.y),0)/samples.length;
  const score=samples.length+confidence*2-drift;
  solutions.push({...fit,samples,y0,y1,confidence,score});
 }
 if(!solutions.length)return unavailable('Target marking lacks fresh support within drift bound');
 solutions.sort((a,b)=>b.score-a.score);const best=solutions[0];
 for(const alt of solutions){
  if(alt.score<best.score*.45)break;
  const lo=Math.max(best.y0,alt.y0),hi=Math.min(best.y1,alt.y1);
  if(hi-lo<height*.045)continue;
  const deltas=[lo,hi].map(y=>Math.abs((best.m-alt.m)*y+best.c-alt.c));
  if(Math.min(...deltas)>Math.max(width*.014,tolerance*1.6))return unavailable('Competing target marking tracks are ambiguous');
 }
 return {available:true,confidence:best.confidence,line:{
  far:{x:best.m*best.y0+best.c,y:best.y0},near:{x:best.m*best.y1+best.c,y:best.y1},
  samples:best.samples.map(({x,y})=>({x,y})),rmse:best.rmse}};
}

// Fresh RGB only. Pass one previously available detectAdjacentLanes result
// (left or right) or the previous available tracking result. No fallback to
// held geometry: the caller must handle unavailable (including stale data).
export function trackTargetLane(frame={},prior=null,{allowInnerGap=false,allowInnerAmbiguity=false,preferObservedOuter=false,suppressRainStreaks=false}={}){
 const {rgba,width,height}=frame??{};
 if(!rgba||width<80||height<60||rgba.length!==width*height*4)return unavailable('Invalid image');
 if(!prior?.available||![prior.inner,prior.outer].every(l=>validPoint(l?.far)&&validPoint(l?.near)&&l.near.y-l.far.y>=height*.06))return unavailable('No prior observed target lane');
 const a=prior.inner,b=prior.outer;
 const signedSpan=y=>at(b.far,b.near,y)-at(a.far,a.near,y);
 const direction=Math.sign(signedSpan(height*.55));
 if(!direction)return unavailable('Prior target lines are unordered');
 const span=y=>direction*signedSpan(y),paint=pixelsByRow(frame,false,suppressRainStreaks);
 // On low-support frames only, revisit the actual intervening pixel rows.
 // A dash may be one pixel tall at long range. Never weaken the confidence,
 // minimum span or ambiguity gate; do not retry a competing-track refusal.
 let densePaint;
 const observe=line=>{
  const first=refitTrackedPaint(paint,line,span,width,height);
  if(first.available||!first.reason.includes('lacks fresh support'))return first;
  densePaint??=pixelsByRow(frame,true,suppressRainStreaks);
  return refitTrackedPaint(densePaint,line,span,width,height);
 };
 const inner=observe(a);
 const outer=observe(b);
 if(!outer.available)return unavailable('Outer: '+outer.reason);
 const outsidePartial=()=>{
  // The outer stripe is independently observed in this very frame.
  // Use the last measured width only within the caller's bounded intentional
  // crossing interval, and never represent an inferred inner line as pixels.
  const r=outer.line,estimate=y=>at(r.far,r.near,y)-signedSpan(y),lo=r.far.y,hi=r.near.y;
  const confidence=Math.min(outer.confidence,prior.confidence);
  if(confidence<.30||[lo,hi].some(y=>span(y)<width*.035))return unavailable('Inner: prior measured width unavailable');
  return {available:true,partial:'inner',confidence,observedOuterConfidence:outer.confidence,inner:{far:{x:estimate(lo),y:lo},near:{x:estimate(hi),y:hi},samples:[],estimated:true},outer:r};
 };
 if(preferObservedOuter&&allowInnerGap)return outsidePartial();
 if(!inner.available){
  if(!allowInnerGap||!inner.reason.includes('lacks fresh support')&&!(allowInnerAmbiguity&&inner.reason==='Competing target marking tracks are ambiguous'))return unavailable('Inner: '+inner.reason);
  return outsidePartial();
 }
 const l=inner.line,r=outer.line;
 const lo=Math.max(l.far.y,r.far.y),hi=Math.min(l.near.y,r.near.y);
 // A genuine inner and outer dash can occur in separate image-depth bands.
 // Their pair geometry is not fully validated, so do not certify a full lane,
 // completion or initiation from this frame. Outside-only bounded tracking
 // is permitted during an already signaled crossing.
 if(hi-lo<height*.045)return allowInnerGap?outsidePartial():unavailable('Target line supports do not overlap');
 for(const y of [lo,hi]){
  const gap=direction*(at(r.far,r.near,y)-at(l.far,l.near,y)),expected=span(y);
  if(expected<=0||gap<width*.035||gap<expected*.55||gap>expected*1.45)return unavailable('Target boundaries crossed or separated implausibly');
 }
 return {available:true,confidence:Math.min(inner.confidence,outer.confidence),inner:l,outer:r};
}
