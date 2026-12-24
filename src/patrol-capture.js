// Arcade Patrol follows the same collision and passing rules as normal traffic.
const installed=new WeakSet();
export const PATROL_LIMIT=120;
const CAPTURE_HOLD=1.25;
const MATCH_HOLD=.75;
const CLOSE=9.5;

export function installPatrolCapture(sim,{challenging=false}={}){
 const patrol=sim.patrol;
 if(sim.mode!=='patrol'||!patrol||installed.has(patrol))return false;
 installed.add(patrol);
 let closeFor=0,slowing=false,responding=false;
 const matchHold=challenging?2.45:MATCH_HOLD,captureHold=challenging?1.65:CAPTURE_HOLD,closeThreshold=challenging?8.75:CLOSE;
 const snapshot=patrol.snapshot.bind(patrol);
 if(challenging)patrol.snapshot=()=>({...snapshot(),matchProgress:closeFor/matchHold});
 const finish=result=>{patrol.phase='complete';patrol.result=result;};
 patrol.step=(cars,player,dt,contact)=>{
  if(patrol.result)return;
  patrol.elapsed+=dt;
  const target=cars.find(c=>c.id===patrol.targetId);
  patrol.active=!!player.emergency;
  if(!target){finish('Suspect escaped');return;}
  const dz=target.z-player.z,dx=target.x-player.x;
  patrol.range=Math.hypot(dz,dx);
  patrol.direction=dz<-4?'Behind':Math.abs(dx)>2.5?(dx<0?'Ahead left':'Ahead right'):'Ahead';
  if(patrol.range>560){finish('Suspect escaped');return;}
  if(patrol.elapsed>=PATROL_LIMIT){finish('Time ran out');return;}

  const pressure=patrol.active&&patrol.range<95&&dz>-8;
  if(pressure&&!responding){
   // A stronger ordinary passing preference, not a hand-authored path. The
   // traffic solver still checks both sides, signals and can abort the pass.
   target.cooldown=Math.min(.18,target.cooldown||0);
   target.decisionTimer=0;
  }
  responding=pressure;
  target.style=pressure?'assertive':'normal';
  target.desired=pressure?(challenging?42:37):32;

  const close=patrol.active&&patrol.range<=closeThreshold;
  const matching=close&&!contact&&dz>=0&&Math.abs(dx)<2.4&&Math.abs(player.speed-target.speed)<(challenging?2.8:4)&&!target.change;
  closeFor=matching?Math.min(matchHold,closeFor+dt):Math.max(0,closeFor-dt*2);
  if(matching&&!challenging)target.cooldown=Math.max(.35,target.cooldown||0);
  if(closeFor>=matchHold-1e-8&&target.speed>2.5)slowing=true;
  if(!patrol.active||patrol.range>20)slowing=false;
  if(slowing){target.desired=0;target.cooldown=Math.max(.6,target.cooldown||0);}

  // Physical contact never completes the objective. The actual rendered
  // target and cruiser both have to remain stopped and within reach.
  const secured=close&&!contact&&Math.abs(dx)<=4&&Math.abs(player.speed)<=3&&Math.abs(target.speed)<=2.5;
  patrol.held=secured?Math.min(captureHold,patrol.held+dt):0;
  patrol.progress=patrol.held/captureHold;
  patrol.phase=secured?'securing':slowing?'slowing':!patrol.active?'opening':closeFor>0?'matching':pressure?'chasing':'closing';
  if(patrol.held>=captureHold-1e-8){patrol.progress=1;finish('Suspect caught');}
 };
 return true;
}
