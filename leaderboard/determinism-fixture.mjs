// Shared browser/Node QA: actual RigidSimulation, same exact control sequence.
// Test-only; do not put this fixture in public game release assets.
import {RigidSimulation} from '../src/rigid-sim.js';
import {initRigidPhysics} from '../src/rigid-vehicle.js';
import {DT} from '../src/sim.js';

const scenarios=[
  {seed:43,car:'porsche',mode:'endless',wet:false,frames:1200},
  {seed:83,car:'i3',mode:'endless',wet:true,frames:1200},
  {seed:211,car:'tesla',mode:'pursuit',wet:false,frames:1800}
];
// Exported road-relative display coordinates subtract an engine-dependent
// JavaScript trig result; the actual Rapier world bytes must still match exactly.
const displayMetres=x=>Math.round(x*1e9)/1e9;
export async function witnessScenarios(){
  await initRigidPhysics();
  const result=[];
  for(const scenario of scenarios){
    const sim=new RigidSimulation(scenario.seed,scenario.car),witness=[];
    try{
      if(scenario.mode==='pursuit')sim.setMode('pursuit');
      sim.car.wet=scenario.wet;
      for(let i=0;i<scenario.frames;i++){
        if(sim.state==='crashed')break;
        // Fixture input only, deliberately contains acceleration/braking and
        // small steering perturbations, not an autonomous driving algorithm.
        const throttle=i%1800<1500?1:.2,brake=i%900===899?.7:0,steer=i%200===0?.12:i%200===100?-.12:0;
        sim.step({throttle,brake,steer,handbrake:0},DT);
        if(i%120===119||i===scenario.frames-1||sim.state==='crashed'){
          const snapshot=sim.snapshot(),raw=sim.car.world.takeSnapshot();
          const hash=await globalThis.crypto.subtle.digest('SHA-256',raw);
          witness.push({frame:i+1,best:snapshot.best,active:snapshot.score,impacts:snapshot.impacts,x:displayMetres(snapshot.x),z:displayMetres(snapshot.z),
            physicsHash:Array.from(new Uint8Array(hash)).map(b=>b.toString(16).padStart(2,'0')).join('')});
        }
      }
      result.push({...scenario,witness});
    }finally{sim.car.dispose();}
  }
  return result;
}
