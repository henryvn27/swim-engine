// Periodic pavement maps shared by the entire highway; no asset download or
// additional render pass. Coordinates are kept in meters across road chunks.
export function pavementMaps(size=256){
 const height=new Float32Array(size*size),value=new Float32Array(size*size);
 let state=54329;
 const random=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296};
 const tau=2*Math.PI;
 const color=new Uint8Array(size*size*4),normal=new Uint8Array(color.length),roughness=new Uint8Array(color.length);
 const sample=(x,y)=>height[((y+size)%size)*size+(x+size)%size];
 const byte=x=>Math.max(0,Math.min(255,Math.round(x)));
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x,u=x/size*tau,v=y/size*tau;
  const mix=.6*Math.sin(2*u+v)+.24*Math.cos(5*v-3*u)+.16*Math.sin(9*u+4*v);
  const chip=random(),fines=random();
  height[i]=.45*chip+.28*fines+.12*Math.sin(u*8)*Math.sin(v*7);
  value[i]=115+6*mix+(chip-.5)*38+(fines-.5)*9+(chip>.94?24:0);
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const p=y*size+x,i=p*4,v=value[p],dx=(sample(x-1,y)-sample(x+1,y))*.86,dy=(sample(x,y-1)-sample(x,y+1))*.86,n=Math.hypot(dx,dy,1);
  color.set([byte(v*1.012),byte(v),byte(v*.966),255],i);
  normal.set([byte(127.5+127.5*dx/n),byte(127.5+127.5*dy/n),byte(127.5+127.5/n),255],i);
  const r=byte(167+height[p]*57+(v-110)*.72);roughness.set([r,r,r,255],i);
 }
 return {color,normal,roughness};
}
export function pavementShade(offset,z,laneWidth=3.7){
 const local=((offset+laneWidth/2)%laneWidth+laneWidth)%laneWidth-laneWidth/2;
 const tread=Math.exp(-((Math.abs(local)-.86)**2)/.14);
 const patch=.035*Math.sin(z*.087+offset*.34)+.022*Math.cos(z*.41-offset*.23);
 return .96+patch-tread*.15;
}
