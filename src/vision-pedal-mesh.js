// Project actual hinged 3D meshes to clean monochrome SVG silhouettes.
// No separate WebGL context or full-scene render is needed for this instrument.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
const W=38,H=44;
const hull=points=>{
 const unique=[...new Map(points.map(p=>[p.map(x=>x.toFixed(3)).join(','),p])).values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
 const half=seq=>{const result=[];for(const p of seq){while(result.length>=2&&cross(result.at(-2),result.at(-1),p)<=0)result.pop();result.push(p);}return result.slice(0,-1);};
 return [...half(unique),...half([...unique].reverse())];
};
export function createPedalProjector(kind){
 const gas=kind==='gas',camera=new T.PerspectiveCamera(26,W/H,.01,20);
 camera.position.set(0,1.0,3.15);camera.lookAt(0,.62,0);camera.updateMatrixWorld(true);
 const pivot=new T.Group();pivot.position.y=gas?.10:1.17;
 const arm=new T.Mesh(new T.BoxGeometry(.12,gas?.48:.42,.12));arm.position.set(0,gas?.24:-.21,.04);
 const pad=new T.Mesh(new RoundedBoxGeometry(gas?.36:.68,gas?.88:.48,.12,2,.045));pad.position.set(0,gas?.47:-.49,.12);
 pivot.add(arm,pad);
 const point=new T.Vector3();
 function outline(mesh){
  const position=mesh.geometry.attributes.position,points=[];
  for(let i=0;i<position.count;i++){
   point.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld).project(camera);
   points.push([(point.x*.5+.5)*W,(-point.y*.5+.5)*H]);
  }
  const polygon=hull(points);return polygon.map((p,i)=>(i?'L ':'M ')+p[0].toFixed(2)+' '+p[1].toFixed(2)).join(' ')+' Z';
 }
 return amount=>{
  const press=Math.max(0,Math.min(1,Number(amount)||0));
  // Brake hangs from its top pivot; accelerator rotates around its floor hinge.
  const angle=(gas?-1:1)*(8+40*press);
  pivot.rotation.x=T.MathUtils.degToRad(angle);pivot.updateMatrixWorld(true);
  return {angle,arm: outline(arm),pad:outline(pad)};
 };
}
