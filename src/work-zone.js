// A fictional right-lane closure, separate from the normal merge wave.
export const WORK_LANE=4;
const LANE=3.7,PERIOD=3200,TAPER=72,CLOSED=104,WARNING=255;
// A seeded offset keeps repeated runs reproducible without touching the traffic RNG.
export function workZoneAhead(seed,z){
 const hash=Math.imul((seed>>>0)^0x84ad0bd6,0x9e3779b1)>>>0;
 const first=1430+(hash%12)*21;
 const index=Math.max(0,Math.floor((z-42-first-TAPER-CLOSED)/PERIOD)+1);
 const taper=first+index*PERIOD;
 return {id:index,taper,warn:taper-WARNING,close:taper+TAPER,end:taper+TAPER+CLOSED,lane:WORK_LANE};
}
// Same seeded incident locations as the original roadside decoration.
const mix=x=>{x=Math.imul(x^(x>>>16),0x45d9f3b);x=Math.imul(x^(x>>>16),0x45d9f3b);return (x^(x>>>16))>>>0;};
function fireStop(seed,section){return 2240+section*PERIOD+mix((seed>>>0)^Math.imul(section+1,9337))%141;}
export function fireClosureAhead(seed,z){
 let i=Math.max(0,Math.floor((z-2240-45-42)/PERIOD));
 let stop=fireStop(seed,i);if(z>stop+45+42)stop=fireStop(seed,++i);
 return {id:'fire-'+i,kind:'fire',stop,taper:stop-83,warn:stop-338,close:stop-11,end:stop+45,lane:WORK_LANE};
}
export function roadClosureAhead(seed,z){
 const work=workZoneAhead(seed,z),fire=fireClosureAhead(seed,z);
 return fire.taper<work.taper?fire:work;
}
export function fireVehicles(zone){
 const common={lane:WORK_LANE,speed:0,desired:0,ambientRole:'fire-incident',incidentStatic:true,hazards:true,passed:true,latVel:0};
 const id=-1000000-2*Number(zone.id.slice(5));
 return [
  {...common,id,type:'truck',incidentRole:'engine',x:7.90,z:zone.stop,width:2.60,length:7.30,height:2.85,color:0xa62427},
  {...common,id:id-1,type:'sedan',incidentRole:'wreck',x:7.65,z:zone.stop+15,width:2.10,length:4.45,height:1.35,color:0x59484a,parkYaw:.19}
 ];
}
export function workZoneCones(zone){
 const out=[],outer=LANE*2.47,edge=LANE*1.53;
 for(let i=0;i<=9;i++)out.push({x:outer+(edge-outer)*i/9,z:zone.taper+8*i});
 for(let i=1;i<=8;i++){const z=zone.close+12*i;if(z<zone.end)out.push({x:edge,z});}
 // Three cones across the closed lane make the end of the taper unmistakable.
 for(const x of [LANE*1.79,LANE*2.16,LANE*2.45])out.push({x,z:zone.close+(zone.kind==='fire'?-3:9)});
 return out;
}
// Soft props never impersonate solid barriers or end a clean streak. Sweep
// each frame so a fast car cannot phase through a visible cone.
export function coneContacts(cones,fallen,from,to,car){
 if(Math.abs(to.z-from.z)+Math.abs(to.x-from.x)<.015)return [];
 const halfLength=car.length*.45+.13,halfWidth=car.width*.48+.12;
 const low=Math.min(from.z,to.z)-halfLength,high=Math.max(from.z,to.z)+halfLength;
 const hits=[],heading=to.yaw||0,sin=Math.sin(heading),cos=Math.cos(heading);
 for(let i=0;i<cones.length;i++){
  const cone=cones[i];if(fallen.has(i)||cone.z<low||cone.z>high)continue;
  // Conservative oriented hull samples with a sub-step bounded by cone width.
  const steps=Math.max(1,Math.ceil(Math.hypot(to.z-from.z,to.x-from.x)/.20));
  for(let j=0;j<=steps;j++){
   const t=j/steps,x=cone.x-(from.x+(to.x-from.x)*t),z=cone.z-(from.z+(to.z-from.z)*t);
   if(Math.abs(x*cos-z*sin)<=halfWidth&&Math.abs(x*sin+z*cos)<=halfLength){hits.push(i);break;}
  }
 }
 return hits;
}
