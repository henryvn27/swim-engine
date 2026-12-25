// Optional, unranked Atlanta pilot adapter. Kinematic NPCs are explicitly not
// full dynamic vehicle controllers. Their convex bodies participate in Rapier
// contacts and sensor rays; route movement is collision-screened by the
// world-only ambient manager. Do not call from ranked/Daily or AP perception.
import RAPIER from '@dimforge/rapier3d-compat';
import {colliderFootprint} from './rigid-vehicle.js';
const q=(yaw,pitch=0,roll=0)=>{const sy=Math.sin(yaw/2),cy=Math.cos(yaw/2),sx=Math.sin(pitch/2),cx=Math.cos(pitch/2),sz=Math.sin(roll/2),cz=Math.cos(roll/2);return {x:cy*sx*cz+sy*cx*sz,y:sy*cx*cz-cy*sx*sz,z:cy*cx*sz-sy*sx*cz,w:cy*cx*cz+sy*sx*sz};};
const translation=p=>({x:p.x,y:p.y+p.height/2+.015,z:p.z});
export class AtlantaAmbientPhysics{
 constructor(world){this.world=world;this.bodies=new Map();}
 sync(poses){
  const ids=new Set();for(const p of poses){ids.add(p.id);let n=this.bodies.get(p.id);const position=translation(p),rotation=q(p.yaw,p.pitch,p.roll);
   if(!n){const body=this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(position.x,position.y,position.z).setRotation(rotation).setCcdEnabled(true));
    // group 4 participates with player group 2 and ambient group 4.
    // No injection in old highway NPC controller or ground contact groups.
    const collider=this.world.createCollider(colliderFootprint(p.vehicleType&&p.vehicleType!=='sedan'?p.vehicleType:'tesla',p.width,p.length,p.height).setFriction(.7).setRestitution(.05).setCollisionGroups((4<<16)|2|4),body);
    n={body,collider};this.bodies.set(p.id,n);
   }else{n.body.setNextKinematicTranslation(position);n.body.setNextKinematicRotation(rotation);}
  }
  for(const id of this.bodies.keys())if(!ids.has(id))this.remove(id);
 }
 remove(id){const n=this.bodies.get(id);if(!n)return false;this.world.removeRigidBody(n.body);return this.bodies.delete(id);}
 dispose(){for(const n of this.bodies.values())this.world.removeRigidBody(n.body);this.bodies.clear();}
}

// Opt-in district host integration. Requires caller's actual visual pose
// consumer; this is not enabled in Atlanta pilot or standard SWIM by default.
// One 120Hz world step per planned pose so kinematic transforms do not
// jump twice in a 60Hz player frame. Player and external occupancy enter
// only the ambient world manager; no state is exposed to driving assistance.
export function stepAtlantaAmbient({car,traffic,adapter,input={},dt=1/60,obstacles=[],onPoses,poseAdapter=p=>p}){
 if(typeof onPoses!=='function')throw Error('Ambient bodies require a renderer pose consumer');
 const n=Math.max(1,Math.round(dt*120));if(Math.abs(dt-n/120)>1e-5||n>6)throw Error('Expected bounded 120Hz ambient substeps');
 let poses=[];for(let i=0;i<n;i++){const p=car.pose(),hero={id:'player',x:p.x,y:p.y-.69,z:p.z,yaw:p.yaw,speed:p.speed,width:car.spec.width,length:car.spec.length,height:car.spec.height??1.45};
  const raw=traffic.step(1/120,[hero,...obstacles],poseAdapter);poses=raw.map(p=>{const adjusted=traffic.actors.get(p.id)?.frameSupport;if(!adjusted)throw Error('Ambient actor missing its last verified transform');return {...adjusted,speed:p.speed,id:p.id};});adapter.sync(poses);car.step(input,1/120);
 }
 onPoses(poses);
 return car.pose();
}
