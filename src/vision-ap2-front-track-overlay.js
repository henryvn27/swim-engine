// RGB-supported projection of an actual simulated radar-associated lead.
// Does not use a scene object ID, model transform, or an omniscient 3D box.
// This is a local simulation visualization, not Tesla proprietary software.
const RAD=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function project(x,y,z,c,width,height){
 const [ox,oy,oz]=c.position,p=c.pitch*RAD,a=c.yaw*RAD,f=width*.5/Math.tan(c.hfov*RAD*.5);
 const dx=x-ox,dy=y-oy,dz=-z-oz,cx=Math.cos(a)*dx-Math.sin(a)*dz,z1=Math.sin(a)*dx+Math.cos(a)*dz;
 const cy=Math.cos(p)*dy+Math.sin(p)*z1,cz=-Math.sin(p)*dy+Math.cos(p)*z1;
 if(cz>=-.05)return null;return{x:width*.5+f*cx/-cz,y:height*.5-f*cy/-cz};
}
export function imageSupportedLead(frame,config,association,now){
 const lead=association?.lead,range=lead?.rangeM,bearing=lead?.bearingDeg;
 if(association?.status!=='tracked'||lead.returnCount<2||!Number.isFinite(now)||!Number.isFinite(association.time)||!Number.isFinite(frame?.time)||Math.abs(frame.time-association.time)>.18||now-frame.time>.35||range<2||range>90||!Number.isFinite(bearing))return null;
 const {width,height,rgba}=frame;if(!rgba||rgba.length!==width*height*4)return null;
 const x=range*Math.sin(bearing*RAD),z=range*Math.cos(bearing*RAD)+2.28,halfWidth=.98;
 const bottom=project(x,0,z,config,width,height),top=project(x,1.58,z,config,width,height),left=project(x-halfWidth,.75,z,config,width,height),right=project(x+halfWidth,.75,z,config,width,height);
 if(!bottom||!top||!left||!right)return null;
 const w=Math.abs(right.x-left.x),h=bottom.y-top.y;if(w<7||h<5||w>width*.85||h>height*.9)return null;
 const lum=(px,py)=>{const i=(clamp(py,0,height-1)*width+clamp(px,0,width-1))*4;return rgba[i]*.2126+rgba[i+1]*.7152+rgba[i+2]*.0722;};
 const cx=(left.x+right.x)/2,cy=(bottom.y+top.y)/2,windowX=Math.max(2,w*.28),windowY=Math.max(2,h*.26);
 let best=null;
 for(const ox of [-windowX,0,windowX])for(const oy of [-windowY,0,windowY]){
  const x0=Math.round(cx+ox-w*.5),x1=Math.round(cx+ox+w*.5),y0=Math.round(cy+oy-h*.5),y1=Math.round(cy+oy+h*.5);
  if(x0<2||x1>=width-2||y0<2||y1>=height-2)continue;
  let edgeL=0,edgeR=0,edgeT=0,edgeB=0,nY=0,nX=0,inside=0,outside=0,n=0;
  for(let py=y0+1;py<y1;py+=Math.max(1,Math.floor(h/12))){
   edgeL+=Math.max(Math.abs(lum(x0+1,py)-lum(x0-1,py)),Math.abs(lum(x0+2,py)-lum(x0,py)));
   edgeR+=Math.max(Math.abs(lum(x1+1,py)-lum(x1-1,py)),Math.abs(lum(x1,py)-lum(x1-2,py)));nY++;
  }
  for(let px=x0+1;px<x1;px+=Math.max(1,Math.floor(w/12))){
   edgeT+=Math.max(Math.abs(lum(px,y0+1)-lum(px,y0-1)),Math.abs(lum(px,y0+2)-lum(px,y0)));
   edgeB+=Math.max(Math.abs(lum(px,y1+1)-lum(px,y1-1)),Math.abs(lum(px,y1)-lum(px,y1-2)));nX++;
   inside+=lum(px,Math.round((y0+y1)/2));outside+=lum(px,y1+2);n++;
  }
  if(!nY||!nX)continue;
  const lr=Math.min(edgeL,edgeR)/nY,tb=Math.max(edgeT,edgeB)/nX,contrast=Math.abs(inside-outside)/n;
  const score=lr*.50+tb*.36+contrast*.14;
  if(lr>=5&&tb>=7&&score>=9&&(!best||score>best.score))best={x0,y0,x1,y1,score,edgeLR:lr,edgeTB:tb};
 }
 return best?{...best,rangeM:range,relativeMph:lead.rangeRateMps*2.23694,camera:frame.id,sourceTime:frame.time}:null;
}
