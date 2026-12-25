// CPU-only public atlas geometry audit; never a driving controller input.
// Run from repo root with the existing world/scenery data installed.
import fs from 'node:fs';import {AtlantaTileStore,visualBuildings} from '../src/atlanta-tile-store.js';import {VARSITY_AUDITED_SERVICE_JUNCTIONS} from '../src/atlanta-varsity-site.js';import {parkingSharesRoadLevel,isSurfaceParking} from '../src/atlanta-parking-surface.js';import {junctionSurfaceHeight} from '../src/atlanta-road-junctions.js';import {buildAtlantaDistrict} from '../src/atlanta-district.js';import {meshHeightNear,prepareGroundIndex} from '../src/atlanta-physical-region.js';
const root='public/',terrain=JSON.parse(fs.readFileSync(root+'atlanta-data/terrain.json'));terrain.hillGrid=JSON.parse(fs.readFileSync(root+'atlanta-data/hill-lidar-ground-v1.json'));
const open=base=>AtlantaTileStore.open('unused',{fetchBytes:p=>fs.readFileSync(root+base+'/'+p)}),atlas=await open('atlanta-world-v2'),ss=await open('atlanta-scenery-v1');
const serviceJunctionNodes=process.argv.includes('--bounded')?VARSITY_AUDITED_SERVICE_JUNCTIONS:null;
const zones=[['Varsity',-163,-2465],['PCM',1995.3,-2518.38],['Midtown',230,-2737],['Edgewood',661,-40],['Downtown',610,-217]];
for(const [name,cx,cz] of zones){
 const radius=240,data=await atlas.around(cx,cz,550),scenery=await ss.around(cx,cz,550),st=performance.now(),d=buildAtlantaDistrict({...data,buildings:visualBuildings(data.buildings),parking:scenery.parking,terrain,cx,cz,radius,serviceJunctionNodes});
 const lot=prepareGroundIndex(d.lots),road=d.roadGround;let overlap=0,above=0,bad=0,an=0,bn=0,maxAbove=0,maxDiff=0,fanCount=0,fanBad=0,fanOverlap=0,serviceCount=0,roadLotAbove=0,roadLotBad=0;const examples=[];
 for(const p of d.pieces){if(p.layer!==0||p.structure||p.tunnel)continue;const fan=p.serviceJunction||false;if(fan)fanCount++;if(p.highway==='service')serviceCount++;
  const v=p.vertices;
  for(let i=0;i<v.length;i+=9)for(const [a,b,c] of [[.333,.333,.334],[.7,.15,.15],[.15,.7,.15],[.15,.15,.7]]){
   const x=v[i]*a+v[i+3]*b+v[i+6]*c,y=v[i+1]*a+v[i+4]*b+v[i+7]*c,z=v[i+2]*a+v[i+5]*b+v[i+8]*c,ly=meshHeightNear([lot],x,z,y,12);if(ly==null)continue;
   overlap++;if(fan)fanOverlap++;const delta=ly-y;if(delta>.15){above++;if(fan)roadLotAbove++;}if(Math.abs(delta)>.15){bad++;if(fan)fanBad++;if(examples.length<12)examples.push({id:p.junctionId||p.roadId,delta,x,z,fan});}maxAbove=Math.max(maxAbove,delta);maxDiff=Math.max(maxDiff,Math.abs(delta));
  }
 }

 // Common fan mouths and interior must not stack a second differing
 // same-level road face. Probe each actual fan triangle, including edges.
 let mouths=0,mouthBad=0,mouthOutsideCrop=0,fanRoadSamples=0,fanRoadOverlap=0,fanRoadBad=0,fanRoadMax=0;const roadConflicts=[],mouthConflicts=[];
 for(const f of d.pieces.filter(p=>p.serviceJunction)){
  const local=d.pieces.filter(p=>p!==f&&p.layer===0&&!p.structure&&!p.tunnel&&Math.hypot(p.centre[0]-f.centre[0],p.centre[1]-f.centre[1])<30);
  for(const m of f.mouths){const rows=local.filter(p=>p.roadId===m.roadId);for(let k=0;k<=12;k++){const t=k/12,[x,y,z]=m.ends[0].map((v,n)=>v+(m.ends[1][n]-v)*t),h=Math.max(...rows.map(p=>junctionSurfaceHeight(p,x,z)??-Infinity));mouths++;if(Math.abs(h-y)>.002){const total=meshHeightNear([road],x,z,y,.5);if(!Number.isFinite(h)&&Math.hypot(f.centre[0]-cx,f.centre[1]-cz)>radius&&Math.abs(total-y)<.002){mouthOutsideCrop++;continue;}mouthBad++;if(k===6)mouthConflicts.push({fan:f.junctionId,road:m.roadId,crop:Math.hypot(f.centre[0]-cx,f.centre[1]-cz),rows:rows.length,h,y,x,z,totalHeight:meshHeightNear([road],x,z,y,.5)});}}}
  const v=f.vertices;
  for(let i=0;i<v.length;i+=9)for(let a=.05;a<.91;a+=.1)for(let b=.05;b<1-a-.02;b+=.1){const c=1-a-b,x=v[i]*a+v[i+3]*b+v[i+6]*c,y=v[i+1]*a+v[i+4]*b+v[i+7]*c,z=v[i+2]*a+v[i+5]*b+v[i+8]*c;fanRoadSamples++;const ys=local.map(p=>({id:p.junctionId||p.roadId,h:junctionSurfaceHeight(p,x,z)})).filter(q=>q.h!=null);if(!ys.length)continue;fanRoadOverlap++;const max=Math.max(...ys.map(q=>Math.abs(q.h-y)));fanRoadMax=Math.max(fanRoadMax,max);if(max>.05){fanRoadBad++;if(roadConflicts.length<12)roadConflicts.push({fan:f.junctionId,x,z,y,ys});}}
 }
 // At actual fan boundary edges, probe one point immediately outside
 // the authoritative road and verify lot support only inside mapped lot.
 const pointIn=(r,x,z)=>{let v=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>z)!=(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])v=!v;}return v;};
 const inLot=(x,z)=>scenery.parking.some(f=>isSurfaceParking(f)&&parkingSharesRoadLevel(f)&&(f.polygons??[]).some(p=>pointIn(p.outer,x,z)&&!(p.holes??[]).some(h=>pointIn(h,x,z))));
 let edge=0,supported=0,edgeBad=0,edgeMax=0;const misses=[];
 for(const p of d.pieces.filter(p=>p.serviceJunction))for(const [a,b] of p.boundaryEdges??[]){
  const len=Math.hypot(b[0]-a[0],b[2]-a[2]),cx=p.centre[0],cz=p.centre[1];
  for(let i=0;i<Math.ceil(len*8);i++){const t=(i+.5)/Math.ceil(len*8),x=a[0]+t*(b[0]-a[0]),z=a[2]+t*(b[2]-a[2]),y=a[1]+t*(b[1]-a[1]),n=Math.hypot(x-cx,z-cz),ox=x+.025*(x-cx)/n,oz=z+.025*(z-cz)/n;if(!inLot(ox,oz)||meshHeightNear([road],ox,oz,y,1)!=null)continue;edge++;const h=meshHeightNear([lot],ox,oz,y,4);if(h==null){if(misses.length<5)misses.push({id:p.junctionId,x,z,y});continue;}supported++;edgeMax=Math.max(edgeMax,Math.abs(h-y));if(Math.abs(h-y)>.15)edgeBad++;}
 }
 console.log(JSON.stringify({name,fanCount,serviceCount,overlap,bad,above,maxAbove,maxDiff,fanOverlap,fanBad,fanAbove:roadLotAbove,edge,supported,edgeBad,edgeMax,misses,examples,mouths,mouthBad,mouthOutsideCrop,mouthConflicts,fanRoadSamples,fanRoadOverlap,fanRoadBad,fanRoadMax,roadConflicts,triangles:d.lots.indices.length/3,ms:Math.round(performance.now()-st)}));
}
