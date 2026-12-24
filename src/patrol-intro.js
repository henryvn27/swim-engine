const CUT=1.18;
export const PATROL_OPENING_TIME=2.45;
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};

export function patrolOpening(snapshot,elapsed,{pavedWidth}){
 const target=snapshot.traffic.find(car=>car.id===snapshot.patrol?.targetId);
 if(!target||elapsed>=PATROL_OPENING_TIME)return null;
 const settle=smooth((elapsed-CUT)/(PATROL_OPENING_TIME-CUT));
 const blend=1-settle;
 const targetZ=target.z-(PATROL_OPENING_TIME-elapsed)*31;
 const parkedX=pavedWidth/2-1.15;
 return {...snapshot,
  x:snapshot.x+(parkedX-snapshot.x)*blend,
  traffic:snapshot.traffic.map(car=>car===target?{...car,z:targetZ,wheelDistance:(car.wheelDistance||0)+targetZ-target.z,physicalYaw:undefined}:car),
  patrolIntro:{blend,roadX:pavedWidth/2+.35,roadZ:snapshot.z-9,targetX:target.x,targetZ}
 };
}
