// Original site-reference geometry, not traced or redistributed City polygons.
// OSM path centerlines retain IDs; widths/materials are approximate visual
// measurements from the 2024 Fulton public orthophoto. Heights are measured
// nearest-ground medians from USGS 2018 class-2 lidar (absolute metre - 300).
export const HILL_LAWN_CENTER=[-654.95,-2516.86];
export const HILL_PATH_STYLE=Object.freeze({
 // Tech Tower Lawn radial paths, periodic reddish paver bands in concrete.
 '240798158':{width:4.1,material:'concrete',bands:true},
 '9263267':{width:3.8,material:'concrete',bands:true},
 '241193244':{width:4.0,material:'concrete',bands:true},
 '552248717':{width:3.9,material:'concrete',bands:true},
 '595330198':{width:3.8,startWidth:4.7,material:'concrete',bands:false},
 '240798169':{width:3.6,material:'concrete',bands:false},
 // Terraced approach and paths around the Tower; actual campus brick and
 // pale concrete stair treads, not generic 1.6m gray ribbons.
 '241193245':{width:3.4,material:'brick'},
 '44116567':{width:2.7,material:'brick'},
 '44116562':{width:4.4,material:'brick'},
 '552248716':{width:4.6,material:'concrete'},
 '44116563':{width:3.0,material:'brick'},
 '44116564':{width:3.0,material:'brick'},
 '44116565':{width:2.2,material:'brick'},
 '44116566':{width:2.2,material:'brick'},
 '44116590':{width:3.5,material:'brick'},
 '43934229':{width:3.0,material:'concrete'},
 '43934230':{width:2.8,material:'concrete'},
 '43934231':{width:3.0,material:'concrete'},
 '241039486':{width:3.4,material:'concrete'},
 '241039487':{width:4.1,material:'concrete',bands:true},
 '43934222':{width:3.2,material:'concrete'},
 '43934223':{width:2.6,material:'concrete'},
 '43934225':{width:2.7,material:'concrete'},
 '43934227':{width:2.6,material:'concrete'},
 '924968738':{width:4.3,material:'concrete'},
 '1453216739':{width:3.2,material:'concrete'},
 '43674549':{width:2.8,material:'concrete'},
 '43674701':{width:2.3,material:'concrete'},
 '43674703':{width:2.0,material:'concrete'},
 '43674853':{width:2.5,material:'concrete'},
 '924968742':{width:2.4,material:'concrete'},
 '924968744':{width:2.5,material:'concrete'},
 '43674551':{width:3.0,material:'concrete'},
 '43674718':{width:3.3,material:'concrete'},
 '43674713':{width:2.4,material:'concrete'},'43674714':{width:2.4,material:'concrete'},'43674715':{width:3.2,material:'concrete'},
});
export const HILL_PROMENADE_WIDTH=Object.freeze({'561765803':5.0,'561765801':5.0,'561765799':4.6});
// "whole" runs use mapped stair centerlines. Two real stair flights are
// visible in 2024 aerial but tagged merely footway in OSM. Their limits are
// independently measured along the existing OSM centerline (z south).
export const HILL_STAIR_RUNS=Object.freeze({
 '43674549':{whole:true,y0:1.21,y1:-.45,samples:[9,16]},
 '43674701':{whole:true,y0:-12.38,y1:-8.66,samples:[17,7]},
 '43674703':{whole:true,y0:-4.97,y1:-3.31,samples:[6,24]},
 '43674853':{whole:true,y0:-3.26,y1:-1.84,samples:[10,19]},
 '924968742':{whole:true,y0:-12.235,y1:-10.79,samples:[18,15]},
 '924968744':{whole:true,y0:-12.34,y1:-13.41,samples:[22,35]},
 '43674551':{whole:true,y0:-4.12,y1:-5.165,samples:[17,18]},
 '43674718':{whole:true,y0:-8.825,y1:-6.7,samples:[14,5]},
 // Upper landings obscured in lidar, rise estimate from visible entrance stairs.
 '43674713':{whole:true,y0:1.95,y1:1.36,samples:[3,10],estimated:true},
 '43674714':{whole:true,y0:1.95,y1:1.61,samples:[2,10],estimated:true,estimatedCount:3},
 '43674715':{whole:true,y0:1.95,y1:1.31,samples:[0,9],estimated:true},
 '44116562':{z0:-2556.6,z1:-2552.15,y0:1.21,y1:-.53,samples:[20,21]},
 '552248716':{z0:-2549.5,z1:-2540.85,y0:-.64,y1:-4.26,samples:[8,17]},
});
// These stair models belong to the landmark building author, not an extra
// generic flight. Their mapped centerlines still support approach selection.
// These are observed radial/terraced approach connectors, not sidewalks
// running alongside the service road. They must meet the carriageway once
// instead of being consumed by a falsely parallel road-side strip.
export const HILL_PAVEMENT_CONNECTORS=new Set(['240798158','9263267','241193244','552248717','595330198','240798169','44116562','552248716']);
export const HILL_AUTHORED_STAIRS=new Set(['43674552','43674705','43674706']);
const HILL_FORECOURT={kind:'brick',outer:[[-694.7,-2566.8],[-678.0,-2566.8],[-678.0,-2560.2],[-680.0,-2558.5],[-683.0,-2557.1],[-686.9,-2556.6],[-691.7,-2557.8],[-694.7,-2560.0]],holes:[],grade:1.21,gradeZ0:-2556.6,slope:-.10/10.2,gradeX0:-686.9,slopeX:-.018};
const HILL_UPPER_LANDING={kind:'concrete',outer:[[-690.3,-2570.94],[-683.68,-2570.91],[-683.68,-2568.51],[-685.21,-2567.92],[-688.41,-2567.92],[-690.3,-2568.54]],holes:[],grade:1.95};
const HILL_CARNEGIE_APRON={kind:'concrete',outer:[[-650.922,-2575.699],[-644.222,-2575.771],[-645.7,-2572.0],[-649.1,-2571.95]],holes:[],grade:-1.22,gradeZ0:-2575.68,slope:-.052};
// The central cross-path landing and the lower stair-to-road apron are
// continuous planar hardscape in the 2024 aerial. Their two endpoint
// elevations come from the measured stair profile and lower pavement.
const HILL_MIDDLE_LANDING={kind:'brick',outer:[[-689.18,-2552.19],[-684.75,-2552.19],[-684.65,-2549.46],[-689.25,-2549.46]],holes:[],grade:-.53,gradeZ0:-2552.15,slope:-.11/2.65};
const HILL_LOWER_LANDING={kind:'concrete',outer:[[-689.06,-2540.89],[-684.43,-2540.89],[-684.32,-2538.1],[-689.03,-2538.1]],holes:[],grade:-4.26,gradeZ0:-2540.85,slope:-.05/2.75};
export function hillShapeGrade(shape,x,z,fallback){return shape.grade===undefined?fallback:shape.grade+(shape.slope??0)*(z-(shape.gradeZ0??z))+(shape.slopeX??0)*(x-(shape.gradeX0??x));}
function ringDistance(r,x,z){let inside=false,d=Infinity;for(let i=0,j=r.length-1;i<r.length;j=i++){
 const a=r[j],b=r[i],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz,t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/Math.max(l,1e-8)));
 d=Math.min(d,Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t));
 if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }return inside?0:d;}
export const HILL_TOE_ANCHORS=[
 // Measured exterior stair toe positions supplied by the separate building audit.
 [-647.57,-2575.85,-1.22,4.0],[-675.14,-2624.91,-1.31,4.0],[-636.28,-2628.0,-3.12,4.0],
 [-686.8,-2561.4,1.265,5.0],[-686.8,-2565.38,1.31,4.0],
 [-686.99,-2551.38,-.53,3.0],[-686.7,-2538.07,-4.31,3.5],
 [HILL_LAWN_CENTER[0],HILL_LAWN_CENTER[1],-4.98,5.5],
];
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
export function hillPathAnchors(paths){
 const result=HILL_TOE_ANCHORS.slice();
 for(const r of paths){const d=HILL_STAIR_RUNS[String(r.osmWay??r.id)];if(!d)continue;
  const run=hillRun(r);if(!run)continue;const a=atStation(r,run.s0),b=atStation(r,run.s1);
  result.push([a[0],a[1],run.y0,3.0],[b[0],b[1],run.y1,3.0]);
 }return result;
}
export function hillApproachHeight(x,z,base,anchors){
 const lawn=Math.hypot(x-HILL_LAWN_CENTER[0],z-HILL_LAWN_CENTER[1]);
 if(lawn<9)return base+(-4.99-base)*smooth((9-lawn)/3.5);
 let closest=null;
 for(const a of anchors){const d=Math.hypot(x-a[0],z-a[1]);if(d<a[3]&&(!closest||d<closest.d))closest={a,d};}
 let h=base;if(closest){const {a,d}=closest,w=smooth(1-d/a[3]);h=base+(a[2]-base)*w;}
 // Real terrace crossfall is in the classified ground: west median 1.405m, east 1.11m, middle 1.24–1.32m. Join adjacent paths to that same sloped plane, tapering only beyond its measured edge.
 for(const shape of [HILL_FORECOURT,HILL_CARNEGIE_APRON,HILL_MIDDLE_LANDING,HILL_LOWER_LANDING]){if(Math.abs(x-shape.outer[0][0])>23||Math.abs(z-shape.outer[0][1])>14)continue;const d=ringDistance(shape.outer,x,z);if(d<1.5)h+=(hillShapeGrade(shape,x,z,h)-h)*smooth(1-d/1.5);}
 return h;
}
const length=(r)=>r.points.slice(1).reduce((s,p,i)=>s+Math.hypot(p[0]-r.points[i][0],p[1]-r.points[i][1]),0);
export function atStation(r,s){
 const p=r.points;let station=0;
 for(let i=1;i<p.length;i++){const l=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);if(s<=station+l+1e-8){const t=Math.max(0,Math.min(1,(s-station)/Math.max(l,1e-8)));return [p[i-1][0]+(p[i][0]-p[i-1][0])*t,p[i-1][1]+(p[i][1]-p[i-1][1])*t]}station+=l;}
 return p.at(-1);
}
function zStation(r,z){let s=0;for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(z>=Math.min(a[1],b[1])&&z<=Math.max(a[1],b[1])&&Math.abs(b[1]-a[1])>1e-5)return s+l*(z-a[1])/(b[1]-a[1]);s+=l;}return null;}
export function hillRun(r){
 const d=HILL_STAIR_RUNS[String(r.osmWay??r.id)];if(!d)return null;
 const s0=d.whole?0:zStation(r,d.z0),s1=d.whole?length(r):zStation(r,d.z1);
 if(s0==null||s1==null||s1<=s0)return null;
 const count=d.estimatedCount??Math.round(Math.abs(d.y1-d.y0)/.16),tread=(s1-s0)/count;
 if(count<2||tread<.20||tread>.85)return null;
 return {...d,s0,s1,count,tread,rise:(d.y1-d.y0)/count};
}
export function hillPathProfile(r,spacing){
 const total=length(r),style=HILL_PATH_STYLE[String(r.osmWay??r.id)],run=hillRun(r),cuts=[0,total];let s=0;
 for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let j=1,n=Math.ceil(d/spacing);j<=n;j++)cuts.push(s+d*j/n);s+=d;}
 if(style?.bands)for(let a=2.1;a<total;a+=5.5){cuts.push(a,Math.min(total,a+.85));}
 if(run)for(let i=0;i<=run.count;i++)cuts.push(run.s0+i*run.tread);
 // Avoid extra subdivisions within each stair tread: a single level surface
 // per tread, with a riser at the end. Preserve path shape beyond the flight.
 const station=cuts.filter(s=>!run||s<=run.s0+1e-7||s>=run.s1-1e-7||Math.abs((s-run.s0)/run.tread-Math.round((s-run.s0)/run.tread))<1e-7).sort((a,b)=>a-b).filter((v,i,a)=>i===0||v-a[i-1]>1e-6);
 return {station,points:station.map(s=>atStation(r,s)),style,run};
}
export function hillBand(s){const v=((s-2.1)%5.5+5.5)%5.5;return s>=2.1&&v<.85;}
export function hillSitePolygons(){
 const cx=HILL_LAWN_CENTER[0],cz=HILL_LAWN_CENTER[1],p=(r,t)=>[cx+r*Math.cos(t),cz+r*Math.sin(t)],ring=(r,n=48)=>Array.from({length:n},(_,i)=>p(r,i*2*Math.PI/n));
 const disk={kind:'concrete',outer:ring(5.4),holes:[ring(3.15)],grade:-4.99},inner={kind:'brick',outer:ring(3.15),holes:[ring(1.05)],grade:-4.99},center={kind:'plant',outer:ring(1.05),holes:[],grade:-4.97};
 const beds=[];
 // Four lens-like planting beds visible on the aerial around central X.
 for(let k=0;k<4;k++){const t=k*Math.PI/2,outer=[],inner=[];for(let i=0;i<=16;i++){const u=(i/16)*2-1,theta=t+u*.48;outer.push(p(9.2,theta));inner.push(p(9.2-3.0*Math.cos(u*Math.PI/2),theta));}
  const rim=[...outer,...inner.reverse()],center=rim.reduce((a,b)=>[a[0]+b[0]/rim.length,a[1]+b[1]/rim.length],[0,0]),fill=rim.map(p=>[center[0]+(p[0]-center[0])*.92,center[1]+(p[1]-center[1])*.92]);
  beds.push({kind:'border',outer:rim,holes:[fill]},{kind:'plant',outer:fill,holes:[]});}
 // Brick entrance forecourt: measured extents/curved southern edge from
 // 2024 aerial; original polygon, not copied municipal polygon coordinates.
 // Forecourt, common entrance landing and Carnegie apron share measured geometry above.
 return [disk,inner,center,...beds,HILL_FORECOURT,HILL_UPPER_LANDING,HILL_CARNEGIE_APRON,HILL_MIDDLE_LANDING,HILL_LOWER_LANDING];
}

// A shared two-way pedestrian centerline join uses a single miter/width,
// based on the same OSM endpoint. This avoids independent rotated end caps
// at the radial-path bend. Branches and stair mouths retain explicit geometry.
export function hillPathEndpointJoins(paths){
 const nodes=new Map(),result=new Map();
 for(const r of paths){const id=String(r.osmWay??r.id),style=HILL_PATH_STYLE[id];if(!style||r.tags.highway==='steps'||HILL_AUTHORED_STAIRS.has(id)||r.points.length<2)continue;
  for(const i of [0,r.points.length-1]){const a=r.points[i],b=r.points[i===0?1:i-1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.01)continue;
   const key=String(r.nodes?.[i]??a.map(v=>Math.round(v*100)).join(','));if(!nodes.has(key))nodes.set(key,[]);nodes.get(key).push({r,id,style,a,out:[(b[0]-a[0])/l,(b[1]-a[1])/l],start:i===0});
  }
 }
 for(const group of nodes.values()){
  if(group.length!==2)continue;const [a,b]=group;if(a.id===b.id||a.style.material!==b.style.material||Math.abs(a.style.width-b.style.width)>1||Math.hypot(a.a[0]-b.a[0],a.a[1]-b.a[1])>.02)continue;
  const d=[a.out[0]-b.out[0],a.out[1]-b.out[1]],l=Math.hypot(...d);if(l<.7)continue;
  const n=[-d[1]/l,d[0]/l],den=Math.max(.7,Math.abs(n[0]*(-a.out[1])+n[1]*a.out[0])),half=(a.style.width+b.style.width)/4/den,center=a.a,lo=[center[0]-n[0]*half,center[1]-n[1]*half],hi=[center[0]+n[0]*half,center[1]+n[1]*half];
  for(const e of group){const tangent=e.start?e.out:e.out.map(v=>-v),side=[tangent[1],-tangent[0]],same=(lo[0]-center[0])*side[0]+(lo[1]-center[1])*side[1]>0;result.set(String(e.r.id)+':'+(e.start?'start':'end'),same?[lo,hi]:[hi,lo]);}
 }
 return result;
}
