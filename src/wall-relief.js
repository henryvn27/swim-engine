// Open rolling walls by letting one ordinary car with space ahead drift
// forward. Never remove traffic, move it sideways, or override braking.
export class WallRelief{
 constructor(){this.pace=new Map();this.nextCheck=0;this.until=0;}
 step(traffic,player,route,time){
  if(time<this.nextCheck)return this.pace;
  this.nextCheck=time+.25;
  if(time>=this.until)this.pace.clear();
  if(this.pace.size||player.speed<10)return this.pace;
  const lanes=Array.from({length:route.maxLane-route.minLane+1},()=>[]);
  const laneCount=lanes.length;
  for(const car of traffic){
   if(car.z<player.z+14||car.z>player.z+265)continue;
   lanes[car.lane-route.minLane]?.push(car);
   if(car.change&&!car.change.returning)lanes[car.change.to-route.minLane]?.push(car);
  }
  if(lanes.some(lane=>lane.length===0))return this.pace;
  const forecast=car=>car.z+car.speed*1.35;
  for(const pivot of lanes[0]){
   const mark=forecast(pivot);
   if(mark-player.z<34||mark-player.z>165)continue;
   const front=lanes.map(lane=>lane.filter(car=>Math.abs(forecast(car)-mark)<9).sort((a,b)=>Math.abs(forecast(a)-mark)-Math.abs(forecast(b)-mark))[0]);
   if(front.some(c=>!c))continue;
   let best=null,bestScore=-1;
   for(let lane=0;lane<laneCount;lane++){
    const c=front[lane];
    if(c.crew||c.police||c.ambientRole||c.braking||c.panic||c.hazards||c.change||c.emergency>0||c.speed<14)continue;
    const leader=lanes[lane].filter(v=>v!==c&&v.z>c.z).sort((a,b)=>a.z-b.z)[0];
    const room=leader?forecast(leader)-forecast(c)-(leader.length+c.length)/2:120;
    if(room<Math.max(41,c.speed*1.55))continue;
    const score=Math.min(room,110)+(lane>0&&lane<laneCount-1?9:0);
    if(score>bestScore){best=c;bestScore=score;}
   }
   if(best){this.pace.set(best.id,11);this.until=time+5.2;break;}
  }
  return this.pace;
 }
}
