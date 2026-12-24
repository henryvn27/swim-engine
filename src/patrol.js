// Arcade-only objective. A marked fictional vehicle is captured by filling
// a proximity meter while the player's emergency lights are active.
import {LANE,seeded,vehicle} from './traffic.js';
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export class PatrolDirector{
 constructor(seed,route){this.random=seeded(seed+41917);this.route=route;this.targetId=null;this.progress=0;this.held=0;this.elapsed=0;this.range=Infinity;this.direction='Ahead';this.active=false;this.phase='opening';this.result=null;}
 start(cars,id){
  const lane=clamp(2,this.route.minLane,this.route.maxLane),z=56;
  for(let i=cars.length-1;i>=0;i--)if(cars[i].lane===lane&&cars[i].z<114)cars.splice(i,1);
  const target=vehicle(id,z,lane,this.random);
  Object.assign(target,{type:'porsche',color:0xf0a52b,paintFamily:'gold',width:1.93,length:4.40,speed:29,desired:32,patrolTarget:true,passed:true,cooldown:7,style:'normal',signalLead:.8});
  cars.push(target);this.targetId=id;this.range=z;return target;
 }
 step(cars,player,dt,contact){
  if(this.result)return;
  this.elapsed+=dt;
  const target=cars.find(c=>c.id===this.targetId);
  if(!target||this.elapsed>=120){this.result='Suspect escaped';return;}
  const dz=target.z-player.z,dx=target.x-player.x;
  this.range=Math.hypot(dz,dx);this.direction=dz<-4?'Behind':Math.abs(dx)>2.5?(dx<0?'Ahead left':'Ahead right'):'Ahead';
  this.active=!!player.emergency;
  if(this.range>560){this.result='Suspect escaped';return;}
  const inside=this.active&&dz>=8&&dz<=38&&Math.abs(dx)<2.3&&Math.abs(player.speed-target.speed)<8&&!contact;
  this.held=contact?0:inside?Math.min(3,this.held+dt):Math.max(0,this.held-dt*2);
  this.progress=this.held/3;
  if(this.held>=3-1e-8){this.progress=1;this.result='Suspect caught';}
 }
 snapshot(){return {targetId:this.targetId,phase:this.phase,progress:this.progress,range:this.range,direction:this.direction,active:this.active,elapsed:this.elapsed,result:this.result};}
}
