// Fit a shared, curved corridor to actual native narrow RGB paint rows.
// The near-camera geometry anchors the lane; candidate curvature must be
// supported by fresh distant paint on both boundaries, not by a radar car.
import {pixelGround,groundPixel,AP2_MAIN,AP2_NARROW} from './vision-ap2-fusion.js';
const at=(a,b,y)=>a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y);
const limit=(x,a,b)=>Math.max(a,Math.min(b,x));
export function observeDistantCorridor(frame,main,{oneSideCaution=false}={}){
 if(!frame?.rgba||frame.width!==320||frame.height!==180||!main?.valid||main.partial||main.confidence<.30)return null;
 const plain=(y)=>{const l=pixelGround({x:at(main.farLeft,main.left,y),y},AP2_MAIN),r=pixelGround({x:at(main.farRight,main.right,y),y},AP2_MAIN);return l&&r?{x:(l.x+r.x)/2,z:(l.z+r.z)/2,w:r.x-l.x}:null;};
 const a=plain(125),b=plain(90);if(!a||!b||b.z-a.z<4||a.w<2.8||a.w>4.6||Math.abs(a.w-b.w)>.75)return null;
 const width=(a.w+b.w)/2,slope=(b.x-a.x)/(b.z-a.z),base=z=>a.x+slope*(z-a.z);
 if(Math.abs(slope)>.25)return null;
 const rows=[],p=frame.rgba,w=frame.width;
 for(let y=73;y<=140;y++){
  const g=pixelGround({x:160,y},AP2_NARROW);if(!g||g.z<10||g.z>70)continue;
  const hits=[],lum=x=>{const i=(y*w+x)*4;return .2126*p[i]+.7152*p[i+1]+.0722*p[i+2];};
  for(let x=4;x<w-4;x++){const i=(y*w+x)*4,v=lum(x);if(v<105||v-Math.max(lum(x-3),lum(x+3))<19||Math.max(p[i],p[i+1],p[i+2])-Math.min(p[i],p[i+1],p[i+2])>=45||v<lum(x-1)||v<lum(x+1))continue;hits.push(x);}
  if(hits.length)rows.push({z:g.z,y,hits});
 }
 const candidates=[];
 for(let k=-.004;k<=.00401;k+=.00015){
  let score=0,lCount=0,rCount=0,farL=0,farR=0,maxL=0,maxR=0;
  const center=z=>base(z)+k*Math.max(0,z-12)**2;
  for(const {z,y,hits} of rows){
   const l=groundPixel({x:center(z)-width/2,z},AP2_NARROW),r=groundPixel({x:center(z)+width/2,z},AP2_NARROW);
   if(!l||!r)continue;
   const tolerance=limit((r.x-l.x)*.10,1.8,5), dl=Math.min(...hits.map(x=>Math.abs(x-l.x))),dr=Math.min(...hits.map(x=>Math.abs(x-r.x)));
   const weight=z>26?2.5:1;
   if(dl<tolerance){score+=weight*(1-dl/tolerance);lCount++;if(z>30){farL++;maxL=Math.max(maxL,z);}}
   if(dr<tolerance){score+=weight*(1-dr/tolerance);rCount++;if(z>30){farR++;maxR=Math.max(maxR,z);}}
  }
  const full=lCount>=5&&rCount>=5&&farL>=3&&farR>=3&&score>=35;
  // AP3 caution only: both near boundaries remain strongly observed,
  // while glare can erase the distant dash on one side. A straight
  // continuation with multiple native pixels on the other side can
  // classify exterior returns ONLY on that independently supported side.
  const supportedSide=oneSideCaution&&!full&&Math.abs(k)<=.0005&&lCount>=10&&rCount>=10&&score>=55&&Math.min(farL,farR)>=1&&Math.max(farL,farR)>=8?(farL>farR?'left':'right'):null;
  if(full||supportedSide)candidates.push({k,score,lCount,rCount,farL,farR,far:supportedSide?(supportedSide==='left'?maxL:maxR):Math.min(maxL,maxR),center,supportedSide});
 }
 candidates.sort((a,b)=>b.score-a.score);const best=candidates[0];if(!best)return null;
 const alternate=candidates.find(c=>Math.abs(c.k-best.k)>.0007);
 if(alternate&&alternate.score>best.score*.88)return null;
 return {...best,width,position(x,z){if(z<12||z>Math.min(75,best.far+8))return null;const u=(x-best.center(z))/width+.5;if(best.supportedSide&&(best.supportedSide==='left'?u>1.065:u<-.065))return null;return u;}};
}
