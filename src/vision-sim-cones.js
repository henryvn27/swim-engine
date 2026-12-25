// SWIM browser-game camera visualization only. Original RGB-based detector for
// the game's orange/reflective-band cone model; not a real-driving detector.
// No actor IDs, scene transforms, map truth, depth, or actuation authority.
const orange=(r,g,b)=>r>=70&&r-g>=20&&g-b>=9&&g<r*.74&&b<g*.76;
const band=(r,g,b)=>r>=110&&g>=85&&b>=62&&g>=r*.71&&b>=r*.45&&r-g<58;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function detectSimulatedCones(frame){
 const {width:w,height:h,rgba:p}=frame??{};
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<16||h<16||w>1024||h>512||!p||p.length!==w*h*4)return [];
 const count=w*h,labels=new Uint8Array(count),queue=new Int32Array(count),components=[];
 for(let i=0;i<count;i++){const k=i*4;if(orange(p[k],p[k+1],p[k+2]))labels[i]=1;}
 // Find compact orange pieces, with 8-neighborhood support for antialiasing.
 for(let i=0;i<count;i++){
  if(labels[i]!==1)continue;
  queue[0]=i;labels[i]=2;let head=0,tail=1,x0=w,y0=h,x1=0,y1=0;
  while(head<tail){const k=queue[head++],x=k%w,y=(k/w)|0;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
   for(let yy=Math.max(0,y-1);yy<=Math.min(h-1,y+1);yy++)for(let xx=Math.max(0,x-1);xx<=Math.min(w-1,x+1);xx++){const j=yy*w+xx;if(labels[j]===1){labels[j]=2;queue[tail++]=j;}}
  }
  if(tail>=1&&x1-x0<.18*w&&y1-y0<.45*h)components.push({x0,x1,y0,y1,n:tail});
 }
 // A thin white stripe can break the orange silhouette into two components.
 // Reassemble only vertically adjacent pieces with horizontally compatible
 // support, not arbitrary orange pixels in nearby signs/cars.
 const compact=components.filter(c=>c.x1-c.x0<36&&c.y1-c.y0<76).slice(0,180),candidates=[];
 for(let i=0;i<compact.length;i++){
  const a=compact[i];candidates.push(a);
  for(let j=i+1;j<compact.length;j++){
   const b=compact[j],upper=a.y0<b.y0?a:b,lower=upper===a?b:a,gap=lower.y0-upper.y1-1;
   if(gap<0||gap>Math.max(3,Math.round((lower.y1-lower.y0+upper.y1-upper.y0+2)*.35)))continue;
   const uw=upper.x1-upper.x0+1,lw=lower.x1-lower.x0+1,overlap=Math.min(upper.x1,lower.x1)-Math.max(upper.x0,lower.x0)+1;
   if((upper.n===1&&lw>7)||overlap<Math.max(1,Math.min(uw,lw)*.40)||Math.abs((upper.x0+upper.x1)-(lower.x0+lower.x1))/2>Math.max(2,lw*.30))continue;
   candidates.push({x0:Math.min(a.x0,b.x0),x1:Math.max(a.x1,b.x1),y0:upper.y0,y1:lower.y1,n:a.n+b.n});
  }
 }
 const observations=[];
 for(const c of candidates){const {x0,x1,y0,y1}=c,bw=x1-x0+1,bh=y1-y0+1,ratio=bh/bw;
  if(x0<1||x1>=w-1||y0<1||y1>=h-1||bw<2||bh<6||ratio<1.05||ratio>5.8||c.n<Math.max(5,bw*bh*.16))continue;
  const rows=[];
  for(let y=y0;y<=y1;y++){
   let lo=w,hi=-1,n=0,white=0,whiteSum=0;
   for(let x=x0;x<=x1;x++){const k=(y*w+x)*4;if(labels[y*w+x]===2){lo=Math.min(lo,x);hi=Math.max(hi,x);n++;}else if(band(p[k],p[k+1],p[k+2])){white++;whiteSum+=x;}}
   rows.push({n,span:hi>=lo?hi-lo+1:0,white,whiteSum});
  }
  const mean=arr=>arr.reduce((v,r)=>v+r.span,0)/Math.max(1,arr.length),u=mean(rows.slice(0,Math.max(1,Math.ceil(bh*.26)))),l=mean(rows.slice(Math.floor(bh*.68)));
  // A visible cone has a tapering orange tip and a broader lower body.
  if(u>l*.84+.1||l<1.65)continue;
  let stripe=0;const runs=[];
  for(let i=Math.max(1,Math.floor(bh*.17));i<=Math.min(bh-2,Math.ceil(bh*.66));i++){
   const row=rows[i],prior=rows.slice(0,i),later=rows.slice(i+1);
   if(!prior.some(r=>r.n>0)||!later.some(r=>r.n>0))continue;
   const local=row.n+row.white;if(row.white>=Math.max(1,Math.round(local*.26))&&row.white>=bw*.12&&row.n<=Math.max(1,Math.floor(l*.83))){stripe=Math.max(stripe,row.white/Math.max(1,local));const last=runs.at(-1);if(last&&last.end>=i-2){last.end=i;last.pixels+=row.white;last.sum+=row.whiteSum;}else runs.push({end:i,pixels:row.white,sum:row.whiteSum});}
  }
  if(stripe<.25)continue; // no unverified orange-only or fully occluded object
  const confidence=clamp(.55+.22*stripe+.23*(1-u/Math.max(1,l)),0,.98);
  // Two laterally separated stripe runs in one touching orange mass are
  // an unresolved cone group, never a confident individual instance.
  const ambiguous=runs.some((a,i)=>a.pixels>=2&&runs.slice(i+1).some(b=>b.pixels>=2&&Math.abs(a.sum/a.pixels-b.sum/b.pixels)>Math.max(1,bw*.12)));
  observations.push({kind:ambiguous?'cone-cluster':'cone',box:[x0,y0,x1,y1],confidence:ambiguous?Math.min(.72,confidence):confidence});
 }
 // Retain one strongest overlapping candidate; exact opaque object silhouette
 // is not assumed. The annotation bounds *visible orange body* pixels only.
 observations.sort((a,b)=>b.confidence-a.confidence||(b.box[3]-b.box[1])-(a.box[3]-a.box[1]));
 const accepted=[];
 for(const a of observations){const [x,y,r,b]=a.box;if(accepted.some(v=>{const [u,t,s,q]=v.box;const overlap=Math.max(0,Math.min(r,s)-Math.max(x,u)+1)*Math.max(0,Math.min(b,q)-Math.max(y,t)+1);return overlap>=.45*Math.min((r-x+1)*(b-y+1),(s-u+1)*(q-t+1));}))continue;accepted.push(a);if(accepted.length>=18)break;}
 return accepted.sort((a,b)=>a.box[0]-b.box[0]||a.box[1]-b.box[1]);
}
export function observeSimulatedCones(frame,now=frame?.time){
 if(!Number.isFinite(frame?.time)||!Number.isFinite(now)||frame.time>now+.02||now-frame.time>.35)return [];
 return detectSimulatedCones(frame).map(value=>({...value,time:frame.time,sensorId:frame.id??null}));
}
// Display-only markup shared by the calibration board and optional sensor UI.
// Numeric fields are validated before rendering, labels are fixed and cannot
// present arbitrary source text or imply a detected range/control command.
export function simulatedConeSvg(observations){
 return (observations??[]).flatMap(v=>{
  const box=v?.box;if(!Array.isArray(box)||box.length!==4||!box.every(Number.isFinite))return [];
  const [x,y,r,b]=box.map(Math.round);if(x<0||y<0||r<x||b<y||r>=320||b>=180)return [];
  const cluster=v.kind==='cone-cluster';if(!cluster&&v.kind!=='cone')return [];
  return `<g class="vision-camera-cone${cluster?' is-cluster':''}"><rect x="${x-.5}" y="${y-.5}" width="${r-x+1}" height="${b-y+1}"/><text x="${x}" y="${Math.max(8,y-2)}">${cluster?'Cones':'Cone'}</text></g>`;
 }).join('');
}
