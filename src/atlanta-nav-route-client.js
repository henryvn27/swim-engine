import {parkingAccess} from './atlanta-place-search.js';
// Curated public-road approaches separately verified in the driving pilot.
// A mapped point is not a stall, parking authorization, or steering target.
const APPROACHES={
 w184803195:{x:1995.3,z:-2518.38,way:'334574750',name:'Ponce City Market public approach'},
 n12177511391:{x:1995.3,z:-2518.38,way:'334574750',name:'Ponce City Market public approach'},
 w38977297:{x:-163.1,z:-2465.1,way:'562662277',name:'Varsity mapped driveway approach'}
};
export function navigationDestination(place,parking){
 if(!place?.name||!Array.isArray(place.point))throw Error('Invalid mapped destination');
 if(parking&&!parkingAccess(place,parking).routeAllowed)throw Error('Parking access is unverified or restricted');
 const labelPoint={x:place.point[0],z:place.point[1]},known=!parking&&APPROACHES[place.id];
 // Nearby parking pins are not independently proven entrances. Treat one
 // only as a selected label for a possible nearby public-street approach.
 const approach=parking?{x:parking.point[0],z:parking.point[1]}:known?{x:known.x,z:known.z,way:known.way}:undefined;
 return {label:place.name,labelPoint,...(approach?{approach}:{}),approachName:known?.name??(parking?'Public street near mapped parking':'Nearby public street')};
}
export function makeAtlantaRouteClient(root,{timeoutMs=30000}={}){
 let worker=null,seq=0;const pending=new Map();
 const ensure=()=>{if(worker)return;worker=new Worker(new URL('./atlanta-nav-route-worker.js',import.meta.url),{type:'module'});worker.onmessage=e=>{const p=pending.get(e.data.id);if(!p)return;pending.delete(e.data.id);clearTimeout(p.timer);p.resolve(e.data.result);};worker.onerror=()=>{for(const p of pending.values()){clearTimeout(p.timer);p.resolve({status:'unavailable',reason:'map-data-unavailable'});}pending.clear();worker?.terminate();worker=null;};};
 function route(fix,place,parking){if(!fix)return Promise.resolve({status:'unavailable',reason:'position-uncertain'});let destination;try{destination=navigationDestination(place,parking)}catch(e){return Promise.resolve({status:'unavailable',reason:parking?'parking-access-unverified':'mapped-public-approach-required'});}ensure();const id=++seq;
  return new Promise(resolve=>{const timer=setTimeout(()=>{pending.delete(id);resolve({status:'unavailable',reason:'search-budget-exceeded'});worker?.terminate();worker=null;},timeoutMs);pending.set(id,{resolve,timer});worker.postMessage({id,root,fix,destination});});}
 function dispose(){worker?.terminate();worker=null;for(const p of pending.values()){clearTimeout(p.timer);p.resolve({status:'unavailable',reason:'cancelled'});}pending.clear();}
 return {route,dispose};
}
