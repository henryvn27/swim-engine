// Original, Atlanta-inspired freeway sequence. Stations are game-space metres
// along Z, not geographic coordinates or a surveyed reconstruction.
export const TUNNEL={start:788,end:960,ceiling:5.65};
export const MERGE={start:502,full:556,taper:631,end:755,overpass:553};
const unit=x=>Math.min(1,Math.max(0,x));
const ease=u=>u*u*u*(10-15*u+6*u*u);
const slope=u=>30*u*u*(1-u)*(1-u);
const phase=(z,a,b)=>unit((z-a)/(b-a));
export function connectorOffset(z){return 51*(ease(phase(z,238,538))-ease(phase(z,803,1303)));}
export function connectorSlope(z){return 51*(slope(phase(z,238,538))/300-slope(phase(z,803,1303))/500);}
export function rampWidth(z){return 3.65*(ease(phase(z,MERGE.start,MERGE.full))-ease(phase(z,MERGE.taper,MERGE.end)));}
export function tunnelBlend(z){return ease(phase(z,TUNNEL.start,TUNNEL.start+23))-ease(phase(z,TUNNEL.end-29,TUNNEL.end));}
export function connectorSection(z){
 if(z>=238&&z<MERGE.start)return 'curve';
 if(z>=MERGE.start&&z<MERGE.end)return 'merge';
 if(z>=TUNNEL.start&&z<TUNNEL.end)return 'tunnel';
 if(z>=TUNNEL.end&&z<1303)return 'skyline';
 return 'main';
}
export function tunnelHeadlights(z){return ease(phase(z,TUNNEL.start-28,TUNNEL.start-2))-ease(phase(z,TUNNEL.end-3,TUNNEL.end+15));}
