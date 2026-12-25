// Only the measured ordinary public walk north of 541 Edgewood. Actual
// mapped paving and road/curb boundaries retain their original footprint.
// Source class2 aggregate from 2018–19 USGS, see linked metrics in docs.
const rows=[[1658,-623,317.55],[1660,-623,317.59],[1662,-623,317.67],[1664,-623,317.73],[1666,-623,317.78],[1668,-623,317.84],[1670,-623,317.87],[1658,-621,317.59],[1660,-621,317.66],[1662,-621,317.72],[1664,-621,317.78],[1666,-621,317.84],[1668,-621,317.86],[1670,-621,317.89],[1658,-619,317.78],[1660,-619,317.8],[1662,-619,317.81],[1664,-619,317.82],[1666,-619,317.87],[1668,-619,317.91],[1670,-619,318.0]];
const clamp=x=>Math.min(1,Math.max(0,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
export const EDGEWOOD_541_WALK_BOUNDS=Object.freeze([1659.3,-622.7,1670.1,-619.2]);
export function edgewood541WalkTarget(x,z){
 const [a,b,c,d]=EDGEWOOD_541_WALK_BOUNDS;if(x<a||x>c||z<b||z>d)return null;
 let sum=0,w=0,near=Infinity;for(const [px,pz,h] of rows){const q=Math.hypot(x-px,z-pz);near=Math.min(near,q);if(q>2.8)continue;const k=1/(q*q+.16);sum+=k*h;w+=k;}
 if(!w||near>1.6)return null;
 const f=smooth((x-a)/1.2)*smooth((c-x)/.75)*smooth((z-b)/1.15)*smooth((d-z)/.55);
 return f>0?{h:sum/w-300,w:f}:null;
}
export function edgewood541WalkHeight(x,z,original){const q=edgewood541WalkTarget(x,z);return q?original+(q.h-original)*q.w:original;}
export const EDGEWOOD_541_WALK_GROUND=Object.freeze({name:'541-public-walk',x0:1658,z0:-624,width:8,height:4,spacing:2,containsPoint:(x,z)=>edgewood541WalkTarget(x,z)!=null,fineGroundAt(coarse,x,z){const original=coarse(x,z),q=edgewood541WalkTarget(x,z);return q?original+(q.h-.065-original)*q.w:original;}});

// Exact source mapped exterior wall outline, not a broad bounding-box mask.
export const EDGEWOOD_541_WALL_RING=Object.freeze([[1660.60,-619.94],[1669.37,-620.03],[1669.73,-599.45],[1661.27,-599.36]].map(Object.freeze));

// Public Howell-side source cells, continuing from the north sidewalk to
// the exposed east wall. No private/rear inference. The local ribbon uses
// these class-2 measurements rather than treating the layer-tagged source
// sidewalk as an elevated bridge through the building wall.
const sideRows=[[-621,317.89,317.92],[-619,318.00,317.98],[-617,318.07,318.05],[-615,318.12,318.11],[-613,318.17,318.14],[-611,318.20,318.20],[-609,318.23,318.23],[-607,318.31,318.28],[-605,318.34,318.32],[-603,318.42,318.38],[-601,318.45,318.43],[-599,318.44,318.44]];
export const EDGEWOOD_541_SIDE_BOUNDS=Object.freeze([1667.4,-622.05,1672.25,-599]);
export function edgewood541SideGrade(x,z){
 if(z< -621.8||z> -599||x<1667.4||x>1672.25)return null;
 const t=clamp((z+621)/2/11)*11,i=Math.min(10,Math.floor(t)),v=t-i,u=clamp((x-1670)/2),a=sideRows[i],b=sideRows[i+1];
 return (a[1]+(a[2]-a[1])*u)*(1-v)+(b[1]+(b[2]-b[1])*u)*v-300;
}
// The last 1.2m is the same explicitly estimated join to the *existing*
// modeled road as the public pavement, not additional measured class-2
// observations. Only interpolate if a same-level roadway is actually found.
function sideGroundGrade(x,z,roadSurfaceAt){
 const sample=edgewood541SideGrade(Math.min(x,1672),z);
 if(sample==null||x>1673.2)return null;
 if(x<=1672||!roadSurfaceAt||z< -605)return sample;
 let a=1672,b=1673.2,y=roadSurfaceAt(b,z,sample);
 if(!Number.isFinite(y)||Math.abs(y-sample)>.35)return sample;
 if(!Number.isFinite(roadSurfaceAt(a,z,sample))){
  for(let i=0;i<12;i++){const m=(a+b)/2;if(Number.isFinite(roadSurfaceAt(m,z,sample)))b=m;else a=m;}
  y=roadSurfaceAt(b,z,sample);
 }else b=1672;
 if(!Number.isFinite(y)||Math.abs(y-sample)>.35)return sample;
 return sample+(y-sample)*clamp((x-1672)/Math.max(.001,b-1672));
}
// Extend the interpolation lattice one node under the modeled exterior
// shell, so the actual exposed wall boundary shares the measured support.
// This changes no exposed footprint or building datum.
const sideWeight=(x,z)=>{
 const wall=1669.37+(1669.73-1669.37)*clamp((z+620.03)/20.58);
 return smooth((x-wall+1.05)/.30)*smooth((1673.2-x)/.20)*smooth((z+621.8)/1.2)*smooth((-599-z)/1.5);
};
export const EDGEWOOD_541_SIDE_GROUND=Object.freeze({name:'541-public-howell-walk',x0:1668,z0:-622,width:7,height:25,spacing:1,roadClearanceAt:(x,z)=>x>=1672&&z>=-605?.065:.20,
 containsPoint(x,z){return x<=1673.2&&edgewood541SideGrade(Math.min(x,1672),z)!=null&&sideWeight(x,z)>0;},fineGroundAt(coarse,x,z,roadSurfaceAt){const base=coarse(x,z),q=sideGroundGrade(x,z,roadSurfaceAt);return q==null?base:base+(q-.065-base)*sideWeight(x,z);}});

// The last existing same-level public sidewalk is supported by actual
// class-2 rows at z=-601 and -599, x1670/1672. Keep the previous paving
// sampler exactly; only the actual land mesh receives this final measured
// row. No new pavement or inferred ground observations beyond z=-599.
// Any transition past the final measured row uses the existing cell.
export const EDGEWOOD_541_FINAL_ROW_GROUND=Object.freeze({name:'541-final-measured-public-ground-row',x0:1668,z0:-601,width:6,height:3,spacing:1,
 containsPoint(x,z){const wall=1669.37+(1669.73-1669.37)*clamp((z+620.03)/20.58);return z>=-600.5&&z<=-599&&x>wall-1.05&&x<1672.25;},
 roadClearanceAt:(x,z)=>x>=1672?.065:.20,
 fineGroundAt(coarse,x,z,roadSurfaceAt){
  const base=coarse(x,z),q=sideGroundGrade(x,z,roadSurfaceAt),legacy=EDGEWOOD_541_SIDE_GROUND.fineGroundAt(coarse,x,z,roadSurfaceAt);if(q==null)return legacy;
  const wall=1669.37+(1669.73-1669.37)*clamp((z+620.03)/20.58),spatial=smooth((x-wall+1.05)/.30)*smooth((1673.2-x)/.20)*smooth((z+621.8)/1.2),observed=smooth((1672.25-x)/.25);
  return legacy+(base+(q-.065-base)*spatial-legacy)*observed;
 }});

// 2024 aerial and public corner photograph corroborate continuous paved
// exterior from the wall to Howell's west road edge north of the rear
// tree shadow. No surveyed curb line asserted. The final <=1.2m is an
// estimated tie to the unchanged modeled roadway, not extrapolated lidar.
export const EDGEWOOD_541_SHOULDER_BOUNDS=Object.freeze([1669.3,-621,1673.2,-603]);
export function edgewood541ShoulderGrade(x,z){
 if(x<1669.3||x>1673.2||z< -621||z> -603)return null;
 return edgewood541SideGrade(Math.min(x,1672),z);
}
export const EDGEWOOD_541_SHOULDER_GROUND=Object.freeze({name:'541-observed-public-side-hardscape',x0:1669,z0:-621,width:6,height:20,spacing:1,roadClearanceAt:(x,z)=>x>=1672&&z>=-605?.065:.20,
 containsPoint(x,z){const wall=1669.37+(1669.73-1669.37)*clamp((z+620.03)/20.58);return edgewood541ShoulderGrade(x,z)!=null&&x>=wall+.35;},
 fineGroundAt(coarse,x,z,roadSurfaceAt){const base=coarse(x,z),h=edgewood541ShoulderGrade(x,z);if(h==null)return base;const wall=1669.37+(1669.73-1669.37)*clamp((z+620.03)/20.58);
 // The measured side ground continues beyond the observed hardscape. In
 // overlapping source support blend toward that measured plane, not toward
 // the coarse terrain (which creates a false vertical turf cut at z=-603).
 const side=EDGEWOOD_541_SIDE_GROUND.fineGroundAt(coarse,x,z,roadSurfaceAt),w=smooth((x-wall)/.35)*smooth((z+621)/.55)*smooth((-603-z)/.85)*smooth((1673.2-x)/.30);
 return side+(h-.065-side)*w;}});

// The same source way crosses already accepted 525/537 frontages. A new
// refined terrain cell can influence the old sidewalk's grade even outside
// this site's exact source mask. Preserve the prior commercial sampler
// west of the observed x1658 row, then blend only inside the new source band.
export function edgewood541WalkGroundTie(previous,corrected){
 return (x,z)=>{if(x<=1658)return previous(x,z);if(x>=1659.3)return corrected(x,z);const a=previous(x,z),w=smooth((x-1658)/1.3);return a+(corrected(x,z)-a)*w;};
}
