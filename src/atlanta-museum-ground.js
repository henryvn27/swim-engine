// Historic Fire Station No. 6 public street approach, NOT an operating site.
// Reduced 2m class-2 exterior ground cells, USGS GA_Statewide_B2_2018.
// No point cloud, interior, rooftop, or sensitive site data is retained.
import {MUSEUM_GROUND_SAMPLES} from './atlanta-museum-ground-data.js';
const samples=new Map(MUSEUM_GROUND_SAMPLES.map(([x,z,h])=>[x+','+z,h]));
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const depth=(x,z,a,b,c,d)=>Math.min(x-a,b-x,z-c,d-z);
export function museumPublicGround(x,z){
 // The two public streets meet outside the original north/west facade.
 // Do not blend ground from the unrelated elevated plateau on the south.
 const w=Math.max(depth(x,z,1436,1506,-773,-746.4),depth(x,z,1436,1463.5,-773,-722));
 if(w<=0)return null;
 const u=Math.round(x/2)*2,v=Math.round((z-1)/2)*2+1;
 let sum=0,total=0,nearest=Infinity;
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
  const xx=u+i*2,zz=v+j*2,h=samples.get(xx+','+zz),d=Math.hypot(xx-x,zz-z);
  if(!Number.isFinite(h)||d>3)continue;
  if(d<.001)continue;
  const k=1/(d*d+.12);sum+=h*k;total+=k;nearest=Math.min(nearest,d);
 }
 const exact=samples.get(x+','+z);if(Number.isFinite(exact)){sum=exact;total=1;nearest=0;}
 if(!total)return null;
 // Directly at a public facade edge, the source support itself supplies
 // a short taper. Elsewhere blend to coarse ground at the crop boundary.
 const nearFacade=x>=1459&&x<=1463.5&&z>=-747.9&&z<=-734||z>=-749&&z<=-746.4&&x>=1462&&x<=1485;
 return {h:sum/total-300,w:(nearFacade?1:smooth(w/5))*smooth((3.1-nearest)/1.4)};
}
export const MUSEUM_SITE_GROUND=Object.freeze({
 name:'historic-museum-public-ground',x0:1436,z0:-773,width:36,height:27,spacing:2,
 roadClearanceAt(x,z){return .20-.08*(museumPublicGround(x,z)?.w??0);},
 fineGroundAt(coarse,x,z){const base=coarse(x,z),q=museumPublicGround(x,z);return q?base+(q.h-.045-base)*q.w:base;}
});
