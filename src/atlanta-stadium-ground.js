// The public map pitch w42793716 and classified 2018 USGS surface
// measurements establish the field plane, not the terrain beneath stands.
// Only the pitch and modest observed flat apron receive the fitted grade.
// Outside, the ordinary DEM is restored by the shared adaptive patch.
export const STADIUM_PITCH=Object.freeze([[-491.86,-2651.51],[-489.37,-2539.94],[-539.97,-2538.82],[-542.46,-2650.39]]);
export const STADIUM_PITCH_M=279.27;
const distance=(p,a,b)=>{const vx=b[0]-a[0],vz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*vx+(p[1]-a[1])*vz)/(vx*vx+vz*vz)));return Math.hypot(p[0]-a[0]-t*vx,p[1]-a[1]-t*vz);};
function onFieldApron(p){
 let inside=false,edge=Infinity;
 for(let i=0;i<STADIUM_PITCH.length;i++){const a=STADIUM_PITCH[i],b=STADIUM_PITCH[(i+1)%STADIUM_PITCH.length];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;edge=Math.min(edge,distance(p,a,b));}
 return inside||edge<=4;
}
const x0=-566,z0=-2675,spacing=2,width=51,height=81,nodata=-9999;
export const STADIUM_FIELD_GROUND=Object.freeze({name:'measured-stadium-pitch-plane',source:'USGS GA_Statewide_B2_2018 measured public playing surface; OSM w42793716 outline',x0,z0,spacing,width,height,nodata,
 elevations:Array.from({length:height},(_,j)=>Array.from({length:width},(_,i)=>onFieldApron([x0+i*spacing,z0+j*spacing])?STADIUM_PITCH_M:nodata))});
