// Canonical exterior dimensions of currently cleared low SWIM models.
// A game-only fleet mix, not a survey of actual Atlanta roadway occupancy.
import {ATLANTA_MODEL3} from './atlanta-vehicle-scale.js';
export const AMBIENT_VARIANTS=Object.freeze({
 sedan:{...ATLANTA_MODEL3,width:ATLANTA_MODEL3.bodyWidth,axis:Math.PI,asset:'low-model3-surface-lamps-reviewed.glb'},
 suv:{width:1.86,mirrorWidth:2.04,length:4.8,height:1.68,axis:Math.PI,asset:'low-crv-lamps-reviewed.glb'},
 van:{width:1.99,mirrorWidth:2.04,length:4.9,height:1.75,axis:Math.PI,asset:'low-odyssey-reviewed.glb'},
 prius:{width:1.76,mirrorWidth:2.007,length:4.514,height:1.525,axis:Math.PI/2,asset:'low-carla-prius-reviewed.glb'},
 impala:{width:1.90,mirrorWidth:2.033,length:5.357,height:1.411,axis:Math.PI/2,asset:'low-carla-impala-reviewed.glb'},
 truck:{width:2.50,mirrorWidth:2.63,length:5.20,height:2.47,axis:Math.PI/2,asset:'low-carla-truck.glb'},
});
// Bounded deterministic candidate selection. Different route feasibility
// changes realized mix; no type is inserted onto an unsupported lane.
export const VARIED_ORDER=['suv','prius','van','sedan','impala','suv','truck','prius','sedan','van','impala'];
export function ambientWheelsFor(value,wheels,catalog){
 return value?.vehicleType?catalog?.[value.vehicleType]?.wheels??[]:wheels;
}
export function ambientVehicleFields(path){
 return path?.vehicleType?{vehicleType:path.vehicleType,height:path.vehicleHeight}:null;
}
