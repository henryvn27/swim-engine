// Atlanta's unranked geographic pilot uses the 2017–2023 Model 3 dimensions.
// Source: Tesla owner's manual, exterior dimensions:
// https://www.tesla.com/ownersmanual/2017_2023_model3/en_us/GUID-56562137-FC31-4110-A13C-9A9FC6657BF0.html
import {playerCar} from './player-cars.js';
export const ATLANTA_MODEL3_VISUAL_FLOOR_OFFSET=.68;
export const ATLANTA_MODEL3=Object.freeze({length:4.695,bodyWidth:1.850,mirrorWidth:2.088,height:1.445,wheelbase:2.875,track:1.580});
export function atlantaVehicleSpec(id){
 const base=playerCar(id);if(id!=='tesla')return base;
 const d=ATLANTA_MODEL3,z=d.wheelbase/2,x=d.track/2;
 return {...base,length:d.length,width:d.bodyWidth,height:d.height,wheelbase:d.wheelbase,wheelPositions:[[-x,-z],[x,-z],[-x,z],[x,z]]};
}
