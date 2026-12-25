import {pcmSiteElevation} from './atlanta-pcm-site.js';
import {hillApproachBase} from './atlanta-hill-scale.js';
// Site-grade reconstruction for the public Varsity parcel. The bare-earth
// 20 m DEM interpolates the adjacent freeway cut through the parking apron.
// Anchors are modeled street edge elevations from the shared road profiles,
// checked against the 2024 public county aerial of the site. Not surveyed.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
function interpolate(list,v){for(let i=1;i<list.length;i++)if(v<=list[i][0])return lerp(list[i-1][1],list[i][1],clamp((v-list[i-1][0])/(list[i][0]-list[i-1][0])));return list.at(-1)[1]}
const front=[[-235,-.30],[-231,-.30],[-213,-1.10],[-190,-.30],[-170,.47],[-149,1.13]];
const east=[[-2592,-3.45],[-2560,-1.90],[-2540,-1.10],[-2520,-.25],[-2500,.43],[-2477,1.22]];
const bounds={west:-234.2,east:-149.3,north:-2590.8,south:-2476.9};
export function varsitySiteElevation(raw,x,z){
 const h=raw(x,z);if(h==null||x<bounds.west||x>bounds.east||z<bounds.north||z>bounds.south)return h;
 const street=interpolate(front,x),longitudinal=interpolate(east,z)-1.22;
 let pad=street+longitudinal*.75;
 // Level the actual restaurant/canopy operating apron without filling the
 // freeway trench. Blend to the street edge and to the lower rear deck lot.
 const apronWeight=smooth((z+2540)/10)*smooth((-2477-z)/5)*smooth((-153-x)/5);
 const apron=lerp(-.68,-.24,smooth((x+215)/25));
 pad=lerp(pad,apron,apronWeight);
 // Spring Street ground slopes south to north; match the lot/sidewalk edge.
 const edgeWeight=smooth((x+155)/5.7);
 pad=lerp(pad,interpolate(east,z),edgeWeight);
 // At the north/back property edge, blend only within the site to the DEM.
 const northWeight=smooth((z-bounds.north)/3);
 pad=lerp(h,pad,northWeight);
 return pad;
}
export function siteAdjustedElevation(raw){const base=(x,z)=>varsitySiteElevation(raw,x,z);return (x,z)=>pcmSiteElevation(base,x,z)}
export function varsityRetainingWall(raw,adjusted){
 const out=[];const step=4,x=bounds.west;
 for(let z=bounds.north+3;z<bounds.south-.1;z+=step){const t=Math.min(bounds.south,z+step),a=adjusted(x,z)-.2,b=adjusted(x,t)-.2,ga=Math.min(a,raw(x-.45,z)-.8),gb=Math.min(b,raw(x-.45,t)-.8);if(Math.max(a-ga,b-gb)<.15)continue;
 out.push(x,a,z,x,ga,z,x,b,t,x,b,t,x,ga,z,x,gb,t);}
 return out;
}
// Keep the main commercial floor near the front entrance, while the
// open drive-in canopy uses its actual engineered apron and deck base.
export function landmarkBaseHeight(id,frame,elev){if(['108693219','108693220','108693212'].includes(String(id)))return elev(frame.x,frame.z+frame.d*.5)??elev(frame.x,frame.z)??0; // Public south frontage proxy, not survey.
 if(String(id)==='173532783')return elev(frame.x-frame.w*.5,frame.z)??elev(frame.x,frame.z)??0; // Historic museum: west public-frontage proxy, not survey.
 if(String(id)==='r18436011:0')return elev(254,-2852)??elev(frame.x,frame.z); // Public upper terrace; measured grade near 310.7m.
 if(String(id)==='234938419')return elev(100,-2860)??elev(frame.x,frame.z); // Low west public approach proxy 301.775m NAVD88.
 if(String(id)==='234938418')return elev(232,-2915)??elev(frame.x,frame.z); // Public east approach ~306.74m NAVD88.
 if(String(id)==='1300601309')return elev(234,-2857)??elev(frame.x,frame.z); // Coarse proxy matches the shared public plaza grade ~308.05m NAVD88; preconstruction sidewalk returns ~307.6m.
 if(String(id)==='234938413')return elev(234,-2833)??elev(frame.x,frame.z); // Coarse datum proxy matched to measured public terrace ~308.6m.
 if(String(id)==='234938416')return elev(217,-2775)??elev(frame.x,frame.z); // Public east street grade; broad facade base.
 if(String(id)==='886041059')return elev(238,-2724)??elev(frame.x,frame.z); // Public west grade; USGS median 310.09m vs coarse 310.23m.
 if(String(id)==='38977297')return elev(-190,-2479)??elev(frame.x,frame.z);return hillApproachBase(id,frame,elev)??elev(frame.x,frame.z)??0;}
export function foundationVertices(ring,base,elev,groundOffset=.85){
 const out=[];
 for(let i=1;i<ring.length;i++){const a=ring[i-1],b=ring[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(length/3));
 for(let j=0;j<n;j++){const u=j/n,v=(j+1)/n,ax=lerp(a[0],b[0],u),az=lerp(a[1],b[1],u),bx=lerp(a[0],b[0],v),bz=lerp(a[1],b[1],v);
 const ay=Math.min(base,(elev(ax,az)??base)-groundOffset),by=Math.min(base,(elev(bx,bz)??base)-groundOffset);
 if(Math.max(base-ay,base-by)<.04)continue;
 out.push(ax,base,az,ax,ay,az,bx,base,bz,bx,base,bz,ax,ay,az,bx,by,bz);}
 }
 return out;
}
