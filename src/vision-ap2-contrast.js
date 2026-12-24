import {detectLanePair} from './camera-lane-perception.js';
export function ridgeFrame(frame,{minContrast=9,polarity='both'}={}){
 const {rgba,width:w,height:h}=frame;if(!rgba)return null;
 const out=new Uint8ClampedArray(rgba.length),lum=new Float32Array(w);
 for(let y=Math.floor(h*.38);y<h;y++){
  const offset=y*w*4;for(let x=0;x<w;x++){const i=offset+x*4;lum[x]=.2126*rgba[i]+.7152*rgba[i+1]+.0722*rgba[i+2];}
  const d=Math.max(2,Math.round((y-h*.36)*.045)),h1=d+2;
  for(let x=h1;x<w-h1;x++){
   const v=lum[x],l=(lum[x-d]+lum[x-h1])*.5,r=(lum[x+d]+lum[x+h1])*.5;
   const positive=v-Math.max(l,r),negative=Math.min(l,r)-v;
   const contrast=polarity==='bright'?positive:polarity==='dark'?negative:Math.max(positive,negative);
   if(contrast<minContrast)continue;
   const i=offset+x*4;out[i]=out[i+1]=out[i+2]=255;out[i+3]=255;
  }
 }
 return {...frame,rgba:out};
}
function agrees(a,b){
 return a?.valid&&b?.valid&&Math.abs(a.crossTrackNormalized-b.crossTrackNormalized)<.09&&Math.abs(a.headingNormalized-b.headingNormalized)<.06&&Math.abs((a.right.x-a.left.x)-(b.right.x-b.left.x))<25&&Math.abs((a.farRight.x-a.farLeft.x)-(b.farRight.x-b.farLeft.x))<9;
}
export function recoverContrastLane(main,narrow,prior){
 if(!prior?.valid||prior.partial||!main?.rgba||prior.confidence<.30)return null;
 const thresholds=[6,12,18];
 const measure=(f,minContrast)=>{const r=detectLanePair(ridgeFrame(f,{minContrast}),prior);return r.valid&&r.confidence>=.30&&r.right.x-r.left.x>=236&&r.right.x-r.left.x<=314&&r.farRight.x-r.farLeft.x>=32&&r.farRight.x-r.farLeft.x<=65&&Math.abs(r.crossTrackNormalized-prior.crossTrackNormalized)<.22&&Math.abs(r.headingNormalized-prior.headingNormalized)<.13?r:null;};
 const done=result=>result?{...result,sensorIds:['front-main'],fusionStatus:'Current contrast-recovered lane paint'}:null;
 const a=[],n=[];let i=0;
 // The original selection prefers the earliest valid main threshold
 // corroborated by any narrow threshold. When its first candidate matches,
 // later measurements cannot change the answer, so avoid them entirely.
 for(;i<thresholds.length;i++){const r=measure(main,thresholds[i]);if(r){a.push(r);i++;break;}}
 if(!a.length)return null;
 if(narrow?.rgba)for(const t of thresholds){const r=measure(narrow,t);if(r){if(agrees(a[0],r))return done(a[0]);n.push(r);}}
 for(;i<thresholds.length;i++){const r=measure(main,thresholds[i]);if(r){if(n.some(y=>agrees(r,y)))return done(r);a.push(r);}}
 return done(a.find((x,i)=>a.some((y,j)=>i!==j&&agrees(x,y))));
}
