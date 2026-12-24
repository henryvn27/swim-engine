// Conservative current-body vs next-region physical triangle check. Only
// used during handoff; road wheel support alone does not guarantee a wall
// or bridge support was not introduced into an actor's present hull.
import {prepareGroundIndex} from './atlanta-physical-region.js';
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((v,i)=>v-b[i]);
const axes=[[1,0,0],[0,1,0],[0,0,1]];
function triangleBox(v,half){
 const e=[sub(v[1],v[0]),sub(v[2],v[1]),sub(v[0],v[2])],n=cross(e[0],e[1]);
 for(const axis of [...axes,n,...e.flatMap(q=>axes.map(a=>cross(q,a)))]){if(dot(axis,axis)<1e-12)continue;const p=v.map(q=>dot(q,axis)),r=half.reduce((s,h,i)=>s+h*Math.abs(axis[i]),0);if(Math.min(...p)>r+1e-5||Math.max(...p)<-r-1e-5)return false;}
 return true;
}
export function indexAmbientObstacles(meshes=[]){for(const m of meshes)if(m&&!m.sampleIndex)prepareGroundIndex(m);return meshes;}
function nearbyIndices(mesh,x,z,r){
 const g=mesh.sampleIndex;if(!g)return Array.from({length:mesh.indices.length/3},(_,i)=>i*3);
 const loX=Math.max(0,Math.floor((x-r)/g.cellSize)-g.x0),hiX=Math.min(g.width-1,Math.floor((x+r)/g.cellSize)-g.x0),loZ=Math.max(0,Math.floor((z-r)/g.cellSize)-g.z0),hiZ=Math.min(g.height-1,Math.floor((z+r)/g.cellSize)-g.z0),out=new Set();
 for(let v=loZ;v<=hiZ;v++)for(let u=loX;u<=hiX;u++){const k=v*g.width+u;for(let i=g.offsets[k];i<g.offsets[k+1];i++)out.add(g.triangles[i]);}return out;
}
export function ambientBodyOverlapsObstacles(p,meshes=[]){
 if(!meshes.length)return false;
 const h=p.height??1.445,w=(p.width??1.85)/2+.04,l=(p.length??4.695)/2+.04,margin=Math.abs(Math.sin(p.pitch??0))*l+Math.abs(Math.sin(p.roll??0))*w+.035,half=[w,h/2+margin,l],centreY=p.y+h/2,sy=Math.sin(p.yaw),cy=Math.cos(p.yaw),radius=Math.hypot(w,l)+.1;
 for(const m of meshes){for(const i of nearbyIndices(m,p.x,p.z,radius)){
  const v=[];for(let j=0;j<3;j++){const k=m.indices[i+j]*3,dx=m.vertices[k]-p.x,dz=m.vertices[k+2]-p.z;v.push([cy*dx-sy*dz,m.vertices[k+1]-centreY,sy*dx+cy*dz]);}
  if(triangleBox(v,half))return true;
 }}return false;
}
