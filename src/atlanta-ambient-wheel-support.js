import {sweptAxles,ambientWheelPoint,sweptWheelCoverage} from './atlanta-ambient-sweep.js';
import {meshHeightNear} from './atlanta-physical-region.js';
import {ambientLanePose} from './atlanta-ambient-pose.js';
// Four actual road surface samples under authored tire centers. This is
// a kinematic contact fit, not a simulated suspension-force measurement.
export function ambientWheelSupport(p,roadGround,wheels){
 if(wheels.length!==4)return null;
 const sy=Math.sin(p.yaw),cy=Math.cos(p.yaw),contacts=[];
 for(const w of wheels){const x=p.x+cy*w.x+sy*w.z,z=p.z-sy*w.x+cy*w.z,expected=p.y-Math.tan(p.pitch??0)*w.z,h=meshHeightNear([roadGround],x,z,expected,.42);if(h===null)return null;contacts.push({...w,localX:w.x,localZ:w.z,x,z,h});}
 const mean=(arr,k)=>arr.reduce((s,w)=>s+w[k],0)/arr.length,front=contacts.filter(w=>w.localZ<0),back=contacts.filter(w=>w.localZ>0),left=contacts.filter(w=>w.localX<0),right=contacts.filter(w=>w.localX>0);
 if([front,back,left,right].some(a=>a.length!==2))return null;
 const pitch=Math.atan2(mean(front,'h')-mean(back,'h'),mean(back,'localZ')-mean(front,'localZ')),roll=Math.atan2(mean(right,'h')-mean(left,'h'),mean(right,'localX')-mean(left,'localX'));
 if(Math.abs(pitch)>.24||Math.abs(roll)>.20)return null;
 const y=mean(contacts,'h'),support=contacts.map(w=>{const predicted=y+Math.tan(roll)*w.localX-Math.tan(pitch)*w.localZ;return {...w,suspension:w.h-predicted};});
 if(support.some(w=>Math.abs(w.suspension)>.14))return null;
 return {...p,y,pitch,roll,wheels:support};
}
// Body corridor samples are supplemented by both axle footprints. Trim the
// endpoints by half wheelbase so no tire gets placed past the validated path.
export function checkAmbientAxles(path,roadGround,wheels,{diagnostic=null}={}){
 const margin=Math.max(...wheels.map(w=>Math.abs(w.z)))+.2,first=margin,last=path.distance-margin;if(last-first<20)return null;
 const startPose=ambientLanePose(path,first),endPose=ambientLanePose(path,last);
 const points=[{pos:point(startPose),distance:0,speed:startPose.speedLimit,r:{way:startPose.sourceWay}},...path.points.filter(p=>p.distance>first&&p.distance<last).map(p=>({...p,distance:p.distance-first})),{pos:point(endPose),distance:last-first,speed:0,r:{way:endPose.sourceWay}}];
 for(let i=points.length-2;i>=0;i--)points[i].speed=Math.min(points[i].speed,Math.sqrt(points[i+1].speed**2+4.8*(points[i+1].distance-points[i].distance)));
 const final={...path,points,distance:last-first};
 return verifyAmbientPathRange(final,roadGround,wheels,{diagnostic})?final:null;
}
// Validate an unchanged final path from the supplied station through its
// end. Never re-trim/mutate the actor's station or orientation at a region
// handoff. The first partial segment uses its original interval tangent.
export function verifyAmbientPathRange(path,roadGround,wheels,{fromStation=0,diagnostic=null}={}){
 const points=path.points,first=Math.max(0,Math.min(path.distance,fromStation)),support=p=>ambientWheelSupport(p,roadGround,wheels);
 if(!support(ambientLanePose(path,first)))return false;
 let previous=null;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i];if(b.distance<first)continue;
  const start=Math.max(a.distance,first),mid=ambientLanePose(path,(a.distance+b.distance)/2),t=(start-a.distance)/Math.max(.000001,b.distance-a.distance),pos=a.pos.map((v,j)=>v+(b.pos[j]-v)*t),from={...mid,x:pos[0],y:pos[1],z:pos[2]},to={...mid,x:b.pos[0],y:b.pos[1],z:b.pos[2]};
  if(previous){const delta=Math.atan2(Math.sin(from.yaw-previous.yaw),Math.cos(from.yaw-previous.yaw)),pitchDelta=from.pitch-previous.pitch,n=Math.max(1,Math.ceil(Math.max(Math.abs(delta),Math.abs(pitchDelta))/.025));let lastPose=previous;
   for(let j=1;j<=n;j++){const p={...from,yaw:previous.yaw+delta*j/n,pitch:previous.pitch+pitchDelta*j/n};if(!support(p)){diagnostic?.({station:a.distance,kind:'rotation-support',pose:p});return false;}
    for(const w of wheels){const sweep=sweptWheelCoverage(roadGround,ambientWheelPoint(lastPose,w),ambientWheelPoint(p,w));if(!sweep.ok){diagnostic?.({station:a.distance,kind:'rotation-sweep',wheel:w.id,...sweep});return false;}}
    lastPose=p;
   }
  }
  const checked=sweptAxles(roadGround,wheels,from,to,support);
  if(!checked.ok){diagnostic?.({station:start,end:b.distance,way:mid.sourceWay,kind:'linear-sweep',...checked});return false;}
  previous=to;
 }
 return true;
}
const point=p=>[p.x,p.y,p.z];
