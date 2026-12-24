import {playerCar} from './player-cars.js';

// Bounded arcade progression, not manufacturer specifications. Stock is
// always available and recorded separately; only a new run can change tune.
export const UPGRADE_PARTS=Object.freeze([
 Object.freeze({id:'power',label:'Power',effect:'Acceleration',costs:Object.freeze([400,750])}),
 Object.freeze({id:'brakes',label:'Brakes',effect:'Stopping force',costs:Object.freeze([220,420])}),
 Object.freeze({id:'tires',label:'Tires',effect:'Cornering grip',costs:Object.freeze([300,550])})
]);
export const level=n=>Number.isInteger(n)?Math.min(2,Math.max(0,n)):0;
export const cleanTune=t=>Object.fromEntries(UPGRADE_PARTS.map(({id})=>[id,level(t?.[id])]));
export function tuneKey(t){const {power,brakes,tires}=cleanTune(t);return power||brakes||tires?`p${power}b${brakes}t${tires}`:'stock'}
export function tunedCar(id,tune){
 const base=playerCar(id),t=cleanTune(tune);
 if(tuneKey(t)==='stock')return base;
 const powerMultiplier=1+t.power*.06,tireMultiplier=1+t.tires*.06;
 return Object.freeze({...base,powerMultiplier,tireMultiplier,
  maxForce:base.maxForce==null?undefined:base.maxForce*powerMultiplier,
  maxPower:base.maxPower==null?undefined:base.maxPower*powerMultiplier,
  brakeAccel:base.brakeAccel*(1+t.brakes*.06),gripG:base.gripG*tireMultiplier
 });
}
