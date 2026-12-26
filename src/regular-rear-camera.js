// Original regular-only rear presentation. Visual geometry dimensions measured
// from the exact loaded hero assets; not gameplay collider/spec dimensions.
import {mountedCameraPose} from './driver-view.js';
const rearGeometry=Object.freeze({
 porsche:[2.2,1.43],tesla:[2.225,1.43],crv:[2.4,1.5792],odyssey:[2.45,1.645],
 truck:[2.6,2.3218],hgv:[3.9885,3.2618],prius:[2.257,1.4335],impala:[2.6785,1.43],
 armada:[2.3025,1.7437],lincoln:[2.451,1.43],ambulance:[3.183,2.28514],police:[2.622,1.54066],
 mustang:[2.3587627411,1.43],concept:[2.1786930562,1.43]
});
export function rearCleanCameraPose(carId,body,near){
 if(!Object.hasOwn(rearGeometry,carId)||!Number.isFinite(near)||near<=0)return null;
 const [tail,y]=rearGeometry[carId];
 // All rays in the forward halfspace originate outside the rear body plane.
 // Keep ordinary clean view elevation, lens and broad road-facing pitch.
 return mountedCameraPose({position:[0,y,tail+2*near],direction:[0,(1.07-y)/20,1]},body);
}
// A rear-mounted exterior view still uses the Hood lens. Hatch/box rear bodies
// without a horizontal deck use a genuine tail-edge mount at the existing
// height instead of inventing a deck or jumping to an elevated chase camera.
const rearHood=Object.freeze({
 porsche:[1.08,1.55,-.075],odyssey:[1.35,2.61,-.17],prius:[1.23,2.417,-.21],
 impala:[1.40,1.7285,-.08],armada:[1.60,1.8025,-.08],lincoln:[1.41,1.651,-.14],
 police:[1.49,1.672,-.06],mustang:[1.35,1.4088,-.05],concept:[1.025,1.8287,-.10],
 ambulance:[1.62,3.343,-.18]
});
export function rearHoodMount(carId){
 if(!Object.hasOwn(rearHood,carId))return null;
 const [y,z,dy]=rearHood[carId];return {position:[0,y,z],direction:[0,dy,1]};
}
