// Actual RGB parking-marking detector for SWIM's simulated cameras.
// The only geometric input is the fixed virtual camera calibration; output
// points are estimates in ego-local coordinates, not map/parking-slot data.
const RAD=Math.PI/180;
export function parkingGroundPoint(x,y,width,height,config){
 const [ox,oy,oz]=config.position,p=config.pitch*RAD,a=config.yaw*RAD,f=width*.5/Math.tan(config.hfov*RAD*.5);
 const dx=(x-width*.5)/f,dy=(height*.5-y)/f,dz=-1;
 const rx=dx,ry=Math.cos(p)*dy-Math.sin(p)*dz,rz=Math.sin(p)*dy+Math.cos(p)*dz;
 const vx=Math.cos(a)*rx+Math.sin(a)*rz,vz=-Math.sin(a)*rx+Math.cos(a)*rz;
 if(ry>=-.03)return null;
 const t=-oy/ry;if(t<0||t>15)return null;
 return{x:ox+t*vx,z:-(oz+t*vz)};
}
const groundCache=new Map();
function groundTable(width,height,config,side){
 const key=[width,height,config.id,config.position.join(','),config.yaw,config.pitch,config.hfov,side].join(':');
 if(groundCache.has(key))return groundCache.get(key);
 const values=new Float32Array(width*height*2);values.fill(NaN);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const p=parkingGroundPoint(x+.5,y+.5,width,height,config);if(p&&p.x*side>=1.65&&p.x*side<=8.6&&Math.abs(p.z)<=9){const i=(y*width+x)*2;values[i]=p.x;values[i+1]=p.z;}}
 groundCache.set(key,values);return values;
}
export function detectParkingMarkings(frame,config,side){
 const {rgba,width,height,time,id}=frame||{};
 if(!rgba||rgba.length!==width*height*4||!config||![-1,1].includes(side))return null;
 const pixels=[],mask=new Uint8Array(width*height),ground=groundTable(width,height,config,side);
 // A bright car's entire body is not a ground stripe. Require a narrow bright
 // feature framed by two similar, darker, low-chroma road pixels on at least
 // one image-space axis, before the expensive ground-plane fitting.
 const shoulder=(x,y)=>{if(x<0||x>=width||y<0||y>=height)return null;const i=(y*width+x)*4,r=rgba[i],g=rgba[i+1],b=rgba[i+2],lo=Math.min(r,g,b),hi=Math.max(r,g,b),lum=(r+g+b)/3;return hi-lo<=38&&lum>=20&&lum<=160?lum:null;};
 const axes=[[1,0],[0,1],[1,1],[1,-1]],distances=[2,4,6];
 const thin=(x,y,lo)=>{for(const [dx,dy] of axes)for(const d of distances){const l=shoulder(x-d*dx,y-d*dy),r=shoulder(x+d*dx,y+d*dy);if(l!==null&&r!==null&&lo-Math.max(l,r)>23&&Math.abs(l-r)<50)return true;}return false;};
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=(y*width+x)*4,r=rgba[i],g=rgba[i+1],b=rgba[i+2],hi=Math.max(r,g,b),lo=Math.min(r,g,b);
  if(lo<150||hi-lo>42)continue;
  const k=(y*width+x)*2,gx=ground[k],gz=ground[k+1];if(!Number.isFinite(gx)||!thin(x,y,lo))continue;
  pixels.push({x:gx,z:gz,px:x,py:y});mask[y*width+x]=1;
 }
 // Score coherent ground stripes after rotating observed RGB samples; never
 // use the simulator parking-lot layout. Bins are fixed width in the fitted row frame.
 let best=null,straight=null;
 function support(line){
  const [a,b]=line.points,dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
  if(length<8)return 0;
  const n=Math.ceil(length),nx=-dy/length,ny=dx/length;
  let run=0,total=0,long=0;
  for(let i=0;i<=n;i++){
   let visible=false;
   for(let off=-2;off<=2;off++){
    const x=Math.round(a.x+dx*i/n+nx*off),y=Math.round(a.y+dy*i/n+ny*off);
    if(x>=0&&x<width&&y>=0&&y<height&&mask[y*width+x]){visible=true;break;}
   }
   if(visible){run++;total++;long=Math.max(long,run);}else run=0;
  }
  return long*long/n*.7+total*total/n*.3;
 }
 // Dense fixed-size histograms: no per-pixel object/Set allocations in
 // the angle search.  The ground table clips points within ±13m of ego.
 const bins=128,offset=bins/2,min=new Float32Array(bins),max=new Float32Array(bins),counts=new Uint16Array(bins),sums=new Float32Array(bins),left=new Int32Array(bins),right=new Int32Array(bins),occupancy=new Uint32Array(bins*4);
 const pop=v=>{v-=v>>>1&0x55555555;v=(v&0x33333333)+(v>>>2&0x33333333);return (((v+(v>>>4))&0x0F0F0F0)*0x01010101)>>>24;};
 function fit(deg){
  const a=deg*RAD,c=Math.cos(a),s=Math.sin(a);
  min.fill(Infinity);max.fill(-Infinity);counts.fill(0);sums.fill(0);occupancy.fill(0);
  for(let i=0;i<pixels.length;i++){
   const p=pixels[i],u=p.x*c+p.z*s,v=-p.x*s+p.z*c,k=Math.floor(v/.22)+offset;
   if(k<0||k>=bins)continue;
   if(u<min[k]){min[k]=u;left[k]=i;}if(u>max[k]){max[k]=u;right[k]=i;}
   counts[k]++;sums[k]+=v;
   const bit=Math.round(u/.25)+64;if(bit>=0&&bit<128)occupancy[k*4+(bit>>>5)]|=1<<(bit&31);
  }
  const candidates=[];
  for(let k=0;k<bins;k++){
   const span=max[k]-min[k],n=counts[k];if(n<10||span<1.25)continue;
   const occ=pop(occupancy[k*4])+pop(occupancy[k*4+1])+pop(occupancy[k*4+2])+pop(occupancy[k*4+3]);if(occ<6||occ*.25<span*.45)continue;
   const u=(min[k]+max[k])/2,v=sums[k]/n,l=pixels[left[k]],r=pixels[right[k]];
   candidates.push({x:u*c-v*s,z:u*s+v*c,rowU:u,rowV:v,rowAngle:a,span,count:n,points:[{x:l.px,y:l.py},{x:r.px,y:r.py}]});
  }
  candidates.sort((a,b)=>b.count*b.span-a.count*a.span);
  const accepted=[];
  for(const line of candidates){if(!accepted.some(v=>Math.abs(v.rowV-line.rowV)<.34))accepted.push(line);}
  const strongest=accepted.slice(0,6);
  // Multiple separated stripe candidates are equivalent to coherent row evidence.
  // Favor plausible spacing of distinct measured bay dividers, not
  // multiple thin edges of the same bright bodywork. These are generic
  // parking bay dimension priors, not positions from the simulator.
  const rank=strongest.map(l=>({l,score:support(l)})).sort((a,b)=>b.score-a.score);
  // Prioritize long, contiguous support in the originating camera image,
  // then a second stripe. Ignore broad projected clusters of bright bodywork.
  const score=(rank[0]?.score??0)+(rank[1]?.score??0)*.3+(rank[2]?.score??0)*.05;
  if(deg===0)straight={score,accepted:strongest,deg};
  if(!best||best.score<score)best={score,accepted:strongest,deg};
 }
 // The coarse scan limits the pixel processing cost; refine near winner.
 for(let deg=-36;deg<=36;deg+=6)fit(deg);
 const coarse=best.deg;
 for(let deg=Math.max(-36,coarse-5);deg<=Math.min(36,coarse+5);deg++)if(deg!==coarse)fit(deg);
 if(Math.abs(best.deg)<=2&&straight?.score>=best.score*.80)best=straight;
 const accepted=best.accepted,paint=accepted.map(line=>({line,segments:parkingPaintSupport(frame,line)}));
 const displayLines=paint.map(p=>p.segments).filter(v=>v.length);
 const supported=paint.filter(p=>p.segments.length>0);
 // Refine the coarse ground orientation with the actual stripe-centre
 // support endpoints, not the original bin edges.
 const angles=[];
 for(const {segments} of supported)for(const [a,b] of segments){
  const p=parkingGroundPoint(a.x+.5,a.y+.5,width,height,config),q=parkingGroundPoint(b.x+.5,b.y+.5,width,height,config);if(!p||!q)continue;
  let dx=q.x-p.x,dz=q.z-p.z;if(dx<0){dx=-dx;dz=-dz;}
  const angle=Math.atan2(dz,dx),length=Math.hypot(dx,dz),pixelLen=Math.hypot(b.x-a.x,b.y-a.y);
  if(length>=.75&&pixelLen>=12&&Math.abs(angle-best.deg*RAD)<6*RAD)angles.push({angle,weight:length*pixelLen});
 }
 let rowAngle=best.deg*RAD;
 if(angles.length){angles.sort((a,b)=>a.angle-b.angle);let remaining=angles.reduce((s,a)=>s+a.weight,0)*.5;for(const a of angles){remaining-=a.weight;if(remaining<=0){rowAngle=a.angle;break;}}}
 if(Math.abs(rowAngle)<.012)rowAngle=0;
 const c=Math.cos(rowAngle),s=Math.sin(rowAngle);for(const line of accepted){line.rowAngle=rowAngle;line.rowU=line.x*c+line.z*s;line.rowV=-line.x*s+line.z*c;}
 // Lateral paint support is measured from the same camera pixels used for
 // annotation; it is not the (possibly occluded) bay's authored footprint.
 const lateralPaint=[],paintSegments=[];
 for(const {line,segments} of supported)for(const [a,b] of segments){
  const p=parkingGroundPoint(a.x+.5,a.y+.5,width,height,config),q=parkingGroundPoint(b.x+.5,b.y+.5,width,height,config);if(!p||!q)continue;
  const lo=Math.min((p.x*c+p.z*s)*side,(q.x*c+q.z*s)*side),hi=Math.max((p.x*c+p.z*s)*side,(q.x*c+q.z*s)*side),pixels=Math.hypot(b.x-a.x,b.y-a.y),[u,v]=line.points,coverage=pixels/Math.max(1,Math.hypot(v.x-u.x,v.y-u.y));
  if(hi-lo>=1&&pixels>=12&&coverage>=.6)lateralPaint.push({near:lo,far:hi,span:hi-lo,pixels,coverage});
  if(pixels>=12&&Math.hypot(q.x-p.x,q.z-p.z)>=1)paintSegments.push({points:[p,q],pixels});
 }


 const dominant=supported.some(({line,segments})=>{const [a,b]=line.points,pixelLen=Math.hypot(a.x-b.x,a.y-b.y),long=Math.max(...segments.map(([p,q])=>Math.hypot(p.x-q.x,p.y-q.y)));return long>=45&&long>=pixelLen*.72&&line.span>=2.5;});
 const rowPair=spacing=>supported.some(l=>supported.some(r=>{const d=Math.abs(l.line.rowV-r.line.rowV);return Math.abs(d-spacing)<(spacing===3?.45:1.1);}));
 return{id,time,width,height,rowAngle,rowPaintCount:displayLines.length,rowDominant:dominant,lateralPaint,paintSegments,rowPerpendicular:rowPair(3),rowParallel:rowPair(7),lines:accepted,displayLines};
}

// Visualization-only line support. A projected bright region is a candidate,
// not necessarily paint (white bodywork can also project onto the road).
// Show only contiguous, thin bright RGB runs with darker pixels on both sides.
// Do not change the parking controller's independent temporal observations.
export function parkingPaintSupport(frame,line){
 const {rgba,width,height}=frame||{},[a,b]=line?.points||[];
 if(!rgba||!a||!b||rgba.length!==width*height*4)return [];
 const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
 if(length<7)return [];
 const nx=-dy/length,ny=dx/length,n=Math.ceil(length),segments=[];
 const sample=(x,y)=>{x=Math.round(x);y=Math.round(y);if(x<0||x>=width||y<0||y>=height)return null;const i=(y*width+x)*4,r=rgba[i],g=rgba[i+1],b=rgba[i+2];return {lum:.2126*r+.7152*g+.0722*b,white:Math.min(r,g,b)>=145&&Math.max(r,g,b)-Math.min(r,g,b)<=45,chroma:Math.max(r,g,b)-Math.min(r,g,b)};};
 let run=[];
 // Fit the observed stripe centers, just as the road lane overlay follows
 // measured paint samples. Leave gaps where paint is not visible.
 const flush=()=>{
  if(run.length>=8){
   let st=0,ss=0,stt=0,sts=0;
   for(const {t,shift} of run){st+=t;ss+=shift;stt+=t*t;sts+=t*shift;}
   const count=run.length,den=count*stt-st*st,slope=den>0?(count*sts-st*ss)/den:0,offset=(ss-slope*st)/count;
   const point=t=>({x:a.x+dx*t/n+nx*(offset+slope*t),y:a.y+dy*t/n+ny*(offset+slope*t)});
   const start=point(run[0].t),end=point(run.at(-1).t);
   if(Math.hypot(end.x-start.x,end.y-start.y)>=6)segments.push([start,end]);
  }run=[];
 };
 const ground=p=>p&&p.lum>=20&&p.lum<=160&&p.chroma<=35;
 for(let i=0;i<=n;i++){
  const x=a.x+dx*i/n,y=a.y+dy*i/n;let best=null;
  // Cross-section through the projected candidate. Find an entire bright
  // run and both darker road shoulders, then take the actual stripe center.
  const samples=[];for(let k=-10;k<=10;k++)samples.push(sample(x+nx*k,y+ny*k));
  for(let k=1;k<samples.length-1;){
   if(!samples[k]?.white){k++;continue;}
   const first=k;while(k<samples.length&&samples[k]?.white)k++;
   const last=k-1,width=last-first+1,shift=(first+last)/2-10;
   if(width>10||Math.abs(shift)>4||first<3||k+2>=samples.length)continue;
   const l=samples[first-2],r=samples[k+1],fl=samples[first-3],fr=samples[k+2];
   if(!ground(l)||!ground(r)||!ground(fl)||!ground(fr)||Math.abs(l.lum-r.lum)>50||Math.abs(fl.lum-fr.lum)>50)continue;
   const center=samples[Math.round((first+last)/2)],contrast=center.lum-Math.max(l.lum,r.lum);
   const score=contrast-Math.abs(shift)*5;
   if(contrast>=26&&(!best||score>best.score))best={t:i,shift,score};
  }
  if(best)run.push(best);else flush();
 }
 flush();return segments;
}
