import {EDGEWOOD_537_GROUND_SAMPLES} from './atlanta-edgewood-537-ground-data.js';
// Publicly visible grey hardscape, conservatively traced within the
// 2024 county orthophoto and 2021 exterior photograph. Keep the observed
// outer planted margins unpaved; no guessed drive, parking or access.
export const EDGEWOOD_537_FORECOURT_RING=Object.freeze([[1635.7,-614.0],[1641.6,-614.0],[1641.6,-619.0],[1647.35,-619.0],[1647.35,-614.0],[1653.46,-614.0],[1653.46,-607.6958],[1632.2,-607.0565],[1632.2,-610.1],[1635.7,-612.8]].map(Object.freeze));
// The short north approach touches the existing brick sidewalk visible
// in the photograph. Exclude existing emitted concrete and road; this
// is no navigable route or public-access assertion.
export const EDGEWOOD_537_WALK_JOIN_RING=Object.freeze([[1641.6,-620.8],[1647.35,-620.8],[1647.35,-619.0],[1641.6,-619.0]].map(Object.freeze));
export function edgewood537ForecourtDepth(x,z){const r=EDGEWOOD_537_FORECOURT_RING;let inside=false,d=Infinity;for(let i=0,j=r.length-1;i<r.length;j=i++){
 const [ax,az]=r[j],[bx,bz]=r[i],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
 if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;d=Math.min(d,Math.hypot(x-ax-t*dx,z-az-t*dz));
}return inside?d:-d;}
const rows=new Map(EDGEWOOD_537_GROUND_SAMPLES.map(([x,z,y,n])=>[x+','+z,{y,n}]));
export function edgewood537ObservedHeight(x,z){
 const gx=Math.floor(x/2)*2,gz=Math.floor((z-1)/2)*2+1,u=(x-gx)/2,v=(z-gz)/2;
 const q=[rows.get(gx+','+gz),rows.get((gx+2)+','+gz),rows.get(gx+','+(gz+2)),rows.get((gx+2)+','+(gz+2))];
 if(q.every(Boolean))return q[0].y*(1-u)*(1-v)+q[1].y*u*(1-v)+q[2].y*(1-u)*v+q[3].y*u*v-300;
 const sx=Math.round(x/2)*2,sz=Math.round((z-1)/2)*2+1;let sum=0,weight=0;
 for(let dx=-4;dx<=4;dx+=2)for(let dz=-4;dz<=4;dz+=2){let px=sx+dx,pz=sz+dz,h=rows.get(px+','+pz),d=Math.hypot(px-x,pz-z);if(!h||d>3)continue;const w=1/(d*d+.12);sum+=w*(h.y-300);weight+=w;}
 return weight?sum/weight:null;
}
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
export const edgewood537ForecourtWithin=(cx,cz,radius)=>cx-radius<=1628&&cx+radius>=1658&&cz-radius<=-626&&cz+radius>=-604;
export function edgewood537GroundBlend(x,z){return smooth(Math.min((x-1628)/4,(1658-x)/4,(z+625)/4,(-604-z)/3));}
export function edgewood537SupportsPoint(x,z){return edgewood537GroundBlend(x,z)>0&&edgewood537ObservedHeight(x,z)!=null;}
// Outward blending happens only in the sampled vicinity; the road surface
// remains authoritative. The public-facing roof/deeper building land is
// not surveyed by this crop and is not arbitrarily flattened.
export const EDGEWOOD_537_FORECOURT_GROUND=Object.freeze({name:'edgewood-537-public-forecourt',x0:1628,z0:-626,width:16,height:12,spacing:2,containsPoint:(x,z)=>edgewood537SupportsPoint(x,z)||!!edgewood537PlantInfluence(x,z),
 fineGroundAt(coarse,x,z){const b=coarse(x,z);const h=edgewood537ObservedHeight(x,z),observed=edgewood537SupportsPoint(x,z)?b+(h-.04-b)*edgewood537GroundBlend(x,z):b;return edgewood537PlantSupport(observed,x,z);}
});
// Exact corrected shared sidewalk/verge triangles can be re-sampled only
// where the new measured site ground would cover the prior low surface.
export function repairEdgewood537Pavement(vertices,groundAt,oldGroundAt,clearance){
 if(!groundAt||!oldGroundAt)return vertices;
 const out=[],changed=(x,z)=>groundAt(x,z)>oldGroundAt(x,z)+.002,mid=(a,b)=>a.map((v,i)=>(v+b[i])/2),len=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
 const lift=p=>changed(p[0],p[2])?[p[0],Math.max(p[1],groundAt(p[0],p[2])+clearance),p[2]]:p;
 const outside=(a,b,c)=>Math.min(a[0],b[0],c[0])>1660||Math.max(a[0],b[0],c[0])<1626||Math.min(a[2],b[2],c[2])>-602||Math.max(a[2],b[2],c[2])<-625;
 const subdiv=(a,b,c)=>{if(outside(a,b,c)){out.push(...a,...b,...c);return;}if(Math.max(len(a,b),len(b,c),len(c,a))<=1.05){out.push(...lift(a),...lift(b),...lift(c));return;}const u=mid(a,b),v=mid(b,c),w=mid(c,a);subdiv(a,u,w);subdiv(u,b,v);subdiv(w,v,c);subdiv(u,v,w);};
 for(let i=0;i<vertices.length;i+=9){const a=vertices.slice(i,i+3),b=vertices.slice(i+3,i+6),c=vertices.slice(i+6,i+9);if(outside(a,b,c)){out.push(...a,...b,...c);continue;}const probes=[a,b,c,mid(a,b),mid(b,c),mid(c,a),a.map((p,j)=>(p+b[j]+c[j])/3)];if(probes.some(p=>changed(p[0],p[2])&&groundAt(p[0],p[2])+clearance>p[1]+.004))subdiv(a,b,c);else out.push(...a,...b,...c);}
 return out;
}

// Actual post-renovation aerial shows two shallow rectangular planted strips
// either side of the central walkway, with paved pads behind and a brick
// sidewalk edge. The source photos show low concrete borders and planted
// soil, NOT a generic depressed grass verge. These approximate footprints
// are conservative traces within the 2024 image; the independent 525 lower
// terrace starts west of this scope. The fitted planes below are regularized
// fits to 2018–19 class-2 aggregates around each observed bed (18 west, 8
// east, weighted by return counts; coefficients are local normalized u/v).
// A 0.14m added soil top and 0.20m edging top are photo-based estimates of
// the visible post-scan low borders, not surveyed planter/retaining walls.
export const EDGEWOOD_537_PLANT_BEDS=Object.freeze([
 Object.freeze({name:'west',x0:1632.2,x1:1641.25,z0:-619.03,z1:-616.25,p:Object.freeze([16.87,.6421,.095,-.2435,.1528,-.029])}),
 Object.freeze({name:'east',x0:1647.75,x1:1653.46,z0:-619.05,z1:-616.25,p:Object.freeze([17.4035,.1433,.2043,.0286,.0143,-.0113])})
]);
export const EDGEWOOD_537_SIDE_PADS=Object.freeze([
 // Preserve the independently measured lower-tier seam at the west end;
 // do not make up a raised wall across the adjoining commercial plaza.
 Object.freeze([[1635.7,-616.25],[1641.6,-616.25],[1641.6,-614.0],[1635.7,-614.0]].map(Object.freeze)),
 Object.freeze([[1647.35,-616.25],[1653.46,-616.25],[1653.46,-614.0],[1647.35,-614.0]].map(Object.freeze))
]);
export const EDGEWOOD_537_BRICK_MARGINS=Object.freeze([
 Object.freeze([[1632.2,-620.8],[1641.6,-620.8],[1641.6,-619.03],[1632.2,-619.03]].map(Object.freeze)),
 Object.freeze([[1647.35,-620.8],[1653.46,-620.8],[1653.46,-619.05],[1647.35,-619.05]].map(Object.freeze))
]);
const clamp=(t,a,b)=>Math.max(a,Math.min(b,t));
export function edgewood537BedPlane(b,x,z){const u=clamp((x-b.x0)/(b.x1-b.x0),0,1),v=clamp((z-b.z0)/(b.z1-b.z0),0,1),p=b.p;return p[0]+p[1]*u+p[2]*v+p[3]*u*u+p[4]*u*v+p[5]*v*v;}
export const edgewood537BedSoil=(b,x,z)=>edgewood537BedPlane(b,x,z)+.14;
export const edgewood537BedRim=(b,x,z)=>edgewood537BedPlane(b,x,z)+.20;
export function edgewood537PlantInfluence(x,z){
 if(x<1632.2||x>1653.46||z<-620.25||z>-615.0||x>=1641.6&&x<=1647.35)return null;
 for(const b of EDGEWOOD_537_PLANT_BEDS){const dx=Math.max(b.x0-x,0,x-b.x1),dz=Math.max(b.z0-z,0,z-b.z1),d=Math.hypot(dx,dz);if(d<=1.2)return {bed:b,w:smooth(1-d/1.2)};}return null;
}
export function edgewood537PlantSupport(base,x,z){const region=edgewood537PlantInfluence(x,z);if(!region)return base;
 // Gentle bounded soil-grade replacement around the actual bed. Outside
 // the narrow planter margin, the independent measured road and lower
 // adjoining terrace stay untouched. Fit does not invent tall fill.
 const target=edgewood537BedPlane(region.bed,x,z)+.08;return base+(target-base)*region.w;
}
