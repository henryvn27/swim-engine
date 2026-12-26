// Regular camera presentation only. Exact decoded and normalized near-tier
// visual mesh envelopes (source asset SHA and clearance tested separately).
// Truck and ambulance's clean Forward view already works; only V needs help.
import {Vector3,Quaternion} from 'three';
const ENVELOPES=Object.freeze({
 hgv:Object.freeze([3.381,3.47,7.977]),
 ambulance:Object.freeze([2.617,2.431,6.366]),
 truck:Object.freeze([2.63,2.47,5.20])
});
const finiteVector=v=>v instanceof Vector3&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z);
const finiteQuaternion=q=>q instanceof Quaternion&&Number.isFinite(q.x)&&Number.isFinite(q.y)&&Number.isFinite(q.z)&&Number.isFinite(q.w);
// The original camera yaw, look target, height (Forward) and lens remain
// unchanged. Only clip clearance changes; never hide any vehicle geometry.
// The transformed normalized envelope is intentionally conservative.
export function heavyLegacyCameraPosition({carId,legacy,rear,eye,aim,body,heading,near,fov}={}){
 if(!Object.hasOwn(ENVELOPES,carId)||rear!==true&&!(carId==='hgv'&&legacy===1&&rear===false))return null;
 if(!finiteVector(eye)||!finiteVector(aim)||!finiteVector(body?.position)||!finiteQuaternion(body?.quaternion)||!Number.isFinite(heading)||!(near>0&&Number.isFinite(near)))return null;
 const length=body.quaternion.length();
 if(!Number.isFinite(length)||Math.abs(length-1)>1e-4)return null;
 const q=new Quaternion().copy(body.quaternion).normalize(),forward=new Vector3(Math.sin(heading),0,-Math.cos(heading));
 const relativeEye=eye.clone().sub(body.position),relativeAim=aim.clone().sub(body.position),eyeF=relativeEye.dot(forward),aimF=relativeAim.dot(forward);
 const [w,h,l]=ENVELOPES[carId],corners=[];
 for(const x of [-w/2,w/2])for(const y of [0,h])for(const z of [-l/2,l/2]){const v=new Vector3(x,y,z).applyQuaternion(q);corners.push({f:v.dot(forward),y:v.y});}
 const front=Math.max(...corners.map(c=>c.f)),back=Math.min(...corners.map(c=>c.f));
 // Keep the camera's near plane outside the front envelope, with one
 // additional near-plane distance for the unchanged oblique viewing angle.
 const nextF=Math.max(eyeF,front+2*near);
 if(!rear){if(!(aimF>nextF+near))return null;return nextF>eyeF?eye.clone().addScaledVector(forward,nextF-eyeF):null;}
 if(!(aimF<back-near)||!(Number.isFinite(fov)&&fov>0&&fov<120))return null;
 let nextY=relativeEye.y;
 // Along the unchanged rearward aim ray, solve the eye Y that keeps the
 // central ray above every transformed envelope corner. This leaves the
 // lower image free to show the actual car and the central road visible.
 for(const corner of corners){
  const t=(nextF-corner.f)/(nextF-aimF);
  if(!(t>=0&&t<1))return null;
  nextY=Math.max(nextY,(corner.y+near-t*relativeAim.y)/(1-t));
 }
 if(!Number.isFinite(nextY))return null;
 // Require a small rear-road aperture below image center as well. Use
 // the actual active legacy FOV; solve a bounded conservative vertical
 // clearance, with no change to lens or target.
 {
  const roadAngle=Math.atan(-.12*Math.tan(fov*Math.PI/360)),distance=nextF-aimF;
  const clear=y=>{
   const angle=Math.atan2(relativeAim.y-y,distance)+roadAngle;
   if(angle<=-Math.PI/2)return false;
   const slope=Math.tan(angle);
   return corners.every(c=>y+(nextF-c.f)*slope>=c.y+near);
  };
  if(!clear(nextY)){
   let low=nextY,high=nextY+h;
   if(!clear(high))return null;
   for(let i=0;i<16;i++){const mid=(high+low)/2;if(clear(mid))high=mid;else low=mid;}
   nextY=high;
  }
 }
 const result=eye.clone().addScaledVector(forward,nextF-eyeF);result.y=body.position.y+nextY;
 return nextF>eyeF||nextY>relativeEye.y?result:null;
}
