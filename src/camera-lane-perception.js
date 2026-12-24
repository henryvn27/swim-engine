// Preliminary, screen-space lane-marking detector for the simulated front-main camera.
// It uses RGB and frame dimensions only. It deliberately abstains if there is no reliable pair.
// This is a vision probe, not a controller: no world position, map, or traffic state.
export function detectLanePair(frame={},prior=null){
 const scan=createPaintRowScanner(frame),detect=(distant=false,allowYellow=false,prior=null,segmented=false,partial=false)=>detectLaneWindow(frame,distant,allowYellow,prior,segmented,partial,scan);
 const first=detect();
 const compatible=r=>r.valid&&(!prior||Math.abs(r.crossTrackNormalized-prior.crossTrackNormalized)<.24);
 if(compatible(first))return first;
 // A recent, independently acquired camera fit narrows the search for
 // fresh visible paint during a dash gap. Every update still fits both
 // boundaries from current pixels and must pass calibrated geometry.
 if(prior?.left&&prior?.right&&prior?.farLeft&&prior?.farRight){
  for(const band of [true,'middle',false]){
   const candidate=detect(band,true,prior);
   if(compatible(candidate))return candidate;
  }
  // A gap in dashed paint can fill most of the fixed search window while
  // both near and far dashes remain visible. Refit actual, independently
  // supported segments in a much narrower prior corridor, using each row.
  const segmented=detect(false,true,prior,true);
  if(compatible(segmented))return segmented;
 }
 if(first.valid)return first;
 // The nearest dashed marking can disappear into a gap even while both
 // boundaries have strong image evidence farther ahead. Restrict this
 // alternate fit to its supported image band; keep the same calibrated
 // perspective/width checks and report estimates at the same reference rows.
 const distant=detect(true);
 if(distant.valid)return distant;
 const middle=detect('middle');
 if(middle.valid)return middle;
 const median=detect(false,true);
 if(median.valid)return median;
 const medianDistant=detect(true,true);
 if(medianDistant.valid)return medianDistant;
 const medianMiddle=detect('middle',true);
 return medianMiddle.valid?medianMiddle:first;
}
// Optional partial observation for the HW2 simulation only. This reports
// one actual visible paint boundary, never a guessed second lane line.
export function detectObservedBoundary(frame,prior){
 if(!prior?.left||!prior?.right||!prior?.farLeft||!prior?.farRight)return null;
 const scan=createPaintRowScanner(frame);
 for(const band of [false,true,'middle']){
  const observed=detectLaneWindow(frame,band,true,prior,false,true,scan);
  if(observed?.side)return observed;
 }
 return null;
}
// Reuse the same actual RGB row measurements across alternate search bands.
// No temporal cache, downsampling, threshold adjustment, or game-state input.
function createPaintRowScanner({rgba,width,height}={}){
 const rows=new Map(),shoulder=Math.max(4,Math.round(width*.018)),first=Math.round(width*.04),last=Math.round(width*.96),maxRun=Math.max(3,width*.045);
 return (y,allowYellow)=>{
  let row=rows.get(y);
  if(!row){
   const lum=new Float64Array(width),offset=y*width*4;
   for(let x=0,i=offset;x<width;x++,i+=4)lum[x]=.2126*rgba[i]+.7152*rgba[i+1]+.0722*rgba[i+2];
   row={lum,offset,white:null,yellow:null};rows.set(y,row);
  }
  const key=allowYellow?'yellow':'white';if(row[key])return row[key];
  const hits=[],lum=row.lum;let start=-1;
  for(let x=first;x<last;x++){
   const i=row.offset+x*4,r=rgba[i],g=rgba[i+1],b=rgba[i+2];
   const local=Math.max(lum[Math.max(0,x-shoulder)],lum[Math.min(width-1,x+shoulder)]);
   const white=Math.max(r,g,b)-Math.min(r,g,b)<45;
   const yellow=allowYellow&&r>130&&g>105&&r>=g*.92&&r-g<65&&g-b>26&&r-b>42;
   const bright=lum[x]>105&&lum[x]-local>22&&(white||yellow);
   if(bright&&start<0)start=x;
   if(!bright&&start>=0){
    const run=x-start,mid=(start+x-1)/2;
    if(run<=maxRun&&lum[Math.floor(mid)]-Math.min(lum[Math.max(0,start-3)],lum[Math.min(width-1,x+2)])>12)hits.push(mid);
    start=-1;
   }
  }
  row[key]=hits;return hits;
 };
}
function detectLaneWindow({rgba,width,height}={},distant=false,allowYellow=false,prior=null,segmented=false,partial=false,scan){
 if(!rgba||width<80||height<60||rgba.length!==width*height*4)return {valid:false,reason:'Invalid image'};
 const cx=width/2,ref=[Math.round(height*.46),Math.round(height*.97)],range=distant==='middle'?[Math.round(height*.43),Math.round(height*.66)]:distant?[Math.round(height*.40),Math.round(height*.73)]:ref,left=[],right=[],paint=[];
 const step=segmented?Math.max(1,Math.round(height/180)):Math.max(2,Math.round(height/90));
 scan??=createPaintRowScanner({rgba,width,height});
 for(let y=range[0];y<=range[1];y+=step){
  const hits=scan(y,allowYellow);
  for(const x of hits)paint.push({x,y});
  const minGap=width*(.035+.12*(y-range[0])/Math.max(1,range[1]-range[0]));
  const l=hits.filter(x=>x<cx-minGap).at(-1),r=hits.find(x=>x>cx+minGap);
  if(l!==undefined)left.push({x:l,y});
  if(r!==undefined)right.push({x:r,y});
 }
 const rows=Math.floor((range[1]-range[0])/step)+1;
 function fit(points){
  const minPoints=segmented?Math.max(12,Math.ceil(rows*.20)):Math.max(6,rows*.32);
  if(points.length<minPoints)return null;
  // RANSAC-like line candidates; enforce substantial vertical support and modest residual.
  const tolerance=width*(segmented?.008:.018);let best=null,bestCount=-1;
  for(let a=0;a<points.length;a++)for(let b=a+1;b<points.length;b++){
   const p=points[a],q=points[b];if(q.y-p.y<(range[1]-range[0])*.35)continue;
   const m=(q.x-p.x)/(q.y-p.y),c=p.x-m*p.y;let count=0;
   for(const v of points)if(Math.abs(v.x-(m*v.y+c))<=tolerance)count++;
   if(count>bestCount){bestCount=count;best={m,c};}
  }
  if(!best||bestCount<(segmented?minPoints:Math.max(6,rows*.30)))return null;
  best.inliers=points.filter(v=>Math.abs(v.x-(best.m*v.y+best.c))<=tolerance);
  const n=best.inliers.length,ym=best.inliers.reduce((s,p)=>s+p.y,0)/n,xm=best.inliers.reduce((s,p)=>s+p.x,0)/n;
  let den=0,num=0;for(const p of best.inliers){den+=(p.y-ym)**2;num+=(p.y-ym)*(p.x-xm);}
  if(den<=0)return null;const m=num/den,c=xm-m*ym,rmse=Math.sqrt(best.inliers.reduce((s,p)=>s+(p.x-(m*p.y+c))**2,0)/n);
  let support=n/rows;
  if(segmented){
   // At least two genuinely observed, coherent paint runs, not isolated
   // highlights or one short stripe extrapolated through a long blind gap.
   const sorted=best.inliers.slice().sort((a,b)=>a.y-b.y),runs=[];
   for(const p of sorted){const last=runs.at(-1);if(!last||p.y-last.at(-1).y>step*2)runs.push([p]);else last.push(p);}
   const substantial=runs.filter(run=>run.length>=Math.max(5,Math.ceil(height*.025/step))&&run.at(-1).y-run[0].y>=height*.022);
   const first=substantial[0],last=substantial.at(-1);
   if(substantial.length<2||!first||!last||last[0].y-first.at(-1).y<height*.12||last.at(-1).y-first[0].y<height*.35||rmse>tolerance*.7)return null;
   const count=substantial.reduce((sum,run)=>sum+run.length,0),observedRows=substantial.reduce((sum,run)=>sum+(run.at(-1).y-run[0].y)/step+1,0);
   if(count<minPoints)return null;
   // Measure local paint support inside the independently observed runs;
   // penalize sparse total evidence even for very clean segments.
   support=(count/observedRows)*Math.min(1,count/(rows*.5));
  }
  return {m,c,rmse,support,samples:best.inliers};
 }
 function pair(l,r,strict=false){
  if(!l||!r)return {valid:false,reason:'Both lane boundaries not visible'};
  const far=ref[0],near=ref[1],lx=l.m*near+l.c,rx=r.m*near+r.c,farWidth=(r.m-l.m)*far+r.c-l.c,nearWidth=rx-lx;
  if(l.m>-.1||r.m<.1||nearWidth<width*(strict?.64:.20)||nearWidth>width*.98||farWidth<width*.065||farWidth>nearWidth*.9)return {valid:false,reason:'Inconsistent lane geometry'};
  const confidence=Math.min(l.support,r.support)*(1-Math.min(.8,(l.rmse+r.rmse)/(width*.06)));
  if(confidence<.30)return {valid:false,reason:'Low confidence'};
  const farXl=l.m*far+l.c,farXr=r.m*far+r.c;
  const vanishingY=(l.c-r.c)/(r.m-l.m),vanishingX=l.m*vanishingY+l.c;
  if(strict&&(vanishingY<height*.21||vanishingY>height*.55||Math.abs(vanishingX-cx)>width*.24))return {valid:false,reason:'Inconsistent lane geometry'};
  // Perspective convergence separates lateral displacement from heading.
  // A sideways-shifted but parallel camera should not steer farther out.
  const centerX=(lx+rx)/2;
  return {valid:true,farLeft:{x:farXl,y:far},farRight:{x:farXr,y:far},
   headingNormalized:(vanishingX-cx)/cx,crossTrackNormalized:(centerX-vanishingX)/(nearWidth/2),
   left:{x:lx,y:near},right:{x:rx,y:near},leftSamples:l.samples,rightSamples:r.samples,centerX,offsetNormalized:(centerX-cx)/(nearWidth/2),confidence};
 }
 if(prior){
  const tracked=(a,b)=>{
   const slope=(b.x-a.x)/(b.y-a.y),byRow=new Map();
   const prediction=y=>a.x+slope*(y-a.y);
   for(const p of paint){
    const error=Math.abs(p.x-prediction(p.y));
    if(error>width*(segmented?.024:.065))continue;
    if(!byRow.has(p.y)||error<Math.abs(byRow.get(p.y).x-prediction(p.y)))byRow.set(p.y,p);
   }
   return fit([...byRow.values()]);
  };
  const l=tracked(prior.farLeft,prior.left),r=tracked(prior.farRight,prior.right);
  if(partial){
   if(!!l===!!r)return null;
   const side=l?'left':'right',m=l||r,far={x:m.m*ref[0]+m.c,y:ref[0]},near={x:m.m*ref[1]+m.c,y:ref[1]},oldFar=side==='left'?prior.farLeft:prior.farRight,oldNear=prior[side];
   if((side==='left'?m.m>=-.1:m.m<=.1)||m.support<.32||m.rmse>width*.014||Math.abs(far.x-oldFar.x)>width*.045||Math.abs(near.x-oldNear.x)>width*.07)return null;
   return {side,far,near,samples:m.samples,confidence:m.support*(1-Math.min(.5,m.rmse/(width*.03)))};
  }
  const result=pair(l,r,true);
  if(segmented&&result.valid&&['farLeft','farRight','left','right'].some(key=>Math.abs(result[key].x-prior[key].x)>width*.028))return {valid:false,reason:'Dashed marking moved beyond fresh tracking corridor'};
  return result;
 }
 const usual=pair(fit(left),fit(right),distant||allowYellow);
 if(usual.valid&&!distant||paint.length<rows*.62)return usual;
 // The nearest marking can cross the middle of the screen when the car
 // points away from the lane. Recover a *pair* from stripe slope and
 // perspective instead of requiring one hit in each fixed half per row.
 const tolerance=width*.018,bin=width*.012;
 function choices(sign){
  const peaks=[];
  for(let grad=.28;grad<=3.5;grad+=.038){
   const m=grad*sign,votes=new Map();
   for(const p of paint){
    const key=Math.round((p.x-m*(p.y-range[1]))/bin);
    votes.set(key,(votes.get(key)||0)+1);
   }
   for(const [key,n] of votes)if(n+(votes.get(key-1)||0)+(votes.get(key+1)||0)>=rows*.31){
    const nearX=key*bin,count=n+(votes.get(key-1)||0)+(votes.get(key+1)||0);
    peaks.push({m,nearX,count});
   }
  }
  peaks.sort((a,b)=>b.count-a.count);
  const output=[];
  for(const {m,nearX} of peaks){
   if(output.some(p=>Math.abs(p.m*range[1]+p.c-nearX)<width*.027))continue;
   const points=paint.filter(p=>Math.abs(p.x-(nearX+m*(p.y-range[1])))<=tolerance);
   // Count only one real observation per row, not several bright objects.
   const byRow=new Map();
   for(const p of points)if(!byRow.has(p.y)||Math.abs(byRow.get(p.y).x-(nearX+m*(p.y-range[1])))>Math.abs(p.x-(nearX+m*(p.y-range[1]))))byRow.set(p.y,p);
   const found=fit([...byRow.values()]);
   if(!found||found.m*sign<.1)continue;
   output.push(found);
   if(output.length>=7)break;
  }
  return output;
 }
 let best=usual,score=usual.valid?usual.confidence-Math.abs((usual.right.x-usual.left.x)/width-.85)*1.2:0;
 const leftTracks=choices(-1),rightTracks=choices(1);
 for(const l of leftTracks)for(const r of rightTracks){
  const candidate=pair(l,r,true);
  if(!candidate.valid||Math.abs(candidate.crossTrackNormalized)>.62)continue;
  const widthRatio=(candidate.right.x-candidate.left.x)/width;
  const next=candidate.confidence+Math.min(l.support,r.support)*.30-Math.abs(widthRatio-.85)*1.20;
  if(next>score){best=candidate;score=next;}
 }
 return best;
}
