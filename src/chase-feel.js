const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const gain=(rate,dt)=>1-Math.exp(-rate*dt);
export function steeringInput(input,speed,previous,dt){
 const target=input*clamp(.43/(1+speed*.10+speed*speed*.0036),.025,.43);
 // Firm initial response, gentler recentering; no lane centering.
 const rate=Math.abs(target)<Math.abs(previous)&&target*previous>=0?16:22;
 return previous+(target-previous)*gain(rate,dt);
}
export function groundedBrake(speed,demand,wet){
 if(speed<=.02)return 0;
 const highSpeedAssist=1.12*clamp((speed-30)/14,0,1);
 return (4.5+highSpeedAssist)*demand*(wet?.8:1);
}
