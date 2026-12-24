import {steeringInput} from './chase-feel.js';
// Real dimensions for the facelift I01; forces, drag and lift-off are
// deliberately approximate game calibration, not measured BMW telemetry.
// Fleet-based garage entries share the verified visual models. Suspension,
// power and brake profiles are gameplay approximations, not dyno data.
// These power and speed settings are for the drivable garage cars only;
// ambient traffic pace is set independently in traffic.js.
const trafficProfile=(id,label,type,width,length,height,mass,wheelbase,rotation,opts={})=>{
 const track=Math.min(width-.22,opts.track??(width*.84)),wheelR=opts.wheelR??.35,z=wheelbase/2;
 return Object.freeze({id,label,fleetType:type,width,length,height,mass,wheelbase,rotation,
     colliderType:type,powertrain:opts.powertrain??'ice',drive:opts.drive??'front',
     gearCount:opts.gears??6,cylinders:opts.cylinders??4,maxForce:opts.force??4800,maxPower:opts.power??145000,
     finalDrive:opts.finalDrive??3.65,gripG:opts.grip??.79,brakeAccel:opts.brake??8.6,
     steerLock:opts.steer??.54,steerResponse:opts.response??18,topSpeed:opts.top??55,paint:opts.paint??0x293945,
     wheelPositions:opts.wheelPositions??[[-track/2,-z],[track/2,-z],[-track/2,z],[track/2,z]],
     radii:[wheelR,wheelR,wheelR,wheelR]});
};
export const PLAYER_CARS=Object.freeze({
 porsche:Object.freeze({id:'porsche',label:'911 Turbo',width:1.93,length:4.4,powertrain:'ice',wheelbase:2.45,topSpeed:89.0,gripG:1.08,brakeAccel:10.58,steerLock:.51,steerResponse:23}),
 i3:Object.freeze({id:'i3',label:'2021 BMW i3',width:1.775,length:4.011,height:1.577,
 powertrain:'ev',mass:1345,maxForce:7600,maxPower:204000,topSpeed:53,gripG:.79,brakeAccel:8.34,steerLock:.57,steerResponse:19,
 wheelbase:2.570,radii:[.350,.350,.350,.350],wheelPositions:[[-.7855,-1.2905],[.7855,-1.2905],[-.788,1.2795],[.788,1.2795]]}),
 // Performance variants are fictionalized game calibrations, not exact OEM claims.
 mustang:trafficProfile('mustang','Mustang Restomod','mustang',1.894827,4.717525,1.300940,1720,2.886,0,{drive:'rear',cylinders:8,force:16100,power:458000,top:83,track:1.59,wheelR:.325398,brake:10.1,grip:1.0,steer:.49,response:20,paint:0x9a4a24,wheelPositions:[[-.792791,-1.529649],[.792791,-1.529649],[-.794609,1.356543],[.794609,1.356543]]}),
 concept:trafficProfile('concept','Kestrel GT Concept','concept',2.337911,4.357386,1.148896,1450,2.799,0,{drive:'all',cylinders:10,gears:7,force:19100,power:625000,top:99,track:1.96,wheelR:.383759,brake:11.2,grip:1.11,steer:.47,response:23,paint:0xaeb3bc,wheelPositions:[[-.975493,-1.247219],[.976675,-1.245507],[-.982514,1.552524],[.981705,1.552524]]}),
 tesla:trafficProfile('tesla','Tesla Model 3','sedan',1.84,4.45,1.43,1830,2.875,Math.PI,{powertrain:'ev',drive:'all',force:13500,power:338000,top:74,track:1.58,wheelR:.335,brake:9.75,grip:.95,steer:.52,response:22,paint:0xd6d7d4}),
 crv:trafficProfile('crv','Honda CR-V','suv',2.04,4.8,1.68,1640,2.66,Math.PI,{drive:'all',force:6200,power:210000,top:60,track:1.63,wheelR:.365,brake:8.5,grip:.79,paint:0x324b68}),
 odyssey:trafficProfile('odyssey','Honda Odyssey','van',2.04,4.9,1.75,2070,3.0,Math.PI,{drive:'front',cylinders:6,force:7400,power:275000,track:1.70,top:60,paint:0x525960}),
 prius:trafficProfile('prius','Toyota Prius','prius',2.007,4.514,1.525,1510,2.70,Math.PI/2,{force:5100,power:160000,top:54,track:1.52,wheelR:.315,paint:0x88959f}),
 impala:trafficProfile('impala','Chevrolet Impala','impala',2.033,5.357,1.411,1750,2.84,Math.PI/2,{cylinders:6,force:7700,power:312000,top:68,paint:0x505e65}),
 // Defender 110 P400: OEM dimensions; performance is gameplay calibration.
 defender:trafficProfile('defender','Land Rover Defender 110','defender',2.008,5.018,1.967,2361,3.022,0,{drive:'all',cylinders:6,gears:8,force:11500,power:408000,top:63,track:1.704,wheelR:.399,brake:8.15,grip:.74,steer:.49,response:16,paint:0x191a1d,wheelPositions:[[-.852,-1.545],[.852,-1.545],[-.852,1.477],[.852,1.477]]}),
 armada:trafficProfile('armada','Nissan Armada','armada',1.932,4.605,1.855,2450,3.00,Math.PI/2,{drive:'all',cylinders:8,force:9600,power:368000,top:57,wheelR:.405,grip:.72,brake:7.7,paint:0x34383f}),
 lincoln:trafficProfile('lincoln','Lincoln MKZ','lincoln',2.128,4.902,1.511,1800,2.85,Math.PI/2,{cylinders:6,drive:'all',force:8350,power:315000,top:67,wheelR:.345,paint:0x65534e}),
 truck:trafficProfile('truck','Delivery truck','truck',2.63,5.20,2.47,4000,3.32,Math.PI/2,{drive:'rear',cylinders:8,force:12000,power:280000,top:44,wheelR:.437,brake:6.7,grip:.57,paint:0xa82226}),
 hgv:trafficProfile('hgv','Heavy truck','hgv',2.90,7.977,3.47,8000,4.25,Math.PI/2,{drive:'rear',cylinders:6,force:20400,power:420000,top:40,wheelR:.52,brake:5.7,grip:.49,paint:0x7e2430}),
 ambulance:trafficProfile('ambulance','Ambulance','ambulance',2.617,6.366,2.431,3800,3.65,Math.PI/2,{drive:'rear',cylinders:8,force:12400,power:336000,top:51,wheelR:.425,brake:7.1,grip:.63,paint:0xffffff}),
 police:trafficProfile('police','GSP Charger','police',2.097,5.244,1.639,1850,3.05,Math.PI/2,{drive:'all',cylinders:8,force:14300,power:503000,top:87,wheelR:.365,brake:9.4,grip:.92,paint:0x20252a})
});
// Kept in the spec table for legacy saves, cached builds and scored replays.
export const isRetiredCar=id=>id==='i3'||id==='defender';
export function playerCar(id){return Object.hasOwn(PLAYER_CARS,id)?PLAYER_CARS[id]:PLAYER_CARS.porsche}
export function electricDrive(speed,throttle,reversing,brake,car=PLAYER_CARS.i3){
 const speedLimit=reversing?6.8:car.topSpeed;
 const fade=Math.max(0,Math.min(1,(speedLimit-speed)/(reversing?1.7:.85)));
 const torque=reversing?-3600:Math.min(car.maxForce??6225,(car.maxPower??125000)/Math.max(1,speed));
 const regen=!reversing&&throttle<.02&&brake<.03?Math.min(1,speed/3)*Math.min(car.id==='tesla'?.17:.22,speed*.022):0;
 return {force:throttle*torque*fade,regen};
}

// Limit steering by the grip envelope, not by one common speed curve.
export function carSteer(spec,input,speed,previous,dt,wet,handbrake){
 const available=spec.gripG*9.81*(wet?.79:1)*(handbrake>.1?.87:1);
 const curve=Math.atan(available*spec.wheelbase/Math.max(1,speed*speed));
 const speedControl=(spec.id==='i3'?1.14:1.05)*.43/(1+speed*.095+speed*speed*.0026);
 const parkingBlend=Math.max(0,1-speed/11),rack=speedControl+(spec.steerLock-speedControl)*parkingBlend;
 if(spec.id==='porsche'){
  // Keep the established responsive around-center rack; the measured
  // grip envelope limits large high-speed requests rather than reducing
  // the gain of every small corrective input.
  const aroundCenter=.70*Math.max(.025,.43/(1+speed*.10+speed*speed*.0036));
  const bound=Math.max(curve*1.07,aroundCenter),legacy=steeringInput(input,speed,previous,dt);
  return Math.max(-bound,Math.min(bound,legacy));
 }
 const target=input*Math.min(rack,curve);
 const recenter=Math.abs(target)<Math.abs(previous)&&target*previous>=0;
 return target+(previous-target)*Math.exp(-dt*(recenter?15:spec.steerResponse));
}
