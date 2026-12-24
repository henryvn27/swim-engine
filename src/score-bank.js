// Original arcade streak scoring. Every collision resets the active streak;
// a best streak is a maximum, never the sum of many crashed runs.
export const COMBO_TIME=3.6;
// Use the speedometer's mph conversion; points per meter ramp from 80 to 140 mph.
export const distanceSpeedMultiplier=speedMps=>Number.isFinite(speedMps)
 ? 1+Math.min(1,Math.max(0,(speedMps*2.23694-80)/60))
 : 1;
export class ScoreBank{
 constructor(){this.score=0;this.pending=0;this.combo=1;this.time=0;this.best=0;}
 add(points){this.pending+=points;this.score=this.pending;this.best=Math.max(this.best,Math.floor(this.pending));}
 pass(gap,speed){
  if(!Number.isFinite(gap)||gap<-.06||gap>=1.35)return 0;
  const base=gap<.48?350:gap<.93?200:100;
  const pace=Math.max(.7,Math.min(2.2,speed/30));
  const points=Math.round(base*pace*this.combo);
  this.add(points);this.combo=Math.min(10,this.combo+1);this.time=COMBO_TIME;return points;
 }
 tick(dt,contact=false,distance=0,speed=0){
  if(contact){
   const points=Math.floor(this.pending);this.pending=0;this.score=0;this.combo=1;this.time=0;
   return points>0?'crashed':null;
  }
  if(distance>0)this.add(distance*.46*this.combo*distanceSpeedMultiplier(speed));
  if(this.time>0){this.time=Math.max(0,this.time-dt);if(this.time===0)this.combo=1;}
  return null;
 }
}
