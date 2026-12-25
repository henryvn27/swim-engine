// Public-facing 760 Spring frontage only: 2024 county orthophoto + measured
// 2018–19 USGS class-2 grade. No street profile or routing modification.
import {SPRING760_PUBLIC_GROUND} from './atlanta-spring760-ground-data.js';
const samples=new Map(SPRING760_PUBLIC_GROUND.map(([x,z,h])=>[x+','+z,h]));
const clamp=v=>Math.max(0,Math.min(1,v)),smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
const FACADE=[[-165.05,-2973.37],[-165.37,-2940.19],[-165.53,-2939.06],[-165.48,-2936.6],[-164.79,-2933.88],[-164.59,-2907.86],[-167.35,-2907.83],[-167.32,-2905.11]];
export const SPRING760_FRONTAGE=Object.freeze({north:-2973.30,south:-2907.90,way:'234013259'});
export function spring760FacadeX(z){
 if(z<FACADE[0][1])return FACADE[0][0];
 if(z>FACADE.at(-1)[1])return FACADE.at(-1)[0];
 for(let i=1;i<FACADE.length;i++){
  const [x0,z0]=FACADE[i-1],[x1,z1]=FACADE[i];
  if(z<=z1)return x0+(x1-x0)*(z-z0)/(z1-z0);
 }
 return null;
}
export function spring760MeasuredGround(x,z){
 if(x<-168.2||x>-153.8||z<-2977||z>-2901)return null;
 const u=Math.round(x/2)*2,v=Math.round((z-1)/2)*2+1;
 let h=0,w=0,nearest=Infinity;
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const xx=u+i*2,zz=v+j*2,q=samples.get(xx+','+zz),d=Math.hypot(xx-x,zz-z);
  if(!Number.isFinite(q)||d>2.65)continue;
  if(d<1e-6)return {height:q-300,nearest:0};
  nearest=Math.min(nearest,d);const k=1/(d*d+.09);h+=q*k;w+=k;
 }
 // Each recorded sample aggregates returns within 2m; do not extend a
 // measured estimate across a larger unsampled gap.
 return w&&nearest<=2?{height:h/w-300,nearest}:null;
}
export const SPRING760_SITE_GROUND=Object.freeze({
 name:'spring760-public-frontage',x0:-170,z0:-2977,width:9,height:39,spacing:2,
 fineGroundAt(coarse,x,z){
  const base=coarse(x,z),q=spring760MeasuredGround(x,z);
  if(!q)return base;
  const west=spring760FacadeX(z)-3.5;
  const weight=smooth(Math.min(x-west,-154-x,z+2977,-2901-z)/3);
  return base+(q.height-.035-base)*weight;
 }
});
function roadTriangles(pieces){
 const rows=[];
 for(const p of pieces)if((String(p.way)===SPRING760_FRONTAGE.way&&!p.junction||p.junction&&['69372261','69370174'].includes(String(p.junctionId)))&&!p.structure&&!p.tunnel&&p.layer===0){
  const v=p.vertices;
  for(let i=0;i+8<v.length;i+=9){
   const t=[v.slice(i,i+3),v.slice(i+3,i+6),v.slice(i+6,i+9)].map(q=>Array.from(q));
   const north=Math.min(...t.map(q=>q[2])),south=Math.max(...t.map(q=>q[2]));
   if(south>=SPRING760_FRONTAGE.north&&north<=SPRING760_FRONTAGE.south)rows.push({t,north,south});
  }
 }
 return rows;
}
function westRoadEdge(rows,z){
 let best=null;
 for(const {t,north,south} of rows){
  if(z<north-1e-6||z>south+1e-6)continue;
  for(let i=0;i<3;i++){
   const a=t[i],b=t[(i+1)%3];
   if(z<Math.min(a[2],b[2])-1e-6||z>Math.max(a[2],b[2])+1e-6)continue;
   const dz=b[2]-a[2];
   const f=Math.abs(dz)>1e-7?clamp((z-a[2])/dz):(a[0]<b[0]?0:1);
   const x=a[0]+f*(b[0]-a[0]),y=a[1]+f*(b[1]-a[1]);
   if(!best||x<best[0])best=[x,y,z];
  }
 }
 return best;
}
export function buildSpring760Apron(pieces,groundAt,existingSurfaceAt=groundAt,existingSectionBreaks=()=>[]){
 const faces=roadTriangles(pieces);if(!faces.length)return {triangles:[],rows:0,unsupported:0};
 const {north,south}=SPRING760_FRONTAGE;
 // Exact as-built modeled road vertices plus sub-metre rows ensure the
 // new boundary follows road segment bends and grade without a lip.
 const zValues=new Set([north,south]);
 for(let z=north;z<south;z+=.5)zValues.add(z);
 for(const f of faces)for(const p of f.t)if(p[2]>north&&p[2]<south)zValues.add(p[2]);
 for(const p of FACADE)if(p[1]>north&&p[1]<south)zValues.add(p[1]);
 const zs=[...zValues].sort((a,b)=>a-b).filter((z,i,a)=>!i||z-a[i-1]>.00001);
 const N=18,flat=[],rows=[],validRows=[];
 let unsupported=0;
 for(const z of zs){
  const east=westRoadEdge(faces,z),west=spring760FacadeX(z);
  if(!east||east[0]<-162||east[0]>-154||east[0]-west<3||east[0]-west>12){rows.push(null);unsupported++;continue;}
  const row=[];let valid=true;
  const us=Array.from({length:N+1},(_,i)=>i/N);
  if(Math.min(z-north,south-z)<.55)for(const x of existingSectionBreaks(z,west,east[0]))if(x>west&&x<east[0])us.push((x-west)/(east[0]-west));
  us.sort((a,b)=>a-b);
  const unique=us.filter((u,i)=>!i||u-us[i-1]>1e-5);
  for(const u of unique){
   const x=west+(east[0]-west)*u,ground=groundAt(x,z),observation=spring760MeasuredGround(x,z);
   if(!observation||!Number.isFinite(ground)){valid=false;break;}
   const blend=smooth((x-(east[0]-2.4))/2.4),sourceY=(observation.height+.02)*(1-blend)+east[1]*blend;
   // Ends meet the independently emitted existing walk/verge exactly.
   // Only the bounded transition uses the old surface instead of the
   // observed interior: no vertical closure or invented retaining lip.
   const endBlend=smooth(Math.min(z-north,south-z)/2.4),previous=existingSurfaceAt(x,z);
   const y=u>=1-1e-6?east[1]:previous+(sourceY-previous)*endBlend;
   row.push({u,p:[x,y,z]});
  }
  if(!valid){rows.push(null);unsupported++;continue;}
  rows.push(row);validRows.push(row);
 }
 for(let j=1;j<rows.length;j++){
  const a=rows[j-1],b=rows[j];if(!a||!b)continue;
  let i=0,k=0;
  while(i<a.length-1||k<b.length-1){
   if(k===b.length-1||(i<a.length-1&&a[i+1].u<=b[k+1].u)){flat.push([a[i].p,b[k].p,a[i+1].p]);i++;}
   else{flat.push([a[i].p,b[k].p,b[k+1].p]);k++;}
  }
 }
 return {triangles:flat,rows:validRows.length,unsupported};
}
