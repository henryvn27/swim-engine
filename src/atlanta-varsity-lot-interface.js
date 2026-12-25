import {createParkingRoadInterface} from './atlanta-parking-road-interface.js';
// Retain the previously authored North Avenue frontage boundary. The common
// partition uses exactly the same selected service/fan triangles.
export function createVarsityLotInterface(pieces,base){
 return createParkingRoadInterface(pieces,base,p=>!!p.serviceJunction||!!p.centre&&p.highway==='service'&&Math.abs(p.centre[0]+192)<55&&p.centre[1]<-2486&&p.centre[1]>-2593);
}
