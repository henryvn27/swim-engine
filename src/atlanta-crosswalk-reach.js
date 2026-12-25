import {crosswalkBands} from './atlanta-crosswalk-style.js';
// Approximate observed painted-corridor endpoints, read from the 2024 public
// Fulton County orthophoto at 0.1m/px. These are not road width or survey
// overrides. Only three clearly visible corridors have sufficient modeled
// same-level fan support; all others retain the previous bounded paint.
const reviewed=Object.freeze({
 '3958109775':{junction:'69168618',way:'629238271',point:[-72.20,-793.29],ends:[[-76.94,-794.52],[-65.24,-790.42]]},
 '12881952259':{junction:'69168618',way:'133115165',point:[-63.59,-813.28],ends:[[-69.84,-816.82],[-58.64,-810.32]]},
 '7693935595':{junction:'69292799',way:'44163840',point:[1460.17,-625.84],ends:[[1460.49,-631.66],[1460.69,-620.96]]},
});
const pad=.35,EPS=1e-7;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],unit=a=>{const m=Math.hypot(...a);return m>EPS?a.map(v=>v/m):null;};
const xz=p=>[p[0],p[2]],mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const cross=(a,b,c)=>(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
const area=p=>Math.abs(p.reduce((s,v,i)=>{const a=p[0],b=p[(i+1)%p.length];return s+(v[0]-a[0])*(b[2]-a[2])-(v[2]-a[2])*(b[0]-a[0]);},0))/2;
const center=row=>[(row[0][0]+row[1][0])/2,(row[0][2]+row[1][2])/2];
const across=row=>unit(sub(xz(row[1]),xz(row[0])));
function clipTriangle(subject,clip){
 let poly=subject,sign=Math.sign(cross(...clip));if(!sign)return [];
 for(let i=0;i<3&&poly.length;i++){
  const a=clip[i],b=clip[(i+1)%3],out=[];
  for(let j=0;j<poly.length;j++){
   const p=poly[j],q=poly[(j+1)%poly.length],u=cross(a,b,p)*sign,v=cross(a,b,q)*sign;
   if(u>=-EPS)out.push(p);
   if(u>EPS&&v<-EPS||u<-EPS&&v>EPS)out.push(mix(p,q,u/(u-v)));
  }
  poly=out;
 }
 return poly;
}
function onPlane(p,f){
 const [a,b,c]=f,d=cross(a,b,c);if(Math.abs(d)<EPS)return null;
 const u=cross(p,b,c)/d,v=cross(a,p,c)/d,w=1-u-v;
 return [p[0],a[1]*u+b[1]*v+c[1]*w+.026,p[2]];
}
// Intersect against actual non-overlapping fan triangles. Accept only complete
// coverage, then emit the clipped pieces on each original triangle's exact
// plane. This avoids floating/sunken paint across a grade seam or accepting
// merely supported vertices with an unsupported interior.
export function supportedPaint(subject,faces,emit){
 const target=area(subject);if(target<EPS)return null;let covered=0,out=[];
 for(const f of faces){const poly=clipTriangle(subject,f),a=area(poly);if(a<EPS)continue;covered+=a;
  if(emit)for(let i=1;i<poly.length-1;i++){
   const p=onPlane(poly[0],f),q=onPlane(poly[i],f),r=onPlane(poly[i+1],f);if(!p||!q||!r||Math.abs(cross(p,q,r))<EPS)continue;
   out.push(...p,...(cross(p,q,r)<0?q:r),...(cross(p,q,r)<0?r:q));
  }
 }
 return Math.abs(covered-target)<=Math.max(1e-5,target*1e-5)?out:null;
}
export function paintOverlapArea(subject,faces){return faces.reduce((sum,face)=>sum+area(clipTriangle(subject,face)),0);}
export function buildReviewedCrosswalk({control,junction,roadWay,layer=0,elevated=false,style,sample,vertices}){
 const ref=reviewed[String(control?.id)];
 if(!ref||!control?.point||Math.hypot(...sub(control.point,ref.point))>1||String(junction)!==ref.junction||String(roadWay)!==ref.way||layer!==0||elevated||!style?.kind?.startsWith('ladder'))return null;
 const middle=sample(0);if(!middle)return null;const normal=across(middle),c=center(middle);if(!normal)return null;
 const source=unit(sub(ref.ends[1],ref.ends[0])),forward=[-normal[1],normal[0]];
 if(!source||Math.abs(dot(source,normal))<Math.cos(8*Math.PI/180))return null;
 const photoCenter=ref.ends[0].map((v,i)=>(v+ref.ends[1][i])/2);
 if(Math.abs(dot(sub(photoCenter,control.point),forward))>.8)return null;
 const oldWidth=Math.hypot(...sub(xz(middle[1]),xz(middle[0])));
 const [left,right]=ref.ends.map(p=>dot(sub(p,c),normal)).sort((a,b)=>a-b),lo=left+pad,hi=right-pad,width=hi-lo;
 // Do not narrow a previously mapped crossing, expand only into a visibly
 // documented corridor, and never use the entire oversized synthetic fan.
 if(lo>-.5*oldWidth-.15||hi<.5*oldWidth+.15||width>Math.min(16,oldWidth*2.25)||width<oldWidth+.3||Math.abs((lo+hi)/2)>2.5)return null;
 const row=offset=>{
  const q=sample(offset);if(!q)return null;const n=across(q);if(!n||dot(n,normal)<Math.cos(5*Math.PI/180))return null;
  const w=Math.hypot(...sub(xz(q[1]),xz(q[0])));if(w<EPS)return null;
  return [mix(q[0],q[1],.5+lo/w),mix(q[0],q[1],.5+hi/w)];
 };
 const faces=Array.from({length:vertices.length/9},(_,i)=>[vertices.slice(i*9,i*9+3),vertices.slice(i*9+3,i*9+6),vertices.slice(i*9+6,i*9+9)]);
 const a=row(-1.26),b=row(1.26);if(!a||!b||supportedPaint([a[0],a[1],b[0]],faces,false)===null||supportedPaint([a[1],b[1],b[0]],faces,false)===null)return null;
 const mark=[];
 for(const band of crosswalkBands(style,width)){
  const l=row(band.lo),r=row(band.hi);if(!l||!r)return null;
  for(const [u,v]of band.across){
   const p=mix(l[0],l[1],u),q=mix(l[0],l[1],v),s=mix(r[0],r[1],u),t=mix(r[0],r[1],v);
   for(const tri of [[p,q,s],[q,t,s]]){const result=supportedPaint(tri,faces,true);if(result===null)return null;mark.push(...result);}
  }
 }
 return mark.length?{vertices:mark,spanSource:'fulton-2024-reviewed-corridor',referenceWidth:Math.abs(right-left),modelWidth:width}:null;
}
