// Estimated roof geometry only uses actual footprint and available OSM roof tags.
// Irregular/holed buildings retain a truthful flat cap rather than invented wings.
const mix=(a,b,t=.5)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
export function roofProfile(building,style){
 const raw=building.ring??[],points=raw.slice(0,-1),flat={eave:style.height,vertices:[],gableWalls:[]};
 if(points.length!==4||building.holes?.length||!['gabled','hipped'].includes(style.roofShape))return flat;
 if(!points.every((a,i)=>{const b=points[(i+1)%4],c=points[(i+2)%4];const u=len(a,b),v=len(b,c);return u>2&&v>2&&Math.abs((b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1]))/(u*v)<.4&&Math.sign(cross(a,b,c))===Math.sign(cross(points[0],points[1],points[2]));}))return flat;
 let p=points;
 // Ridge parallel to longer sides unless the mapped roof orientation says across.
 const along=(len(p[0],p[1])+len(p[2],p[3]))>=(len(p[1],p[2])+len(p[3],p[0]));
 if(along===(building.tags?.['roof:orientation']==='across'))p=[p[1],p[2],p[3],p[0]];
 const width=(len(p[0],p[3])+len(p[1],p[2]))/2;
 const rawHeight=/^\d+(\.\d+)?(\s*m)?$/.test(building.tags?.['roof:height']??'')?parseFloat(building.tags['roof:height']):null;
 const rise=Math.min(rawHeight??width*.26,style.height*.35);
 if(!(rise>.35))return flat;
 const eave=style.height-rise;
 let a=mix(p[0],p[3]),b=mix(p[1],p[2]);
 if(style.roofShape==='hipped'){const t=Math.min(.42,width/(2*len(a,b)));const aa=mix(a,b,t);b=mix(b,a,t);a=aa;}
 const v=(q,y)=>[q[0],y,q[1]],l=p.map(q=>v(q,eave)),r=[v(a,style.height),v(b,style.height)];
 const faces=[l[0],l[1],r[1],l[0],r[1],r[0],l[2],l[3],r[0],l[2],r[0],r[1]];
 const ends=[l[3],l[0],r[0],l[1],l[2],r[1]];
 if(style.roofShape==='hipped')faces.push(...ends);
 return {eave,vertices:faces.flat(),gableWalls:style.roofShape==='gabled'?ends.flat():[]};
}
