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
export function checkAmbientAxles(path,roadGround,wheels,{spacing=1.25}={}){
 const margin=Math.max(...wheels.map(w=>Math.abs(w.z)))+.2,first=margin,last=path.distance-margin;if(last-first<20)return null;
 for(let s=first;s<=last;s+=spacing)if(!ambientWheelSupport(ambientLanePose(path,s),roadGround,wheels))return null;
 if(!ambientWheelSupport(ambientLanePose(path,last),roadGround,wheels))return null;
 const points=[{pos:point(ambientLanePose(path,first)),distance:0,speed:ambientLanePose(path,first).speedLimit},...path.points.filter(p=>p.distance>first&&p.distance<last).map(p=>({...p,distance:p.distance-first})),{pos:point(ambientLanePose(path,last)),distance:last-first,speed:0}];
 for(let i=points.length-2;i>=0;i--)points[i].speed=Math.min(points[i].speed,Math.sqrt(points[i+1].speed**2+4.8*(points[i+1].distance-points[i].distance)));
 return {...path,points,distance:last-first};
}
const point=p=>[p.x,p.y,p.z];
