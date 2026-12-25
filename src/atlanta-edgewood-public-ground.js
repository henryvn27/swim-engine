// Class-2 public frontage/road grade only. No raw returns or building interiors.
import {EDGEWOOD_PUBLIC_GROUND_SAMPLES} from './atlanta-edgewood-public-ground-data.js';
const rows=new Map(EDGEWOOD_PUBLIC_GROUND_SAMPLES.map(([x,z,h])=>[x+','+z,h]));
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
export function edgewoodPublicGround(x,z){
 const depth=Math.min(x-1457.5,1505.5-x,z+637.5,-618-z);
 if(depth<=0)return null;
 const u=Math.round(x/2)*2,v=Math.round((z-1)/2)*2+1,exact=rows.get(x+','+z);
 let sum=0,total=0,nearest=Infinity;
 if(Number.isFinite(exact)){sum=exact;total=1;nearest=0;}
 else for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
  const xx=u+i*2,zz=v+j*2,h=rows.get(xx+','+zz),d=Math.hypot(xx-x,zz-z);
  if(!Number.isFinite(h)||d>3)continue;
  const k=1/(d*d+.12);sum+=h*k;total+=k;nearest=Math.min(nearest,d);
 }
 if(!total)return null;
 // The measured public exterior at the storefront edge is bounded by
 // the façade rather than a fictitious fade to depressed terrain.
 const facade=x>=1460.6&&x<=1502.1&&z>=-637.3&&z<=-632;
 return {h:sum/total-300,w:(facade?1:smooth(depth/4))*smooth((3.1-nearest)/1.4)};
}
export const EDGEWOOD_SITE_GROUND=Object.freeze({
 name:'edgewood-public-frontage',x0:1456,z0:-639,width:26,height:12,spacing:2,
 roadClearanceAt(x,z){return .20-.08*(edgewoodPublicGround(x,z)?.w??0);},
 fineGroundAt(coarse,x,z){const base=coarse(x,z),q=edgewoodPublicGround(x,z);return q?base+(q.h-.045-base)*q.w:base;}
});
