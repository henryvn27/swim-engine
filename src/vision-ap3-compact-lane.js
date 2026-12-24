// An intentional crossing can leave the far outside stripe and the nearest
// shared dash with only a short common measured depth. Fit each actual paint
// support independently in calibrated ground coordinates rather than forcing
// an unstable two-point slope from that short overlap.
import {pixelGround,AP2_MAIN} from './vision-ap2-fusion.js';
export function compactGroundLane(target){
 if(!target?.available||target.partial||!(target.confidence>=.60))return null;
 const fit=(mark,minDepth,allowHorizon=false)=>{
  if(!Array.isArray(mark?.samples)||mark.samples.length<12||new Set(mark.samples.map(p=>p?.y)).size!==mark.samples.length)return null;
  if(mark.samples.some(p=>!Number.isFinite(p?.x)||!Number.isFinite(p?.y)||p.x<0||p.x>=320||p.y<0||p.y>=180))return null;
  const measured=mark.samples.map(p=>({pixel:p,ground:pixelGround(p,AP2_MAIN)})),invalid=measured.filter(v=>!v.ground||!Number.isFinite(v.ground.x)||!Number.isFinite(v.ground.z));
  // One actual far-edge outside sample can reach the optical horizon.
  // It contributes no metric evidence; retain only finite actual support.
  // Never discard an interior sample or weaken the fit/residual gates.
  if(invalid.length&&(!allowHorizon||invalid.length!==1||measured.some(v=>v.ground&&v.pixel.y<invalid[0].pixel.y)))return null;
  const pts=measured.map(v=>v.ground).filter(Boolean);
  if(pts.length<12)return null;
  const min=Math.min(...pts.map(p=>p.z)),max=Math.max(...pts.map(p=>p.z));
  if(max-min<minDepth||min>10)return null;
  const z=pts.reduce((a,p)=>a+p.z,0)/pts.length,x=pts.reduce((a,p)=>a+p.x,0)/pts.length;
  const den=pts.reduce((a,p)=>a+(p.z-z)**2,0);if(!den)return null;
  const slope=pts.reduce((a,p)=>a+(p.z-z)*(p.x-x),0)/den;
  const line=d=>x+slope*(d-z),residuals=pts.map(p=>Math.abs(p.x-line(p.z)));
  if(Math.abs(slope)>.25||Math.max(...residuals)>.12||Math.sqrt(residuals.reduce((a,e)=>a+e*e,0)/pts.length)>.06)return null;
  return {min,max,slope,line};
 };
 const inner=fit(target.inner,2),outer=fit(target.outer,10,true);if(!inner||!outer||Math.abs(inner.slope-outer.slope)>.025)return null;
 const near=Math.max(inner.min,outer.min),far=Math.min(inner.max,outer.max);if(far-near<.75||near>8)return null;
 const signed=z=>outer.line(z)-inner.line(z),a=signed(near),b=signed(far);
 if(Math.sign(a)!==Math.sign(b)||[Math.abs(a),Math.abs(b)].some(w=>w<3.45||w>4.1)||Math.abs(a-b)>.10)return null;
 const center=z=>(inner.line(z)+outer.line(z))*.5,heading=(inner.slope+outer.slope)*.5;
 // Offset uses the supported near midpoint and fitted local heading. Do
 // not fabricate pixel samples or annotate unobserved stretches.
 return {pose:{offset:center(near)-heading*near,heading,near:{x:center(near),z:near},far:{x:center(far),z:far}},width:{near:Math.abs(a),far:Math.abs(b)},direction:a>0?'right':'left'};
}
