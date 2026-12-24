// Browser-only Group Swim AI. The shared traffic solver still checks each
// signaled move and drives every teammate through the same physical bodies.
import {LANE,neighbors} from './traffic.js';

const installed=new WeakSet();
const GROUP_OPEN_PACE=71.5;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const laneX=l=>(l-2)*LANE;
const gap=(a,b)=>b.z-a.z-(a.length+b.length)/2;
const profiles=[
 {burst:7,margin:0,settle:1.0,bias:-.7},
 {burst:6,margin:1,settle:1.25,bias:.7},
 {burst:8,margin:.4,settle:1.1,bias:.7},
 {burst:6,margin:2,settle:1.5,bias:-.7},
];

function pocket(c,occupants,lane,profile,catching=false){
 const {front,back}=neighbors(occupants,c,lane,true);
 const closing=front?Math.max(0,c.speed-front.speed):0;
 const rearClosing=back?Math.max(0,back.speed-c.speed):0;
 const forward=front?gap(c,front):200;
 const rear=back?gap(back,c):200;
 const predicted=forward-closing*2.8;
 // Reserve space both during the merge and after its signal finishes.
 const safe=forward>Math.max(11,.61*c.speed)+closing*1.65+profile.margin
  &&rear>Math.max(11,.65*(back?.speed||0))+rearClosing*1.65+profile.margin;
 const flow=catching
  ?front?Math.min(96,Math.sqrt(front.speed**2+2*3.2*Math.max(0,forward-22))):96
  :front?Math.min(57,front.speed+Math.max(0,predicted-14)*.22):57;
 return {safe,front,forward,score:flow+clamp(predicted,0,100)*.055};
}

export function installGroupPocketAI(sim,{paceLeader=false}={}){
 const group=sim.group;
 if(sim.mode!=='group'||!group||installed.has(group))return false;
 installed.add(group);
 const baseStep=group.step.bind(group);
 const brains=new Map();
 let pursuitHold=0;
 // Group is browser-only. Give its crew extra physical throttle without
 // changing the shared traffic solver or ranked replay rules.
 const syncTraffic=sim.car.syncTraffic.bind(sim.car);
 sim.car.syncTraffic=(traffic,center,heading)=>{
  syncTraffic(traffic,center,heading);
  for(const car of traffic){
   if(car.crew&&car.comfortAccel>=5){
    const body=sim.car.npcs.get(car.id);
    if(body)body.pursuitAccel=car.comfortAccel;
   }
  }
 };
 group.step=(traffic,p,dt)=>{
  const fastPace=p.speed>32;
  const fullPace=p.speed>20&&sim.p?.throttle>.85;
  pursuitHold=fullPace?3.2:Math.max(0,pursuitHold-dt);
  const previous=!paceLeader&&(fastPace||fullPace)?new Map(traffic.filter(c=>c.crew).map(c=>[c.id,c.desired])):null;
  baseStep(traffic,p,dt);
  const lane=clamp(Math.round(p.x/LANE)+2,sim.route.minLane,sim.route.maxLane);
  const player={...p,id:-1,lane,width:sim.spec.width,length:sim.spec.length,relativeYaw:sim.yaw};
  const occupants=[...traffic,player];
  const crew=traffic.filter(c=>c.crew);
  const rearGap=Math.min(0,...crew.map(c=>c.z-p.z));
  const paceCeiling=Math.max(fullPace?89:56,Math.min(97,p.speed+13));
  const frontCrew=Math.max(...crew.map(c=>c.z));
  const edgeLane=l=>l===sim.route.minLane||l===sim.route.maxLane;
  for(const c of crew){
   // Formation is a longitudinal pace target, not a lane assignment.
   delete c.crewPreferredLane;
   let b=brains.get(c.id);
   if(!b){b={at:group.time+.35+(c.id%4)*.23,until:0};brains.set(c.id,b);}
   const profile=profiles[(c.id-900000)%profiles.length];
   const bend=paceLeader?Math.max(...[0,36,76,120].map(d=>Math.abs(sim.route.heading(c.z+d+10)-sim.route.heading(c.z+d)))):0;
   const offset=c.z-p.z;
   const stayingTogether=paceLeader||p.speed>=13&&offset<45;
   const trailing=c.crewSlot-offset;
   const catchingUp=fastPace&&trailing>5;
   const chasing=paceLeader||offset< -24&&(p.speed>36||pursuitHold>0);
   c.comfortAccel=(fullPace&&offset<32)||chasing?8.5:catchingUp?7.2:fastPace?5:3.65;
   if(!paceLeader&&chasing&&offset< -45)b.rejoinUntil=group.time+6;
   if(paceLeader){
    const from=c.leadDesired??c.speed;
    const gapToCrew=frontCrew-c.z;
    const openPace=GROUP_OPEN_PACE+profile.burst*.28+clamp((gapToCrew-32)*.035,-1,5);
    const edgeCap=edgeLane(c.lane)&&bend>.018?clamp(Math.sqrt(60/bend),42,76):76;
    const target=Math.min(openPace,edgeCap,clamp(76-(offset-410)*.13,42,76));
    c.desired=c.leadDesired=from+(target-from)*Math.min(1,dt*4.3);
    c.headway=.69; c.comfortBrake=4.9; c.decisionTimer=Math.max(c.decisionTimer||0,.5);
   }else if(previous){
    const from=previous.get(c.id);
    const formation=p.speed+clamp(trailing*.36,-12,13);
    const sprint=chasing?Math.min(97,Math.max(p.speed+20,89)):fullPace&&offset<32?paceCeiling:formation;
    const target=clamp(sprint,15,chasing?97:paceCeiling);
    c.desired=from+(target-from)*Math.min(1,dt*4.3);
   }
   const focus=b.target!==undefined&&group.time<b.until&&occupants.find(t=>t.id===b.target&&t.z-c.z>-14);
   if(focus&&stayingTogether&&!chasing){
    const burst=Math.max(0,profile.burst-clamp((offset-32)*.50,0,profile.burst));
    const passPace=Math.max(p.speed,focus.speed)+burst+Math.max(0,-offset-25)*.12;
    const target=clamp(fullPace?Math.max(c.desired,passPace):passPace,15,paceCeiling);
    c.desired+=(target-c.desired)*Math.min(1,dt*3.8);
   }else if(!focus)b.target=undefined;
   // When opening a gap ahead, idle the burst soon enough to keep the crew
   // in frame and within the existing regroup zone.
   if(group.time<(b.rejoinUntil||0)&&offset> -40){
    const room=Math.max(0,18-offset);
    const settle=p.speed+Math.sqrt(2*3.5*room);
    c.desired=Math.min(c.desired,settle);
   }
   if(!paceLeader&&offset>42)c.desired=Math.min(c.desired,Math.max(6,p.speed-(offset-37)*.32));
   if(!paceLeader&&rearGap< -52&&offset>10)c.desired=Math.min(c.desired,Math.max(9,p.speed-clamp((-rearGap-52)*.30,0,6)));
   if(group.time<b.at||!stayingTogether||c.change||(!chasing&&c.cooldown>0)||c.panic||c.hazards||c.emergency>0||Math.abs(c.x-laneX(c.lane))>.40)continue;
   b.at=group.time+(chasing?.23:.32)+(c.id%4)*.07;
   const here=pocket(c,occupants,c.lane,profile,chasing);
   const blocked=here.front&&!here.front.crew&&here.front.id!==-1&&here.forward<(chasing?205:105)
    &&here.front.speed<Math.max(c.desired,c.speed,p.speed+2);
   const queue=here.front&&(here.front.crew||here.front.id===-1)&&gap(c,here.front)<46
    &&(!chasing||here.front.speed<(paceLeader?c.desired:p.speed)-4);
   const corridor=!paceLeader&&chasing&&c.lane!==lane?pocket(c,occupants,lane,profile,true):null;
   const routeGain=corridor?clamp((corridor.score-here.score)*.65,0,26):0;
   if(!blocked&&!queue&&!focus&&routeGain<4)continue;
   let chosen=null,best=here.score+(blocked?(paceLeader?.35:1.0):queue?3.2:4.8);
   for(const next of [c.lane-1,c.lane+1]){
    if(next<sim.route.minLane||next>sim.route.maxLane)continue;
    const path=pocket(c,occupants,next,profile,chasing);
    const aheadCrew=path.front?.crew&&gap(c,path.front)<44;
    // Reward the first leg of a clear two-lane route, without skipping
    // lanes or reserving a second gap before it is safe.
    const corridorBonus=Math.abs(next-lane)<Math.abs(c.lane-lane)?routeGain:0;
    const edge=edgeLane(next);
    if(paceLeader&&edge&&sim.route.id==='connector'&&bend>.022)continue;
    const curvePenalty=paceLeader&&edge?Math.min(10,bend*300):0;
    const gain=path.score+corridorBonus-curvePenalty+(next>c.lane?profile.bias:-profile.bias)-(aheadCrew?2:0);
    if(path.safe&&gain>best){best=gain;chosen=next;}
   }
   if(chosen===null){
    // Land in the pocket we already have when the adjacent ones are occupied.
    if(blocked&&gap(c,here.front)>25){b.target=here.front.id;b.until=group.time+2.2;}
    continue;
   }
   if(blocked||queue){b.target=here.front.id;b.until=group.time+8;}
   if(chasing)b.at=group.time+(paceLeader?2.55:2.6);
   c.change={from:c.lane,to:chosen,startX:c.x,t:-.70,duration:paceLeader?1.9:chasing?1.60:1.85};
   c.cooldown=2.55+profile.settle;
  }
 };
 return true;
}
