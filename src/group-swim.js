import {LANE,seeded,vehicle} from './traffic.js';

// Fictional solo crew. Every member goes through the same traffic controller,
// reserves the same gaps and collides through the same Rapier world as NPCs.
const CREW=Object.freeze([
 {name:'Nova',type:'sedan',color:0xdcac7e,width:1.84,length:4.45,slot:26,side:0},
 {name:'Jules',type:'lincoln',color:0x657890,width:2.128,length:4.902,slot:12,side:-1},
 {name:'Ari',type:'suv',color:0x735f78,width:2.04,length:4.8,slot:-10,side:1},
 {name:'Mika',type:'prius',color:0x91a69e,width:2.007,length:4.514,slot:-29,side:0},
]);
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
const laneX=lane=>(lane-2)*LANE;
const nearDistance=72;
const paceDistance=42;
export const GROUP_TARGET_SECONDS=30;
export const GROUP_START_SPEED=22;
export class GroupSwim{
 constructor(seed,route){
  this.route=route;this.rng=seeded(seed^0x6a4f4b91);this.streak=0;this.best=0;this.regroups=0;this.time=0;
  this.nearby=4;this.guidance='Stay together for 30s';this.members=[];this.separated=false;
 }
 start(traffic,p){
  const middle=2;
  const crew=[];
  for(const [i,member] of CREW.entries()){
   const {name,type,color,width,length,slot,side}=member;
   const preferred=clamp(middle+side,this.route.minLane,this.route.maxLane);
   const lanes=Array.from({length:this.route.maxLane-this.route.minLane+1},(_,j)=>this.route.minLane+j)
    .sort((a,b)=>Math.abs(a-preferred)-Math.abs(b-preferred));
   let placement;
   for(let d=0;!placement&&d<=120;d+=4){
    for(const adjust of d?[d,-d]:[0]){
     const offset=slot+adjust,z=p.z+offset;
     for(const lane of lanes){
      const x=laneX(lane);
      if(Math.abs(x-p.x)<2.3&&Math.abs(offset)<12)continue;
      if([...traffic,...crew].some(c=>Math.abs(x-c.x)<(width+c.width)/2+.45&&Math.abs(z-c.z)<(length+c.length)/2+6))continue;
      placement={z,lane,offset};break;
     }
     if(placement)break;
    }
   }
   if(!placement)continue;
   const {z,lane,offset}=placement;
   crew.push({...vehicle(900000+i,z,lane,this.rng),type,width,length,color,
    speed:p.speed,desired:p.speed,crew:name,crewSlot:offset,crewSide:side,crewColor:color,
    style:'assertive',headway:.76,comfortAccel:3.1,comfortBrake:3.1,signalLead:.68,politeness:.34,
    decisionTimer:.28+i*.31,decisionPeriod:.62+i*.17,cooldown:.65+i*.48,mergeResponsive:false,passed:true});
  }
  const result=[...traffic,...crew];this.observe(result,p,0);return result;
 }
 step(traffic,p,dt){
  this.time+=dt;
  const crew=traffic.filter(c=>c.crew);
  for(const c of crew){
   const error=p.z+c.crewSlot-c.z,rel=c.z-p.z;
   // Don't abandon a slower player; spread out before merging again. A
   // separated follower may catch up but cannot exceed the simulation cap.
   const nominal=clamp(p.speed,19,48);
   let desired=clamp(nominal+clamp(error*.30,-13,13),8,56);
   if(rel>paceDistance)desired=Math.min(desired,Math.max(8,p.speed-6));
   if(rel< -paceDistance)desired=Math.max(desired,Math.min(56,p.speed+6));
   if(p.speed<4&&rel>38)desired=2;
   c.desired+=(desired-c.desired)*Math.min(1,dt*1.9);
   const playerLane=clamp(Math.round(p.x/LANE)+2,this.route.minLane,this.route.maxLane);
   c.crewPreferredLane=clamp(playerLane+c.crewSide,this.route.minLane,this.route.maxLane);
  }
 }
 observe(traffic,p,dt,contact=false){
  const crew=traffic.filter(c=>c.crew).map(c=>({name:c.crew,id:c.id,color:c.crewColor,
   gap:c.z-p.z,lane:c.lane,signal:c.change?.returning?0:c.turnSignal||0,
   close:Math.abs(c.z-p.z)<=nearDistance}));
  this.members=crew;
  this.nearby=crew.filter(c=>c.close).length;
  const together=this.nearby===CREW.length;
  if(!together&&dt>0)this.separated=true;
  if(together&&this.separated){this.separated=false;this.regroups++;}
  if(together&&p.speed>=12&&!contact&&!p.reverse)this.streak+=dt;else this.streak=0;
  this.best=Math.max(this.best,this.streak);
  const lagging=crew.some(c=>c.gap< -nearDistance),ahead=crew.some(c=>c.gap>nearDistance);
  this.guidance=lagging?'Ease off for the crew':ahead?'Catch up to the crew':contact?'Streak reset':p.speed<12?'Build speed together':this.streak+1e-8>=GROUP_TARGET_SECONDS?'Group goal cleared':'Stay together for 30s';
 }
 snapshot(){
  return {members:this.members,nearby:this.nearby,streak:Math.floor(this.streak+1e-8),
   best:Math.floor(this.best+1e-8),regroups:this.regroups,guidance:this.guidance,
   target:GROUP_TARGET_SECONDS};
 }
}
