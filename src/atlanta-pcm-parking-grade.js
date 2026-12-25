// The supported class-2 upper-lot observations are the paved surface at
// PCM, not terrain to recess another 20cm. Use those actual observations
// where supported on the named existing public lot. Retain the ordinary
// service-road edge anchor and generic grade everywhere else, including
// the lower corridor and unsupported/other parking polygons.
import {pcmGradeObservation} from './atlanta-pcm-site.js';
import {mappedParkingGrade} from './atlanta-parking-connections.js';
export const isPcmMeasuredParkingLot=id=>String(id)==='w334574756';
export function pcmMeasuredParkingGrade(pieces,elev){
 let grade=null;
 const measuredBase=(x,z)=>{const h=elev(x,z);if(h==null)return h;const q=pcmGradeObservation(x,z);return q?.layer==='upper'?h+.20*q.w:h;};
 // Lazy: unrelated neighborhoods do not construct a second parking index.
 const evaluate=(x,z)=>(grade??=mappedParkingGrade(pieces,measuredBase))(x,z);
 evaluate.detailAt=(a,b,c)=>(grade??=mappedParkingGrade(pieces,measuredBase)).detailAt(a,b,c);
 return evaluate;
}
