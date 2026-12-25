// Public source apron shows a paved sheet. Same-x classified ground cells
// at z=-2531 and -2529 establish cross-grade without importing steep
// landscaped-crest returns. Anchor longitudinal grade to actual existing
// north road edge, rather than re-introduce facets from coarse terrain.
import {PCM_GRADE_UPPER} from './atlanta-pcm-grade-data.js';
const rows=PCM_GRADE_UPPER.filter(([x,z])=>x>=1956&&x<=1974&&(z===-2531||z===-2529));
const heights=new Map(rows.map(([x,z,h])=>[x+','+z,h]));
const slopes=rows.filter(([,z])=>z===-2531).map(([x,,h])=>(h-heights.get(x+',-2529'))/2).filter(Number.isFinite).sort((a,b)=>a-b);
export const PCM_LOWER_APRON_CROSS_SLOPE=(slopes[Math.floor((slopes.length-1)/2)]+slopes[Math.ceil((slopes.length-1)/2)])/2;
export const PCM_LOWER_APRON_SOURCE_ROWS=rows;
export function pcmLowerApronGrade(pieces){
 const edges=pieces.filter(p=>String(p.way)==='334574758'&&!p.structure&&!p.tunnel&&p.layer===0&&!p.junction).map(p=>{
  const v=p.vertices,a=[v.slice(0,3),v.slice(6,9)],b=[v.slice(3,6),v.slice(15,18)];
  return (a[0][2]+a[1][2]<b[0][2]+b[1][2]?a:b).sort((u,w)=>u[0]-w[0]);
 }).filter(([a,b])=>b[0]-a[0]>.1&&b[0]>=1954&&a[0]<=1975).sort((a,b)=>a[0][0]-b[0][0]);
 if(!edges.length)return null;
 return (x,z)=>{
  let e=edges.find(([a,b])=>x>=a[0]&&x<=b[0]);
  // Trace extends approximately 16cm past one endpoint; allow only a
  // bounded terminal projection along the same actual road-edge plane.
  if(!e)e=x<edges[0][0][0]?edges[0]:edges.at(-1);
  const [a,b]=e,t=(x-a[0])/(b[0]-a[0]);if(x<a[0]-.4||x>b[0]+.4)return null;
  const h=a[1]+(b[1]-a[1])*t,edgeZ=a[2]+(b[2]-a[2])*t;
  return h+(edgeZ-z)*PCM_LOWER_APRON_CROSS_SLOPE;
 };
}
