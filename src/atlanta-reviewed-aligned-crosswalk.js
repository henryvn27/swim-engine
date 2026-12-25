// One source-guarded, photo-reviewed visual correction. The 2023 and 2024
// public Fulton orthophotos show the south West Peachtree/Third ladder
// crossing on the northbound approach. These are approximate paint facts,
// not a new lane, surveyed dimensions, legal control, or perception input.
import {crosswalkBands} from './atlanta-crosswalk-style.js';
import {supportedPaint,paintOverlapArea} from './atlanta-crosswalk-reach.js';

const ID='5996555215',WAY='311764308',JUNCTION='69228746';
const nodes=['69372785','5996555203','5416381248','5416381232','5416381242','5416381236',ID,JUNCTION,'5996555218','12431635879','6869921094','5996555223','69365771','5996555227','9659822926','69372259','9659296927','69372787'];
const points=[[-5.62,-2587.95],[-5.63,-2597.52],[-5.68,-2607.12],[-6.22,-2627.46],[-6.57,-2659.32],[-7.71,-2724.06],[-8,-2742.99],[-8.19,-2755.98],[-8.33,-2766.14],[-9.71,-2849.35],[-9.81,-2857.14],[-10.45,-2889.36],[-10.58,-2895.55],[-10.76,-2904.66],[-11.05,-2924.14],[-11.96,-2983.2],[-12.69,-3023.53],[-12.86,-3033.46]];
const tags={highway:'secondary',name:'West Peachtree Street Northwest',oneway:'yes',lanes:'4',maxspeed:'30 mph',surface:'asphalt'};
const plan=[[-8.19,-2755.98],[-14.7115,-2771.0046],[-22.9986,-2760.75],[-8.19,-2755.98],[-2.113,-2771.1956],[-14.7115,-2771.0046],[-8.19,-2755.98],[7.0905,-2757.1459],[-2.113,-2771.1956],[-8.19,-2755.98],[6.5049,-2750.8686],[7.0905,-2757.1459],[-8.19,-2755.98],[-1.6681,-2740.9553],[6.5049,-2750.8686],[-8.19,-2755.98],[-14.2666,-2740.7645],[-1.6681,-2740.9553],[-8.19,-2755.98],[-23.4002,-2754.45],[-14.2666,-2740.7645],[-8.19,-2755.98],[-22.9986,-2760.75],[-23.4002,-2754.45]];
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const tagsEqual=(a,b)=>!!a&&Object.keys(a).length===Object.keys(b).length&&Object.keys(b).every(k=>a[k]===b[k]);
const tris=v=>Array.from({length:v.length/9},(_,i)=>[v.slice(i*9,i*9+3),v.slice(i*9+3,i*9+6),v.slice(i*9+6,i*9+9)]);
export function reviewedAlignedCrosswalk({control,road,junction,layer,elevated,vertices,paint}){
 if(String(junction)!==JUNCTION||layer!==0||elevated||String(control?.id)!==ID||!control.connected||!equal(control.point,points[6])||
    !tagsEqual(control.tags,{highway:'crossing',crossing:'traffic_signals'})||String(road?.id)!==WAY||String(road.osmWay)!==WAY||road.clipped!==false||
    road.category!=='motor'||!equal(road.nodes,nodes)||!equal(road.points,points)||!tagsEqual(road.tags,tags))return null;
 if(vertices.length!==plan.length*3||!vertices.every(Number.isFinite)||plan.some(([x,z],i)=>Math.hypot(x-vertices[i*3],z-vertices[i*3+2])>.025))return null;
 const old=paint.find(m=>String(m.node)===ID&&m.kind==='mapped-crosswalk'&&m.style==='lines'&&m.styleSource==='modeled-unspecified');
 if(!old)return null;
 const faces=tris(vertices),width=12,depth=.90;
 // Photo-aligned border angle is 1.14 degrees from the source road normal;
 // center moves 0.8m south and 0.15m east on this same public approach.
 const c=[-7.837971284757228,-2742.1900904363556],slope=-.035,n=[1/Math.hypot(1,slope),slope/Math.hypot(1,slope)],u=[n[1],-n[0]];
 const p=(a,b)=>[c[0]+u[0]*a*depth+n[0]*(b-.5)*width,0,c[1]+u[1]*a*depth+n[1]*(b-.5)*width];
 const quad=(lo,hi,a,b)=>[[p(lo,a),p(lo,b),p(hi,a)],[p(hi,a),p(lo,b),p(hi,b)]];
 // Require full painted-corridor coverage including spaces between bars.
 if(quad(-1.26,1.26,.018,.982).some(t=>supportedPaint(t,faces,false)===null))return null;
 const bands=crosswalkBands({kind:'ladder:paired'},width),rung=bands.find(b=>b.role==='rung');
 // Eight pairs are visible in both dates; pitch and widths remain estimates.
 rung.across=Array.from({length:8},(_,i)=>[-.17,.17].map(off=>{const x=width*.5+(i-3.5)*1.55+off;return [(x-.095)/width,(x+.095)/width]})).flat();
 const out=[];
 for(const band of bands)for(const [a,b]of band.across)for(const t of quad(band.lo,band.hi,a,b)){
  const clipped=supportedPaint(t,faces,true);if(clipped===null)return null;out.push(...clipped);
 }
 const other=paint.filter(m=>m!==old).flatMap(m=>tris(m.vertices)),newFaces=tris(out);
 if(!newFaces.length||newFaces.some((t,i)=>paintOverlapArea(t,other)>1e-6||paintOverlapArea(t,newFaces.slice(0,i))>1e-6))return null;
 return {...old,vertices:out,style:'ladder:paired',styleSource:'fulton-2023-2024-orthophoto',spanSource:'fulton-2023-2024-reviewed-aligned-corridor'};
}
