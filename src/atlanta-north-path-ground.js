import {NORTH_PATH_GROUND_CELLS} from './atlanta-north-path-ground-data.js';
// Class-2 median samples from the existing public PATH/road/sidewalk
// corridors only. No classified building or privately operational detail.
const x0=-900,z0=-2523,spacing=2,width=76,height=67;
const xmax=x0+(width-1)*spacing,zmax=z0+(height-1)*spacing;
export const northPathDetailed=(x,z)=>x>=x0&&x<=xmax&&z>=z0&&z<=zmax;
const inBox=northPathDetailed;
const cells=new Map(NORTH_PATH_GROUND_CELLS.map(([i,j,h])=>[i+','+j,h]));
const clamp=t=>Math.max(0,Math.min(1,t)),smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
export function northObservedGround(x,z){
 if(!inBox(x,z))return null;
 const i0=Math.round((x-x0)/spacing),j0=Math.round((z-z0)/spacing);let min=Infinity,total=0,weight=0;
 for(let j=j0-2;j<=j0+2;j++)for(let i=i0-2;i<=i0+2;i++){const h=cells.get(i+','+j),d=Math.hypot(x-x0-i*spacing,z-z0-j*spacing);if(h==null||d>3.0)continue;if(d<.001)return {h:h-300,support:0};const w=1/(d*d+.1);min=Math.min(min,d);total+=h*w;weight+=w;}
 return weight?{h:total/weight-300,support:min}:null;
}
export const NORTH_PATH_SITE_GROUND=Object.freeze({name:'north-avenue-public-path-ground',x0,z0,spacing,width,height,
 fineGroundAt(coarse,x,z){const base=coarse(x,z),q=northObservedGround(x,z);if(!q)return base;const edge=Math.min(x-x0,xmax-x,z-z0,zmax-z),w=smooth(edge/5)*smooth((3-q.support)/1.5);
 // Existing pavement surfaces sit over the ground; leave 15cm below the
 // observed top. The common road sampler still clips underneath roads.
 return base+((q.h-.15)-base)*w;}
});
const localWidths={'1222367318':3.1,'1317656142':3.4,'924968790':1.8};
export function northPathWidth(id,x,z,fallback){const measured=localWidths[String(id)];if(!measured||!inBox(x,z))return fallback;
 const edge=Math.min(x-x0,xmax-x,z-z0,zmax-z);return fallback+(measured-fallback)*smooth(edge/4);
}
