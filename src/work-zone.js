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
export function workZoneCones(zone){
 const out=[],outer=LANE*2.47,edge=LANE*1.53;
 for(let i=0;i<=9;i++)out.push({x:outer+(edge-outer)*i/9,z:zone.taper+8*i});
 for(let i=1;i<=8;i++)out.push({x:edge,z:zone.close+12*i});
 // Three cones across the closed lane make the end of the taper unmistakable.
 for(const x of [LANE*1.79,LANE*2.16,LANE*2.45])out.push({x,z:zone.close+9});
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
