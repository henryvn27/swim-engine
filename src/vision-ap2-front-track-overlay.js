// RGB-supported projection of an actual simulated radar-associated lead.
// Does not use a scene object ID, model transform, or an omniscient 3D box.
// This is a local simulation visualization, not Tesla proprietary software.
const RAD=Math.PI/180;
function project(x,y,z,c,width,height){
 const [ox,oy,oz]=c.position,p=c.pitch*RAD,a=c.yaw*RAD,f=width*.5/Math.tan(c.hfov*RAD*.5);
 const dx=x-ox,dy=y-oy,dz=-z-oz,cx=Math.cos(a)*dx-Math.sin(a)*dz,z1=Math.sin(a)*dx+Math.cos(a)*dz;
 const cy=Math.cos(p)*dy+Math.sin(p)*z1,cz=-Math.sin(p)*dy+Math.cos(p)*z1;
 if(cz>=-.05)return null;return{x:width*.5+f*cx/-cz,y:height*.5-f*cy/-cz};
}
export function imageSupportedLead(frame,config,association,now){
 const lead=association?.lead,range=lead?.rangeM,bearing=lead?.bearingDeg;
 if(association?.status!=='tracked'||!lead||lead.returnCount<2||!Number.isFinite(now)||!Number.isFinite(association.time)||!Number.isFinite(frame?.time)||frame.time>now+.02||association.time>now+.02||Math.abs(frame.time-association.time)>.18||now-frame.time>.35||!Number.isFinite(range)||range<2||range>90||!Number.isFinite(bearing))return null;
 const {width,height,rgba}=frame;if(!rgba||rgba.length!==width*height*4)return null;
 const x=range*Math.sin(bearing*RAD),z=range*Math.cos(bearing*RAD)+2.28,halfWidth=.98;
 const bottom=project(x,0,z,config,width,height),top=project(x,1.58,z,config,width,height),left=project(x-halfWidth,.75,z,config,width,height),right=project(x+halfWidth,.75,z,config,width,height);
 if(!bottom||!top||!left||!right)return null;
 const w=Math.abs(right.x-left.x),h=bottom.y-top.y;if(w<7||h<5||w>width*.85||h>height*.9)return null;
 // Fit the four visible boundaries independently. Radar supplies a search gate,
 // not a vehicle silhouette or a fixed-size annotation.
 const cx=(left.x+right.x)/2,cy=(bottom.y+top.y)/2;
 const bounds=[cx-w*.5,cx+w*.5,cy-h*.5,cy+h*.5];
 const padX=Math.max(3,w*.60),padY=Math.max(3,h*.48),roofPad=Math.max(4,h*1.6);
 const lx=Math.max(2,Math.floor(bounds[0]-padX)),rx=Math.min(width-3,Math.ceil(bounds[1]+padX));
 const ty=Math.max(2,Math.floor(bounds[2]-roofPad)),by=Math.min(height-3,Math.ceil(bounds[3]+padY));
 if(rx-lx<7||by-ty<5)return null;
 const pitch=rx-lx+2,rows=by-ty+2,vertical=new Float32Array(pitch*rows),horizontal=new Float32Array(pitch*rows);
 const lum=(px,py)=>{const i=(py*width+px)*4;return rgba[i]*.2126+rgba[i+1]*.7152+rgba[i+2]*.0722;};
 // Local summed gradients keep the bounded search cheap even on close vehicles.
 for(let py=ty;py<=by;py++)for(let px=lx;px<=rx;px++){
  const i=(py-ty+1)*pitch+px-lx+1;
  vertical[i]=vertical[i-pitch]+Math.abs(lum(px,py)-lum(px-1,py));
  horizontal[i]=horizontal[i-1]+Math.abs(lum(px,py)-lum(px,py-1));
 }
 const v=(x,a,b)=>(vertical[(b-ty+1)*pitch+x-lx+1]-vertical[(a-ty)*pitch+x-lx+1])/(b-a+1);
 const q=(y,a,b)=>(horizontal[(y-ty+1)*pitch+b-lx+1]-horizontal[(y-ty+1)*pitch+a-lx])/(b-a+1);
 const positions=(center,pad,min,max,edge)=>{
  const out=[];
  for(let v=Math.max(min,Math.round(center-pad));v<=Math.min(max,Math.round(center+pad));v++)out.push({v,score:edge(v)});
  return out.sort((a,b)=>b.score-a.score).slice(0,7).map(p=>p.v);
 };
 let best=null;
 const evaluate=(x0,x1,y0,y1)=>{
  const bw=x1-x0,bh=y1-y0;
  if(bw<Math.max(6,w*.56)||bw>w*1.95||bh<Math.max(4,h*.54)||bh>h*2.85)return;
  const xc=(x0+x1)/2;
  if(Math.abs(xc-cx)>w*.5||Math.abs(y1-bottom.y)>padY+1||y0>top.y+h*.48)return;
  // Exclude corners, where adjacent vehicles, wheels and shadows often differ.
  const a=y0+Math.floor(bh*.15),b=y1-Math.floor(bh*.15),c=x0+Math.floor(bw*.12),d=x1-Math.floor(bw*.12);
  const l=v(x0,a,b),r=v(x1,a,b),t=q(y0,c,d),bt=q(y1,c,d);
  const lr=Math.min(l,r),tb=Math.min(t,bt);
  if(lr<5||Math.max(t,bt)<7||tb<3)return;
  const extension=Math.max(2,Math.ceil(h*.45));
  const continuation=(a,b)=>a>b?0:Math.min(v(x0,a,b),v(x1,a,b));
  // An interior bumper, tail-light or rear window edge still has silhouette
  // sides continuing beyond it. Prefer the external termination.
  const over=continuation(Math.max(ty,y0-extension),y0-1),under=continuation(y1+1,Math.min(by,y1+extension));
  const score=lr*.40*(bh/h)**.65+tb*.29+Math.max(t,bt)*.12-Math.abs((xc-cx)/w)*2-Math.abs((y1-bottom.y)/h)*3-(over+under)*.45;
  if(score>=9&&(!best||score>best.score))best={x0,y0,x1:x1-1,y1:y1-1,score,edgeLR:lr,edgeTB:tb};
 };
 const xs0=positions(bounds[0],padX,lx,rx,x=>v(x,ty,by)),xs1=positions(bounds[1],padX,lx,rx,x=>v(x,ty,by));
 const ys0=positions(bounds[2]-roofPad/2+padY/2,(roofPad+padY)/2,ty,by,y=>q(y,lx,rx)),ys1=positions(bounds[3],padY,ty,by,y=>q(y,lx,rx));
 for(const x0 of xs0)for(const x1 of xs1)for(const y0 of ys0)for(const y1 of ys1)evaluate(x0,x1,y0,y1);
 // Pixel-resolution refinement of all four sides around the coarse fit.
 if(best){const dx=Math.max(1,Math.ceil(padX/4)),dy=Math.max(1,Math.ceil(padY/4));
  // Coordinate sweeps keep close-range refinement bounded rather than a
  // combinatorial full-resolution 4-D search.
  for(let pass=0;pass<2;pass++)for(let axis=0;axis<4;axis++){
   const cur=[best.x0,best.x1+1,best.y0,best.y1+1],span=axis<2?dx:dy;
   for(let d=-span;d<=span;d++){const candidate=cur.slice();candidate[axis]+=d;if(candidate[0]>=lx&&candidate[1]<=rx&&candidate[2]>=ty&&candidate[3]<=by)evaluate(...candidate);}
  }
 }
 // A truck's tires or a rounded bumper can extend below its main horizontal
 // edge. Trace the two already-observed silhouette sides a few rows further,
 // requiring the same gradient polarity on both sides, not merely lane paint.
 if(best){
  const bx0=best.x0,bx1=best.x1+1,bottomY=best.y1,sideSearch=Math.max(2,Math.ceil(w*.12));
  const mid=Math.round((best.y0+best.y1)/2),sign=x=>Math.sign(lum(x,mid)-lum(x-1,mid));
  const ls=sign(bx0),rs=sign(bx1),threshold=Math.max(10,best.edgeLR*.22);
  if(ls&&rs&&ls!==rs){
   let l=bx0,r=bx1,last=bottomY;const lefts=[],rights=[];
   const edge=(x,y,s)=>{
    let candidate=null;
    for(let px=Math.max(lx,x-sideSearch);px<=Math.min(rx,x+sideSearch);px++){
     const g=s*(lum(px,y)-lum(px-1,y));
     if(g>=threshold&&(!candidate||Math.abs(px-x)<Math.abs(candidate-x)))candidate=px;
    }return candidate;
   };
   // Establish the lower side positions before tracing outside the box.
   for(let y=Math.max(best.y0+1,bottomY-3);y<=Math.min(by,bottomY+Math.max(2,Math.ceil(h*.45)));y++){
    const ll=edge(l,y,ls),rr=edge(r,y,rs);
    if(ll===null||rr===null||rr-ll<Math.max(5,w*.55)||rr-ll>w*1.95){if(y>bottomY)break;continue;}
    l=ll;r=rr;lefts.push(l);rights.push(r);last=Math.max(last,y);
   }
   const repeated=(xs,cmp,initial)=>xs.reduce((v,x)=>xs.filter(y=>y===x).length>=2?cmp(v,x):v,initial);
   if(last>bottomY){best.y1=last;best.x0=repeated(lefts,Math.min,bx0);best.x1=repeated(rights,Math.max,bx1)-1;}
  }
 }
 return best?{...best,rangeM:range,relativeMph:lead.rangeRateMps*2.23694,camera:frame.id,sourceTime:frame.time}:null;
}
