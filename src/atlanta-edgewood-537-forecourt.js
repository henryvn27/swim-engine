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
export const EDGEWOOD_537_FORECOURT_GROUND=Object.freeze({name:'edgewood-537-public-forecourt',x0:1628,z0:-626,width:16,height:12,spacing:2,containsPoint:edgewood537SupportsPoint,
 fineGroundAt(coarse,x,z){const b=coarse(x,z);if(!edgewood537SupportsPoint(x,z))return b;const h=edgewood537ObservedHeight(x,z);return b+(h-.04-b)*edgewood537GroundBlend(x,z);}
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
