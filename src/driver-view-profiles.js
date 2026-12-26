// Explicit regular casual-game validated profiles. No fallback cockpit or
// scaled generic hood is ever exposed for an unimplemented car. Add a vehicle
// only after exact exterior anchor/asset review; public enable is a separate gate.
import {rearHoodMount} from './regular-rear-camera.js';
import {STEERING_WHEEL_PROFILES} from './driver-wheel.js';
// Full-width normalized player model local metres, nose -Z; fixed FOV65.
// These are hood-only entries, never a scaled 911 interior.
const hoodOnly=(y,z,dy)=>Object.freeze({hoodMount:Object.freeze({
 position:Object.freeze([0,y,z]),direction:Object.freeze([0,dy,-1])
})});
const profiles=Object.freeze({
 porsche:{
  hoodMount:{position:[0,1.08,-.99],direction:[0,-.075,-1]},
  steering:STEERING_WHEEL_PROFILES.porsche,cockpitFov:68,cockpitMobileFov:70,
  interiorPaint:{sourceNode:'body_Carpaint Simple Ruby_0',material:'nightline-body_Carpaint Simple Ruby_0'},
  cockpit:()=>import('./cockpit-911.mjs').then(m=>m.create911Cockpit)
 },
 odyssey:hoodOnly(1.35,-1.73,-.17),
 prius:hoodOnly(1.23,-1.56,-.21),
 impala:hoodOnly(1.40,-1.40,-.08),
 armada:hoodOnly(1.60,-1.20,-.08),
 lincoln:hoodOnly(1.41,-1.45,-.14),
 police:hoodOnly(1.49,-1.15,-.06),
 mustang:hoodOnly(1.35,-1.20,-.05),
 concept:hoodOnly(1.025,-1.48,-.235),
 ambulance:hoodOnly(1.62,-2.48,-.18)
});
export async function loadDriverViewProfile(carId,enabled){
 if(enabled!==true||!Object.hasOwn(profiles,carId))return null;
 const source=profiles[carId],profile={rearHoodMount:rearHoodMount(carId),hoodMount:source.hoodMount,steering:source.steering,cockpitFov:source.cockpitFov,cockpitMobileFov:source.cockpitMobileFov,interiorPaint:source.interiorPaint};
 try{if(typeof source.cockpit==='function')profile.createCockpit=await source.cockpit();}
 catch(error){console.warn('Driver cockpit not loaded',error);}
 return profile;
}
