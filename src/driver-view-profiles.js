// Explicit regular casual-game validated profiles. No fallback cockpit or
// scaled generic hood is ever exposed for an unimplemented car. Add a vehicle
// only after exact exterior anchor/asset review; public enable is a separate gate.
import {STEERING_WHEEL_PROFILES} from './driver-wheel.js';
const profiles=Object.freeze({
 porsche:{
  hoodMount:{position:[0,1.08,-.99],direction:[0,-.075,-1]},
  steering:STEERING_WHEEL_PROFILES.porsche,cockpitFov:68,cockpitMobileFov:70,
  interiorPaint:{sourceNode:'body_Carpaint Simple Ruby_0',material:'nightline-body_Carpaint Simple Ruby_0'},
  cockpit:()=>import('./cockpit-911.mjs').then(m=>m.create911Cockpit)
 }
});
export async function loadDriverViewProfile(carId,enabled){
 if(enabled!==true||!Object.hasOwn(profiles,carId))return null;
 const source=profiles[carId],profile={hoodMount:source.hoodMount,steering:source.steering,cockpitFov:source.cockpitFov,cockpitMobileFov:source.cockpitMobileFov,interiorPaint:source.interiorPaint};
 try{if(typeof source.cockpit==='function')profile.createCockpit=await source.cockpit();}
 catch(error){console.warn('Driver cockpit not loaded',error);}
 return profile;
}
