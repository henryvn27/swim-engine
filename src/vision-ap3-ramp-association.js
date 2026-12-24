// AP3 simulator-only curved-corridor radar caution. Never certify a clear
// road from a roadside fit. Require current independent camera paint,
// broad stationary measured returns, and bounded remote uncertainty.
import {projectRadarFootprint} from './vision-ap1-association.js';
import {observeDistantCorridor} from './vision-ap2-distant-corridor.js';
const at=(n,f,y)=>f.x+(n.x-f.x)*(y-f.y)/(n.y-f.y);
const rad=Math.PI/180;
const unresolved=()=>({status:'unresolved',reason:'in-lane return uncertain'});
export function associateAP3RampRadar(packet,evidence,bundle,speed,now){
 const lane=evidence?.lane;
 if(!lane?.valid||lane.partial||evidence.status!=='visible'||![packet?.time,bundle?.time,evidence.sourceTime,now,speed].every(Number.isFinite)||speed<0||[packet.time,bundle.time,evidence.sourceTime].some(t=>now-t>.25||t>now+.02)||Math.abs(packet.time-bundle.time)>.15||Math.abs(packet.time-evidence.sourceTime)>.15)return unresolved();
 const paint=observeDistantCorridor(bundle.frames?.find(f=>f.id==='front-narrow'),lane,{oneSideCaution:true});if(!paint||paint.far<30)return unresolved();
 const rows=[...(packet.returns??[])].sort((a,b)=>a.bearingDeg-b.bearingDeg);
 if(rows.some((r,i)=>![r.rangeM,r.rangeRateMps,r.bearingDeg].every(Number.isFinite)||r.rangeM<=0||i&&r.bearingDeg<=rows[i-1].bearingDeg))return unresolved();
 const stationary=r=>Math.abs(r.rangeRateMps+speed*Math.cos(r.bearingDeg*rad))<1.5;
 const possible=r=>{
  const p=projectRadarFootprint(r);if(!p)return true;
  const l=at(lane.left,lane.farLeft,p.y),right=at(lane.right,lane.farRight,p.y),w=right-l;
  return w>=8&&p.x>=l-w*.10&&p.x<=right+w*.10||Math.abs(r.bearingDeg)<3&&r.rangeM<55;
 };
 const groups=[];let group=[];
 // A long stationary surface has nearly linear inverse range over
 // successive narrow angular rays. At grazing incidence its range can
 // jump by tens of metres between beams; only join a distant continuation
 // when a third contiguous return independently supports that slope.
 const continues=(a,b,c)=>{
  if(!a||!b||!c||[a,b,c].some(r=>r.rangeM<40||!stationary(r))||Math.sign(a.bearingDeg)!==Math.sign(c.bearingDeg))return false;
  const ab=b.bearingDeg-a.bearingDeg,bc=c.bearingDeg-b.bearingDeg;
  if(ab<=0||bc<=0||ab>.75||bc>.75)return false;
  const s1=(1/b.rangeM-1/a.rangeM)/ab,s2=(1/c.rangeM-1/b.rangeM)/bc;
  return s1*s2>0&&Math.abs(s1-s2)<.0012;
 };
 for(let i=0;i<rows.length;i++){const r=rows[i],prev=group.at(-1);
  const continuous=continues(group.at(-2),prev,r)||continues(prev,r,rows[i+1]);
  if(prev&&(!stationary(r)||!stationary(prev)||r.bearingDeg-prev.bearingDeg>1.05||Math.abs(r.rangeM-prev.rangeM)>15&&!continuous)){groups.push(group);group=[];}group.push(r);
 }
 if(group.length)groups.push(group);
 let checked=0,observedSurface=false,nearestUnknown=Infinity;
 for(const g of groups){
  const suspects=g.filter(possible);if(!suspects.length)continue;
  if(g.length<5||Math.max(...g.map(r=>r.rangeM))-Math.min(...g.map(r=>r.rangeM))<12||!g.every(stationary)){
   // An isolated, stationary echo well beyond both observed corridor and
   // a conservative braking reserve stays UNKNOWN. It can bound caution
   // only if a different group independently proves an exterior surface.
   if(!g.every(stationary)||suspects.some(r=>r.rangeM<Math.max(90,speed*4.5)))return unresolved();
   nearestUnknown=Math.min(nearestUnknown,...suspects.map(r=>r.rangeM));checked+=suspects.length;continue;
  }
  const observations=g.map(r=>{const b=r.bearingDeg*rad,z=r.rangeM*Math.cos(b)+2.28,x=r.rangeM*Math.sin(b);const u=paint.position(x,z);return {r,u};});
  const exterior=observations.filter(o=>o.u!==null&&(o.u<-.065||o.u>1.065));
  if(exterior.length<5||exterior.some(o=>(o.u<0)!==(exterior[0].u<0))||observations.some(o=>o.u!==null&&o.u>=-.065&&o.u<=1.065))return unresolved();
  observedSurface=true;
  for(const ret of suspects){
   const o=observations.find(v=>v.r===ret);
   if(o?.u===null){
    // Only an observed exterior surface's distant continuation is
    // uncertain at this point, not an immediate verified vehicle.
    if(ret.rangeM<Math.max(45,speed*2.3)||ret.rangeM-1.2*Math.max(0,-ret.rangeRateMps)<Math.max(22,speed*1.4))return unresolved();
    nearestUnknown=Math.min(nearestUnknown,ret.rangeM);
   }else if(!o||o.u>=-.065&&o.u<=1.065)return unresolved();
   checked++;
  }
 }
 if(!checked||!observedSurface)return unresolved();
 const reserve=Math.min(paint.far,nearestUnknown)-12;
 if(reserve<16)return unresolved();
 const speedLimitMph=Math.min(25,Math.sqrt(2*1.8*reserve)*2.23693629);
 return {status:'caution',reason:'Observed curved corridor · remote stationary surface',time:packet.time,speedLimitMph};
}
