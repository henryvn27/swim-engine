// Shared authored bus dimensions and casual overlay policy. Never consume the
// seeded civilian traffic generator's random stream.
export const MARTA_BUS=Object.freeze({type:'marta-bus',width:2.60,length:12.50,height:3.32,mass:12900});
const LANE=4;
function room(car,cars){
 return !cars.some(v=>v!==car&&(v.lane===car.lane||v.change?.to===car.lane)&&Math.abs(v.z-car.z)<Math.max(24,(MARTA_BUS.length+v.length)*.5+14));
}
function dress(car){
 Object.assign(car,{...MARTA_BUS,color:0xeeeae1,paintFamily:'white',speed:Math.min(18.3,car.speed),desired:19.4,headway:1.68,style:'cautious',comfortAccel:1.10,comfortBrake:2.55,cooldown:9,signalLead:1.32,politeness:.56});
 return car;
}
export function seedMartaBus(cars,seed){
 // Diversified across seeds; one replacement leaves total traffic unchanged.
 if((((seed^0xa5683a19)>>>0)%9)>=6)return null;
 const option=cars.filter(c=>c.lane===LANE&&c.z>82&&c.z<194&&room(c,cars)).sort((a,b)=>Math.abs(a.z-124)-Math.abs(b.z-124)||a.id-b.id)[0];
 return option?dress(option):null;
}
export function extendMartaBus(cars,z,previousId,lastLocation){
 if(z<lastLocation+850||cars.some(v=>v.type===MARTA_BUS.type))return null;
 const option=cars.find(c=>c.id>previousId&&c.lane===LANE&&c.z>z+390&&room(c,cars));
 return option?dress(option):null;
}
