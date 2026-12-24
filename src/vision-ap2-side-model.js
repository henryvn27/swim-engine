// Pixel-only experimental traffic observation in SWIM's virtual camera rig.
// Crop hypotheses use fixed camera calibration, never live actor coordinates.
// A positive can supplement the existing near-side veto; a negative is NOT
// proof of an empty lane. Training and evaluation use synthetic game pixels.
import model from './models/ap2-side-camera-v4.json' with {type:'json'};
export const sideModelMetadata=Object.freeze({...model.report});
const W=96,H=54,NX=20,NY=16,RAD=Math.PI/180,F=Math.fround,PI=F(Math.PI);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function sideCropBox(side,kind,gap){
 const pos=kind==='pillar'?[side*.94,1.19,.03]:[side*.95,.78,-1.05],yaw=-side*(kind==='pillar'?65:136)*RAD,pitch=-4*RAD,f=W*.5/Math.tan((kind==='pillar'?92:100)*RAD/2);
 const points=[];
 for(const dx of [-.95,.95])for(const dy of [0,1.65])for(const dz of [-2.35,2.35]){
  const x=side*3.7+dx-pos[0],y=dy-pos[1],z=-gap+dz-pos[2];
  const cx=Math.cos(yaw)*x-Math.sin(yaw)*z,z1=Math.sin(yaw)*x+Math.cos(yaw)*z;
  const cy=Math.cos(pitch)*y+Math.sin(pitch)*z1,cz=-Math.sin(pitch)*y+Math.cos(pitch)*z1;
  if(cz<-.3)points.push([W*.5+f*cx/-cz,H*.5-f*cy/-cz]);
 }
 if(points.length<4)return null;
 const x0=Math.max(0,Math.floor(Math.min(...points.map(p=>p[0]))-1)),y0=Math.max(0,Math.floor(Math.min(...points.map(p=>p[1]))-1)),x1=Math.min(W,Math.ceil(Math.max(...points.map(p=>p[0]))+1)),y1=Math.min(H,Math.ceil(Math.max(...points.map(p=>p[1]))+1));
 return x1-x0>=4&&y1-y0>=3&&(x1-x0)*(y1-y0)>=12?[x0,y0,x1,y1]:null;
}
const boxes=new Map();
for(const side of [-1,1])for(const kind of ['pillar','repeater'])boxes.set(side+kind,model.gaps.map(gap=>({gap,box:sideCropBox(side,kind,gap)})).filter(v=>v.box));
function filter(src,dst){
 const scale=src/dst,r=Math.max(1,scale),ret=[];
 for(let i=0;i<dst;i++){
  const c=(i+.5)*scale,weights=[];let sum=0;
  for(let j=Math.max(0,Math.floor(c-r+.5));j<Math.min(src,Math.floor(c+r+.5));j++){
   const weight=Math.max(0,1-Math.abs(j+.5-c)/r);if(weight){weights.push([j,weight]);sum+=weight;}
  }
  ret.push(weights.map(([j,v])=>[j,v/sum]));
 }
 return ret;
}
function features(rgb,box,side){
 const [x0,y0,x1,y1]=box,w=x1-x0,h=y1-y0,xf=filter(w,NX),yf=filter(h,NY),horiz=new Uint8Array(h*NX*3),patch=new Float32Array(NX*NY*3),gray=new Float32Array(NX*NY);
 for(let y=0;y<h;y++)for(let x=0;x<NX;x++)for(let k=0;k<3;k++){
  let sum=0;for(const [sx,a] of xf[x])sum+=rgb[((y+y0)*W+x0+sx)*3+k]*a;
  horiz[(y*NX+x)*3+k]=Math.round(sum);
 }
 for(let y=0;y<NY;y++)for(let x=0;x<NX;x++)for(let k=0;k<3;k++){
  const px=side<0?NX-1-x:x;let sum=0;for(const [sy,a] of yf[y])sum+=horiz[(sy*NX+px)*3+k]*a;
  patch[(y*NX+x)*3+k]=Math.round(sum)/255;
 }
 for(let i=0;i<NX*NY;i++)gray[i]=F(F(F(patch[i*3]*F(.2126))+F(patch[i*3+1]*F(.7152)))+F(patch[i*3+2]*F(.0722)));
 const out=[];
 for(let y=0;y<NY;y+=4)for(let x=0;x<NX;x+=5){
  const hist=new Float64Array(8);let mag=0,g=0,g2=0,chroma=0;
  for(let j=y;j<y+4;j++)for(let k=x;k<x+5;k++){
   const i=j*NX+k,dx=k>0&&k<NX-1?F(F(gray[i+1]-gray[i-1])*.5):0,dy=j>0&&j<NY-1?F(F(gray[i+NX]-gray[i-NX])*.5):0,m=F(Math.sqrt(F(F(dx*dx)+F(dy*dy)))),raw=F(Math.atan2(dy,dx)),angle=raw<0?F(raw+PI):raw%PI,bin=Math.min(7,Math.floor(F(F(angle/PI)*8)));
   hist[bin]+=m;mag+=m;g+=gray[i];g2+=gray[i]*gray[i];const r=patch[i*3],v=patch[i*3+1],b=patch[i*3+2];chroma+=Math.max(r,v,b)-Math.min(r,v,b);
  }
  for(const v of hist)out.push(v/Math.max(.04,mag));out.push(mag/20,g/20,Math.sqrt(Math.max(0,g2/20-(g/20)**2)),chroma/20);
 }
 return out;
}
function probability(feat){
 const h=model.hiddenBias.slice();
 for(let i=0;i<feat.length;i++){const z=clamp((feat[i]-model.mean[i])/model.std[i],-5,5),row=model.hiddenWeights[i];for(let j=0;j<h.length;j++)h[j]+=row[j]*z;}
 let logit=model.bias;for(let j=0;j<h.length;j++)logit+=Math.tanh(h[j])*model.outputWeights[j];return 1/(1+Math.exp(-clamp(logit,-30,30)));
}
export function scoreSidePatches(frame,side){
 const kind=frame?.id?.split('-').at(-1),hypotheses=boxes.get(side+kind);
 if(!hypotheses||frame.rgb?.length!==W*H*3)return[];
 return hypotheses.map(({gap,box})=>({gap,box,score:probability(features(frame.rgb,box,side))}));
}
// Repeater/pillar crops may overlap the opposite carriageway or a roadside
// barrier because an entire projected vehicle-sized volume is classified.
// A lower-confidence distant hypothesis with clearly visible yellow shoulder
// paint and a completely unobstructed, locally matching road-contact strip
// is not enough to assert a vehicle in the target lane. This is an image-only
// veto on that hypothesis, NOT proof of lane clearance. Retain strong, near,
// clipped, visually ambiguous and all alternative vehicle hypotheses.
function clearShoulderContact(rgb,hypothesis){
 const {gap,box,score}=hypothesis,[x0,y0,x1,y1]=box,h=y1-y0;
 if(score>=.95 || Math.abs(gap)<5 || y1>=53 || h<8)return false;
 const index=(x,y)=>(y*W+x)*3;
 const lum=(x,y)=>{const i=index(x,y);return (rgb[i]*.2126+rgb[i+1]*.7152+rgb[i+2]*.0722)/255};
 let yellow=0,edges=0,vertical=0,delta=0,n=0;
 for(let y=Math.floor(y0+h*.4);y<Math.min(H,y1);y++)for(let x=Math.max(0,x0-2);x<Math.min(W,x1+2);x++){
  const i=index(x,y),r=rgb[i]/255,g=rgb[i+1]/255,b=rgb[i+2]/255;
  if(y>=y0+h*.55 && r>.45 && g>.4 && Math.min(r,g)-b>.10 && Math.abs(r-g)<.2)yellow++;
 }
 if(yellow<2)return false;
 for(let y=Math.max(1,y0+Math.floor(h*.8));y<Math.min(H-1,y0+Math.ceil(h));y++){
  const bg=[];
  for(let x=Math.max(0,x0-5);x<x0;x++)bg.push(lum(x,y));
  for(let x=x1;x<Math.min(W,x1+5);x++)bg.push(lum(x,y));
  if(!bg.length)return false;
  bg.sort((a,b)=>a-b);const median=bg[Math.floor(bg.length/2)];
  for(let x=Math.max(1,x0);x<Math.min(W-1,x1);x++){
   const v=lum(x,y),d=Math.abs(v-median);
   if(d>=.05)return false;
   const dx=Math.abs(lum(x+1,y)-lum(x-1,y)),dy=Math.abs(lum(x,y+1)-lum(x,y-1));
   delta+=d;vertical+=dy;edges+=dx>.10||dy>.10?1:0;n++;
  }
 }
 return n>0 && delta/n<=.008 && vertical/n<=.024 && edges/n<=.06;
}
export function observeSideFrame(frame,side){
 const scores=scoreSidePatches(frame,side);if(!scores.length)return null;
 const best=scores.reduce((a,b)=>a.score>b.score?a:b);
 const accepted=scores.filter(v=>v.score>=model.report.threshold&&!clearShoulderContact(frame.rgb,v));
 const observed=accepted.length?accepted.reduce((a,b)=>a.score>b.score?a:b):best;
 return {camera:frame.id,time:frame.time,score:observed.score,gap:observed.gap,box:observed.box,occupied:accepted.length>0};
}
export function downsampleSideRGBA(rgba,width,height,flipped=false){
 if(rgba?.length!==width*height*4)return null;
 const rgb=new Uint8Array(W*H*3);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const sx=Math.floor((x+.5)*width/W),sy=Math.floor((y+.5)*height/H),i=((flipped?height-sy-1:sy)*width+sx)*4,j=(y*W+x)*3;
  rgb[j]=rgba[i];rgb[j+1]=rgba[i+1];rgb[j+2]=rgba[i+2];
 }
 return rgb;
}
