// Egotop-down rendering geometry only. Marks every real station and plots
// only measured echoes, using their actual measured angle and range.
export function plotUltrasonic(packet,{cx=77,cy=60,scale=7.5}={}){
 return (packet?.sensors??[]).filter(s=>Number.isFinite(s?.mount?.x)&&Number.isFinite(s?.mount?.z)).map(s=>{
  const start={x:cx+s.mount.x*scale,y:cy+s.mount.z*scale};
  const hit=Number.isFinite(s.rangeM)&&s.rangeM>=0&&Number.isFinite(s.echoBearingDeg),a=s.echoBearingDeg*Math.PI/180;
  return {id:s.id,start,end:hit?{x:start.x+Math.sin(a)*s.rangeM*scale,y:start.y-Math.cos(a)*s.rangeM*scale}:null,feet:hit?Math.round(s.rangeM*3.28084):null};
 });
}
