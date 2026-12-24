// AP2 browser simulator: supplement a confirmed moving lead with native
// narrow-camera pixels plus fresh radar echoes. No map, actor IDs or pose.
import {associateForwardLead} from './vision-ap1-association.js';
import {detectLanePair} from './camera-lane-perception.js';
import {groundPixel,pixelGround,AP2_MAIN,AP2_NARROW} from './vision-ap2-fusion.js';
const rad=Math.PI/180;
const at=(n,f,y)=>f.x+(n.x-f.x)*(y-f.y)/(n.y-f.y);
const med=a=>{a.sort((x,y)=>x-y);return a.length%2?a[(a.length-1)/2]:(a[a.length/2]+a[a.length/2-1])/2};
const opts={farExtension:16,minWidth:8,extendedConfidence:.38};

function matchingNativeLane(frame,main){
 if(!frame?.rgba||!main||main.partial)return null;
 const observed=detectLanePair(frame);if(!observed.valid||observed.confidence<.30)return null;
 const project=p=>{const g=pixelGround(p,AP2_NARROW);return g&&groundPixel(g,AP2_MAIN)};
 const fl=project(observed.farLeft),fr=project(observed.farRight),ll=project(observed.left),rr=project(observed.right);
 if(!fl||!fr||!ll||!rr||ll.y-fl.y<18||rr.y-fr.y<18)return null;
 // Both cameras must actually measure the same local corridor in their
 // overlapping field of view; use native narrow samples for the distant fit.
 const y=100,nl=at(ll,fl,y),nr=at(rr,fr,y),ml=at(main.left,main.farLeft,y),mr=at(main.right,main.farRight,y),w=mr-ml;
 if(w<20||Math.abs((nl+nr)-(ml+mr))>w*.6||(nr-nl)/w<.65||(nr-nl)/w>1.35)return null;
 return observed;
}
function narrowMovingLead(packet,lane,speed){
 const groups=[];
 for(const r of [...(packet.returns??[])].sort((a,b)=>a.bearingDeg-b.bearingDeg)){
  if(!Number.isFinite(r.rangeM)||!Number.isFinite(r.rangeRateMps)||!Number.isFinite(r.bearingDeg))continue;
  const g=groups.at(-1),p=g?.at(-1);
  if(!p||r.bearingDeg-p.bearingDeg>1.5||Math.abs(r.rangeM-p.rangeM)>2.5||Math.abs(r.rangeRateMps-p.rangeRateMps)>1.5)groups.push([r]);else g.push(r);
 }
 const candidates=[];
 const far=Math.max(Math.min(...lane.leftSamples.map(p=>p.y)),Math.min(...lane.rightSamples.map(p=>p.y)));
 const near=Math.min(Math.max(...lane.leftSamples.map(p=>p.y)),Math.max(...lane.rightSamples.map(p=>p.y)));
 for(const g of groups){
  if(g.length<2)continue;
  const rangeM=med(g.map(x=>x.rangeM)),rangeRateMps=med(g.map(x=>x.rangeRateMps)),bearingDeg=med(g.map(x=>x.bearingDeg)),absoluteSpeed=speed+rangeRateMps;
  if(rangeM<25||rangeM>90||absoluteSpeed<3||Math.max(...g.map(x=>x.rangeM))-Math.min(...g.map(x=>x.rangeM))>4||rangeM*Math.sin((g.at(-1).bearingDeg-g[0].bearingDeg)*rad)>3.8)continue;
  const px=groundPixel({x:rangeM*Math.sin(bearingDeg*rad),z:rangeM*Math.cos(bearingDeg*rad)+2.28},AP2_NARROW);
  if(!px||px.y<far-9||px.y>near+2)continue;
  const left=at(lane.left,lane.farLeft,px.y),right=at(lane.right,lane.farRight,px.y),w=right-left;
  if(w<15)continue;
  const u=(px.x-left)/w;
  if(u<.06||u>.94)continue;
  candidates.push({rangeM,rangeRateMps,bearingDeg,returnCount:g.length,support:g.map(({rangeM,bearingDeg})=>({rangeM,bearingDeg})),nativeLanePosition:u});
 }
 return candidates;
}
export function createAP2ForwardAssociation(){
 let prior=null,cachedTime=-Infinity,cachedLane=null;
 const reset=()=>{prior=null;cachedTime=-Infinity;cachedLane=null};
 function update(packet,evidence,bundle,speed,now,{changing=false}={}){
  const primary=associateForwardLead(packet,evidence,now,opts);
  if(changing||!Number.isFinite(speed)||!Number.isFinite(now)||!packet||!Number.isFinite(packet.time)||prior&&packet.time<prior.time||evidence?.status!=='visible'||evidence.lane?.partial){reset();return primary}
  if(primary.status==='tracked'){
    prior={time:packet.time,speed,lead:primary.lead};return primary;
  }
  if(!prior||packet.time-prior.time<=0||packet.time-prior.time>.65||prior.lead.rangeRateMps+prior.speed<3||!bundle||!Number.isFinite(bundle.time)||Math.abs(bundle.time-packet.time)>.20||now-bundle.time>.25||bundle.time>now+.02)return primary;
  if(cachedTime!==bundle.time){cachedTime=bundle.time;cachedLane=matchingNativeLane(bundle.frames?.find(f=>f.id==='front-narrow'),evidence.lane)}
  if(!cachedLane)return primary;
  const dt=packet.time-prior.time,predicted=prior.lead.rangeM+prior.lead.rangeRateMps*dt;
  const lead=narrowMovingLead(packet,cachedLane,speed).find(c=>
   Math.abs(c.rangeM-predicted)<=Math.max(1.6,2.5*dt)&&Math.abs(c.rangeRateMps+speed-(prior.lead.rangeRateMps+prior.speed))<=3&&Math.abs(c.bearingDeg-prior.lead.bearingDeg)<=Math.max(2,5*dt));
  if(!lead)return primary;
  prior={time:packet.time,speed,lead};
  return {status:'tracked',time:packet.time,lead,reason:'Fresh native narrow-camera and radar continuity'};
 }
 return {update,reset};
}
