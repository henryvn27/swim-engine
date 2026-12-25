import {ambientLanePose} from './atlanta-ambient-pose.js';
// Finite verified route pool only. Remove finished actors and replenish
// outside both proximity and the caller's conservative visibility envelope.
export class AmbientLifecycle{
 constructor(paths,{seed=102,count=8,distance=140}={}){this.paths=paths;this.count=count;this.distance=distance;this.finished=0;this.removed=0;this.replenished=0;this.lastSpawn=-Infinity;this.rng=(seed^0x83adea)>>>0;}
 rand(){this.rng=(Math.imul(this.rng,1664525)+1013904223)>>>0;return this.rng/4294967296;}
 tick(traffic,hero,visible,support,{allowSpawn=true}={}){
  const byId=new Map(traffic.poses().map(p=>[p.id,p]));
  const hidden=p=>Math.hypot(p.x-hero.x,p.z-hero.z)>this.distance&&!visible(p);
  for(const [id,a] of traffic.actors){if(!a.fault&&a.path.distance-a.station>.01)continue;if(!a.finished){a.finished=true;this.finished++;}
   const p=byId.get(id);if(hidden(p)){traffic.remove(id);this.removed++;}
  }
  if(!allowSpawn||traffic.actors.size>=this.count||!this.paths.length||traffic.elapsed-this.lastSpawn<2)return;
  this.lastSpawn=traffic.elapsed;
  for(let attempt=0;attempt<12;attempt++){
   let pool=this.paths;
   if(pool.some(p=>p.vehicleType)&&attempt<8){const counts={};for(const a of traffic.actors.values())counts[a.path.vehicleType]=(counts[a.path.vehicleType]??0)+1;const least=Math.min(...pool.map(p=>counts[p.vehicleType]??0));pool=pool.filter(p=>(counts[p.vehicleType]??0)===least);}
   const path=pool[Math.floor(this.rand()*pool.length)],station=Math.min(path.distance-20,Math.max(0,this.rand()*Math.min(140,path.distance-20))),p={...ambientLanePose(path,station),width:path.width,length:path.length,height:path.vehicleHeight??1.445};
   if(!hidden(p)||!support(p))continue;
   if(traffic.spawn(path,{station,speed:0,obstacles:[hero]})){this.replenished++;break;}
  }
 }
 stats(){return {finished:this.finished,removed:this.removed,replenished:this.replenished};}
}
