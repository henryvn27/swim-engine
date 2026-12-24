// Experimental HW2-era virtual camera calibration. These are SWIM mesh
// optics, not calibrated or reverse-engineered Tesla camera parameters.
// Project only onto the assumed local road plane, never onto scene objects.
import {detectLanePair,detectObservedBoundary} from './camera-lane-perception.js';
import {recoverContrastLane} from './vision-ap2-contrast.js';
const rad=Math.PI/180;
const optics=c=>({f:c.width*.5/Math.tan(c.hfov*.5*rad),p:c.pitch*rad,cx:c.width*.5,cy:c.rows*.5});
export const AP2_MAIN=Object.freeze({x:0,height:1.45,forward:.36,pitch:5,hfov:60,width:320,rows:180});
export const AP2_NARROW=Object.freeze({x:-.07,height:1.45,forward:.36,pitch:3,hfov:35,width:320,rows:180});
export const AP2_WIDE=Object.freeze({x:.07,height:1.45,forward:.36,pitch:7,hfov:112,width:320,rows:180});
export function pixelGround({x,y},c){
 const {f,p,cx,cy}=optics(c),u=(x-cx)/f,v=(y-cy)/f;
 const down=Math.sin(p)+v*Math.cos(p),forward=Math.cos(p)-v*Math.sin(p);
 if(!Number.isFinite(down)||down<.025||forward<=0)return null;
 const scale=c.height/down;
 return {x:c.x+u*scale,z:c.forward+forward*scale};
}
export function groundPixel({x,z},c){
 const {f,p,cx,cy}=optics(c),dx=x-c.x,dz=z-c.forward;
 const forward=Math.cos(p)*dz+Math.sin(p)*c.height;
 if(!Number.isFinite(forward)||forward<=.025)return null;
 return {x:cx+f*dx/forward,y:cy+f*(Math.cos(p)*c.height-Math.sin(p)*dz)/forward};
}
export function createWideRectifier(main=AP2_MAIN,wide=AP2_WIDE){
 const n=main.width*main.rows,xy=new Float32Array(n*2);xy.fill(-1);
 for(let y=0;y<main.rows;y++)for(let x=0;x<main.width;x++){
  const ground=pixelGround({x,y},main);const q=ground&&groundPixel(ground,wide);
  if(q&&q.x>=0&&q.y>=0&&q.x<wide.width-1&&q.y<wide.rows-1){const k=(y*main.width+x)*2;xy[k]=q.x;xy[k+1]=q.y;}
 }
 // Fixed calibrated optics: cache only interpolation addresses/weights,
 // never image pixels or measurements from a prior frame. Preserve original
 // Float32 projection coordinates and floating-point arithmetic exactly.
 const dest=[],src=[],u=[],v=[],oneU=[],oneV=[];
 for(let k=0;k<n;k++){const x=xy[k*2],y=xy[k*2+1];if(x<0)continue;
  const a=Math.floor(x),b=Math.floor(y),du=x-a,dv=y-b;
  dest.push(k*4);src.push((b*wide.width+a)*4);u.push(du);v.push(dv);oneU.push(1-du);oneV.push(1-dv);
 }
 const indexes=new Uint32Array(dest),source=new Uint32Array(src),du=new Float64Array(u),dv=new Float64Array(v),iu=new Float64Array(oneU),iv=new Float64Array(oneV),stride=wide.width*4;
 return frame=>{
  if(!frame?.rgba||frame.width!==wide.width||frame.height!==wide.rows||frame.rgba.length!==wide.width*wide.rows*4)return null;
  const rgba=new Uint8ClampedArray(n*4),pixels=frame.rgba;
  for(let k=0;k<indexes.length;k++){
   const i=source[k],j=indexes[k],p=du[k],q=dv[k],a=iu[k],b=iv[k],l=i+stride;
   for(let c=0;c<3;c++)rgba[j+c]=(pixels[i+c]*a+pixels[i+4+c]*p)*b+(pixels[l+c]*a+pixels[l+4+c]*p)*q;
   rgba[j+3]=255;
  }
  return {id:'front-wide-rectified',width:main.width,height:main.rows,rgba};
 };
}
const width=l=>l.right.x-l.left.x,farWidth=l=>l.farRight.x-l.farLeft.x;
function consistent(current,prior,minConfidence){
 return current?.valid&&prior?.valid&&prior.confidence>=.30&&current.confidence>=minConfidence&&Math.abs(current.crossTrackNormalized-prior.crossTrackNormalized)<.07&&Math.abs(current.headingNormalized-prior.headingNormalized)<.06&&Math.abs(width(current)-width(prior))<.10*width(prior)&&Math.abs(farWidth(current)-farWidth(prior))<.15*farWidth(prior);
}
function divergent(current,prior){
 return prior?.valid&&current?.valid&&(Math.abs(current.crossTrackNormalized-prior.crossTrackNormalized)>.15||Math.abs(current.headingNormalized-prior.headingNormalized)>.10);
}
// Strong continuity of independently measured geometry can outweigh a
// different corridor's higher paint-support score. Both boundaries are
// still fresh observations; prior pixels themselves never steer the car.
function exclusiveGeometry(current,other,prior){
 return consistent(current,prior,.30)&&other?.valid&&
  Math.abs(current.crossTrackNormalized-prior.crossTrackNormalized)<.04&&
  Math.abs(current.headingNormalized-prior.headingNormalized)<.04&&
  Math.abs(width(current)-width(prior))<.06*width(prior)&&
  Math.abs(farWidth(current)-farWidth(prior))<.08*farWidth(prior)&&
  Math.abs(other.crossTrackNormalized-prior.crossTrackNormalized)>.20&&
  (Math.abs(other.headingNormalized-prior.headingNormalized)>.06||Math.abs(width(other)-width(prior))>.12*width(prior)||Math.abs(farWidth(other)-farWidth(prior))>.10*farWidth(prior));
}
function single(measurement,id,reason){
 return {...measurement,sensorIds:[id],fusionStatus:reason,...(id==='front-main'?{mainMeasurement:measurement}:{wideMeasurement:measurement,leftSamples:[],rightSamples:[]})};
}
export function fuseLaneMeasurements(main,wide,prior=null){
 if(!main?.valid){
  if(consistent(wide,prior?.wideMeasurement??prior,.42))return single(wide,'front-wide','Main unavailable · wide only');
  return {valid:false,reason:main?.reason||'Main camera lane unavailable'};
 }
 if(!wide?.valid)return single(main,'front-main','Main only');
 // A wrong-lane candidate must not become an averaged steering target.
 // A current view may stand alone only with independent temporal support
 // and a genuine quality advantage over the diverging observation.
 if(Math.abs(main.crossTrackNormalized-wide.crossTrackNormalized)>.18||Math.abs(main.headingNormalized-wide.headingNormalized)>.12||Math.abs(width(main)-width(wide))>35){
  const mainPrior=prior?.mainMeasurement??prior,widePrior=prior?.wideMeasurement??prior;
  const stableMain=consistent(main,mainPrior,.35)&&divergent(wide,mainPrior);
  const stableWide=consistent(wide,widePrior,.42)&&divergent(main,widePrior);
  if(!stableWide&&exclusiveGeometry(main,wide,mainPrior))return single(main,'front-main','Wide disagrees · main only');
  if(stableMain&&!stableWide&&(main.confidence-wide.confidence>=.035||(prior?.sensorIds?.length===1&&prior.sensorIds[0]==='front-main'&&Math.abs(wide.crossTrackNormalized-mainPrior.crossTrackNormalized)>.22)))return single(main,'front-main','Wide disagrees · main only');
  if(stableWide&&!stableMain&&wide.confidence-main.confidence>=.035)return single(wide,'front-wide','Main disagrees · wide only');
  return {valid:false,reason:'Forward cameras disagree'};
 }
 const weight=wide.confidence/(main.confidence+wide.confidence)*.65;
 const combine=(a,b)=>a*(1-weight)+b*weight;
 const result={...main,sensorIds:['front-main','front-wide'],fusionStatus:'Combined',mainMeasurement:main,wideMeasurement:wide};
 for(const k of ['crossTrackNormalized','headingNormalized','offsetNormalized','centerX'])result[k]=combine(main[k],wide[k]);
 for(const k of ['farLeft','farRight','left','right'])result[k]={x:combine(main[k].x,wide[k].x),y:main[k].y};
 result.confidence=Math.min(main.confidence,wide.confidence);
 // Keep exact main-camera samples for the main overlay. Wide observation
 // samples are mapped back separately, never presented as main-camera paint.
 return result;
}
// A missing paint stripe can leave one boundary visible in both cameras.
// Use only a bounded previous complete corridor width, backed by two fresh
// observations of the same boundary. Never present the inferred side as paint.
export function inferObservedCorridor(main,wide,prior,age,speed){
 if(!main||!wide||!prior?.valid||!Number.isFinite(age)||age<0||age>.85||age*Math.max(0,speed||0)>18||main.side!==wide.side||Math.min(main.confidence,wide.confidence)<.31)return null;
 if(Math.abs(main.near.x-wide.near.x)>10||Math.abs(main.far.x-wide.far.x)>7)return null;
 const side=main.side,other=side==='left'?'right':'left',sign=side==='left'?1:-1,farKey=side==='left'?'farLeft':'farRight',otherFarKey=side==='left'?'farRight':'farLeft';
 const near={x:(main.near.x+wide.near.x)*.5,y:main.near.y},far={x:(main.far.x+wide.far.x)*.5,y:main.far.y};
 if(Math.abs(near.x-prior[side].x)>20||Math.abs(far.x-prior[farKey].x)>12)return null;
 const otherNear={x:near.x+sign*(prior.right.x-prior.left.x),y:near.y},otherFar={x:far.x+sign*(prior.farRight.x-prior.farLeft.x),y:far.y};
 const l=side==='left'?near:otherNear,r=side==='right'?near:otherNear,fl=side==='left'?far:otherFar,fr=side==='right'?far:otherFar;
 const span=l.y-fl.y,lm=(l.x-fl.x)/span,rm=(r.x-fr.x)/span;
 if(!(span>0&&lm<-.1&&rm>.1))return null;
 const lc=l.x-lm*l.y,rc=r.x-rm*r.y,vy=(lc-rc)/(rm-lm),vx=lm*vy+lc,center=(l.x+r.x)*.5,half=(r.x-l.x)*.5;
 const cross=(center-vx)/half,heading=(vx-160)/160;
 if(Math.abs(cross-prior.crossTrackNormalized)>.12||Math.abs(heading-prior.headingNormalized)>.08)return null;
 return {valid:true,partial:true,partialSide:side,sensorIds:['front-main','front-wide'],fusionStatus:'One measured boundary',confidence:Math.min(main.confidence,wide.confidence),crossTrackNormalized:cross,headingNormalized:heading,offsetNormalized:(center-160)/half,centerX:center,left:l,right:r,farLeft:fl,farRight:fr,leftSamples:side==='left'?main.samples:[],rightSamples:side==='right'?main.samples:[],wideObserved:wide};
}
// The narrower camera observes a distant corridor. It contributes only
// when its independently measured geometry is consistent with the current
// primary pair; do not average away a disagreement or invent missing paint.
export function includeNarrowLane(primary,narrow,prior=null){
 if(!narrow?.valid)return primary;
 if(primary?.valid){
  if(!consistent(narrow,primary,.35))return primary;
  const weight=.20*narrow.confidence/(primary.confidence+narrow.confidence);
  const blend=(a,b)=>a*(1-weight)+b*weight;
  return {...primary,sensorIds:[...primary.sensorIds,'front-narrow'],narrowMeasurement:narrow,headingNormalized:blend(primary.headingNormalized,narrow.headingNormalized),farLeft:{...primary.farLeft,x:blend(primary.farLeft.x,narrow.farLeft.x)},farRight:{...primary.farRight,x:blend(primary.farRight.x,narrow.farRight.x)}};
 }
 if(!['Both lane boundaries not visible','Low confidence','Main camera lane unavailable'].includes(primary?.reason)||!consistent(narrow,prior?.narrowMeasurement??prior,.42))return primary;
 return {...narrow,sensorIds:['front-narrow'],narrowMeasurement:narrow,fusionStatus:'Narrow observed corridor',leftSamples:[],rightSamples:[]};
}
// When resampling a narrow image into a wide raster, fine paint and glare
// can become aliasing artefacts. Fit the original narrow RGB pixels, project
// their measured line geometry through the known simulated camera optics,
// and only replace a low-confidence, implausibly narrow main corridor.
function nativeNarrowRecovery(primary,frame,prior,main,wide){
 const missing=!primary?.valid,conflict=primary?.reason==='Forward cameras disagree';
 if(!frame?.rgba)return null;
 if(missing&&!conflict){
  if(!['Inconsistent lane geometry','Both lane boundaries not visible','Low confidence'].includes(primary?.reason)||!prior?.valid||prior.partial||prior.confidence<.30)return null;
 }else if(!missing&&(primary.partial||primary.sensorIds?.includes('front-wide')||primary.confidence>=.42||width(primary)>235))return null;
 const native=detectLanePair(frame);
 if(!native.valid||native.confidence<(conflict?.30:.35)||native.leftSamples.length<6||native.rightSamples.length<6)return null;
 const project=p=>{const g=pixelGround(p,AP2_NARROW);return g&&groundPixel(g,AP2_MAIN);};
 const line=(a,b)=>{
  const f=project(a),n=project(b);if(!f||!n||n.y-f.y<18)return null;
  const m=(n.x-f.x)/(n.y-f.y),c=f.x-m*f.y;return {m,c,at:y=>({x:m*y+c,y})};
 };
 const l=line(native.farLeft,native.left),r=line(native.farRight,native.right);
 if(!l||!r||l.m>-.1||r.m<.1)return null;
 const farLeft=l.at(83),farRight=r.at(83),left=l.at(175),right=r.at(175),w=right.x-left.x,fw=farRight.x-farLeft.x;
 if(w<240||w>310||fw<32||fw>65||(!missing&&w-width(primary)<30))return null;
 const y=(l.c-r.c)/(r.m-l.m),vx=l.m*y+l.c,center=(left.x+right.x)/2;
 if(y<60||y>85)return null;
 const crossTrackNormalized=(center-vx)/(w/2),headingNormalized=(vx-160)/160;
 if(Math.abs(crossTrackNormalized)>.45)return null;
 if(conflict){
  const matches=lane=>lane?.valid&&!lane.partial&&lane.confidence>=.30&&Math.abs(crossTrackNormalized-lane.crossTrackNormalized)<.11&&Math.abs(headingNormalized-lane.headingNormalized)<.075&&Math.abs(w-width(lane))<width(lane)*.10&&Math.abs(fw-farWidth(lane))<farWidth(lane)*.15;
  const mainAgrees=matches(main),wideAgrees=matches(wide);
  if(mainAgrees===wideAgrees)return null;
  const confirmed=mainAgrees?main:wide,source=mainAgrees?'front-main':'front-wide';
  return {...confirmed,sensorIds:[source,'front-narrow'],fusionStatus:'Native narrow corroborated '+(mainAgrees?'main':'wide'),confidence:Math.min(confirmed.confidence,native.confidence),...(mainAgrees?{mainMeasurement:main}:{wideMeasurement:wide,leftSamples:[],rightSamples:[]}),narrowSamples:{left:native.leftSamples,right:native.rightSamples}};
 }

 if(missing){
  const pw=width(prior),pf=farWidth(prior);
  if(!Number.isFinite(pw)||!Number.isFinite(pf)||Math.abs(w-pw)>pw*.10||Math.abs(fw-pf)>pf*.15||Math.abs(crossTrackNormalized-prior.crossTrackNormalized)>.12||Math.abs(headingNormalized-prior.headingNormalized)>.08)return null;
 }else if(Math.abs(crossTrackNormalized-primary.crossTrackNormalized)<.18||native.confidence<primary.confidence+.035)return null;
 if(prior?.valid&&prior.confidence>=.40&&Math.abs(crossTrackNormalized-prior.crossTrackNormalized)>.20)return null;
 return {valid:true,sensorIds:['front-narrow'],fusionStatus:'Native narrow observed corridor',confidence:native.confidence,crossTrackNormalized,headingNormalized,offsetNormalized:(center-160)/(w/2),centerX:center,left,right,farLeft,farRight,leftSamples:[],rightSamples:[],narrowSamples:{left:native.leftSamples,right:native.rightSamples}};
}
export function createAP2Detector({onInvalid,useNarrow=false,usePartial=false,useContrast=false}={}){
 const rectify=createWideRectifier(),rectifyNarrow=useNarrow?createWideRectifier(AP2_MAIN,AP2_NARROW):null;let lastFull=null;
 return (bundle,prior)=>{
  const mainFrame=bundle.frames?.find(f=>f.id==='front-main'),wideFrame=rectify(bundle.frames?.find(f=>f.id==='front-wide'))??{};
  const a=detectLanePair(mainFrame,prior?.mainMeasurement??(prior?.sensorIds?.includes('front-main')?prior:null));
  const b=detectLanePair(wideFrame,prior?.wideMeasurement??(prior?.sensorIds?.includes('front-wide')?prior:null));
  let result=fuseLaneMeasurements(a,b,prior);
  if(rectifyNarrow){
   const narrowFrame=bundle.frames?.find(f=>f.id==='front-narrow');
   const restored=nativeNarrowRecovery(result,narrowFrame,prior,a,b);
   const n=restored?null:detectLanePair(rectifyNarrow(narrowFrame)??{},prior?.narrowMeasurement??prior);
   result=restored??includeNarrowLane(result,n,prior);
   if(!restored&&result.sensorIds?.includes('front-narrow')){
    const raw=pts=>pts.map(p=>{const g=pixelGround(p,AP2_MAIN);return g&&groundPixel(g,AP2_NARROW);}).filter(p=>p&&p.x>=0&&p.y>=0&&p.x<AP2_NARROW.width&&p.y<AP2_NARROW.rows);
    result.narrowSamples={left:raw(n.leftSamples),right:raw(n.rightSamples)};
   }
  }
  const plausibleFull=r=>r?.valid&&!r.partial&&width(r)>=236&&width(r)<=314&&farWidth(r)>=32&&farWidth(r)<=65;
  // In wet glare a spurious narrow fit can be coherent enough to report
  // valid yet poison the subsequent one-boundary recovery. Keep the last
  // full *measured* plausible corridor as a search hint only; all recovered
  // outputs still need actual fresh paint.
  const suspicious=useContrast&&result.valid&&!result.partial&&!plausibleFull(result)&&result.confidence<.46;
  if(useContrast&&(!result.valid||suspicious)&&lastFull&&Number.isFinite(bundle.time)&&bundle.time-lastFull.time>=0&&bundle.time-lastFull.time<=.45){
   const narrow=bundle.frames?.find(f=>f.id==='front-narrow');
   result=recoverContrastLane(mainFrame,rectifyNarrow?.(narrow),lastFull.lane)??(suspicious?{valid:false,reason:'Inconsistent lane geometry'}:result);
  }
  if(result.valid&&Number.isFinite(bundle.time)&&(!useContrast||plausibleFull(result)))lastFull={time:bundle.time,lane:result};
  if(usePartial&&!result.valid&&lastFull&&['Both lane boundaries not visible','Low confidence','Main camera lane unavailable'].includes(result.reason)){
   const hint=lastFull.lane,m=detectObservedBoundary(mainFrame,hint.mainMeasurement??hint),w=detectObservedBoundary(wideFrame,hint.wideMeasurement??hint);
   result=inferObservedCorridor(m,w,hint,bundle.time-lastFull.time,bundle.egoSpeed)??result;
  }
  if(!result.valid)onInvalid?.({time:bundle.time,frames:bundle.frames,prior,main:a,wide:b,result});
  if(result.sensorIds?.includes('front-wide')){
   const rawPoints=points=>points.map(p=>{const g=pixelGround(p,AP2_MAIN);return g&&groundPixel(g,AP2_WIDE);}).filter(p=>p&&p.x>=0&&p.y>=0&&p.x<AP2_WIDE.width&&p.y<AP2_WIDE.rows);
   result.wideSamples=result.partial?{left:result.partialSide==='left'?rawPoints(result.wideObserved.samples):[],right:result.partialSide==='right'?rawPoints(result.wideObserved.samples):[]}:{left:rawPoints(b.leftSamples),right:rawPoints(b.rightSamples)};
  }
  return result;
 };
}
