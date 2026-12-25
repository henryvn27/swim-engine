import {CAMPUS_WALK_GROUND_ROWS} from './atlanta-campus-walk-ground-data.js';
const rows=new Map(CAMPUS_WALK_GROUND_ROWS.map(([x,z,h])=>[x+','+z,h]));
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
// Only lower public road and walk exterior samples, not the uncertain
// upper parking terrace or unsampled building interiors. Local support
// tapers at missing cells rather than extending a grade across the site.
export function campusWalkGround(x,z){
 if(x<=-552||x>=-478||z<=-2962||z>=-2928)return null;
 const exact=rows.get(x+','+z),u=Math.round(x/2)*2,v=Math.round((z-1)/2)*2+1;let sum=0,weight=0,nearest=Infinity;
 if(Number.isFinite(exact)){sum=exact;weight=1;nearest=0;}
 else for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const xx=u+i*2,zz=v+j*2,h=rows.get(xx+','+zz),d=Math.hypot(xx-x,zz-z);if(!Number.isFinite(h)||d>2.8)continue;
  const k=1/(d*d+.12);sum+=k*h;weight+=k;nearest=Math.min(nearest,d);
 }
 if(!weight)return null;
 const edge=Math.min(x+552,-478-x,z+2962,-2928-z);
 return {h:sum/weight-300,w:smooth((2.8-nearest)/1.4)*smooth(edge/3)};
}
export const CAMPUS_WALK_SITE_GROUND=Object.freeze({name:'public-campus-fourth-street-ground',x0:-552,z0:-2962,width:38,height:18,spacing:2,
 roadClearanceAt(x,z){return .20-.08*(campusWalkGround(x,z)?.w??0)},
 fineGroundAt(coarse,x,z){const base=coarse(x,z),q=campusWalkGround(x,z);return q?base+(q.h-.045-base)*q.w:base;}
});
