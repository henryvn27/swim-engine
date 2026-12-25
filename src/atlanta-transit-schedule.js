// A simulation clock over a dated public GTFS snapshot, not live vehicles.
// The public shape projection is for schedule/preview art only. Road/rail
// geometry must independently establish where a physical vehicle can be.
const DAY=86400;
function parsedDate(s){
 if(typeof s!=='string'||!/^\d{8}$/.test(s))throw new RangeError('expected YYYYMMDD');
 const date=new Date(Date.UTC(+s.slice(0,4),+s.slice(4,6)-1,+s.slice(6,8)));
 if(date.toISOString().slice(0,10).replaceAll('-','')!==s)throw new RangeError('invalid service date');
 return date;
}
const format=d=>d.toISOString().slice(0,10).replaceAll('-','');
export function activeTransitServices(data,date){
 const d=parsedDate(date),weekday=(d.getUTCDay()+6)%7,active=new Set();
 for(const [id,c] of Object.entries(data.calendars))if(c.start<=date&&date<=c.end&&c.weekdays[weekday])active.add(id);
 for(const [id,day,type] of data.exceptions)if(day===date){if(type===1)active.add(id);else if(type===2)active.delete(id);}
 return active;
}
function pointAlong(points,d){
 let remaining=d;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
  if(!length)continue;
  if(remaining<=length){const t=Math.max(0,remaining)/length;return {x:a[0]+t*dx,z:a[1]+t*dz,heading:Math.atan2(dx,dz)};}
  remaining-=length;
 }
 const a=points.at(-2),b=points.at(-1);return {x:b[0],z:b[1],heading:Math.atan2(b[0]-a[0],b[1]-a[1])};
}
function progress(stops,t){
 for(let i=0;i<stops.length;i++){
  const [d,arrival,departure]=stops[i];
  if(t<=departure)return {distance:d,dwell:t>=arrival};
  const next=stops[i+1];if(!next)break;
  if(t<next[1]){const duration=next[1]-departure,weight=duration>0?(t-departure)/duration:1;return {distance:d===null||next[0]===null?null:d+(next[0]-d)*weight,dwell:false};}
 }
 return {distance:stops.at(-1)[0],dwell:true};
}
function lowerBound(xs,target){let a=0,b=xs.length;while(a<b){const i=(a+b)>>>1;if(xs[i]<target)a=i+1;else b=i;}return a;}
export function scheduledTransit(data,date,timeOfDay,{routeNumbers=null}={}){
 const day=parsedDate(date);if(!Number.isFinite(timeOfDay)||timeOfDay<0||timeOfDay>=DAY)throw new RangeError('time of day must be 0..86399 seconds');
 const previous=new Date(day);previous.setUTCDate(previous.getUTCDate()-1);
 const dates=[[date,timeOfDay],[format(previous),timeOfDay+DAY]],out=[];
 const selected=routeNumbers?new Set(routeNumbers):null;
 for(const [serviceDate,now] of dates){const service=activeTransitServices(data,serviceDate);
  for(const p of data.patterns){const route=data.routes[p.route];if(!route||!service.has(p.service)||selected&&!selected.has(route.number))continue;
   const duration=p.stops.at(-1)[2];
   for(let i=lowerBound(p.starts,now-duration);i<p.starts.length&&p.starts[i]<=now;i++){
    const start=p.starts[i],t=now-start;if(t<0||t>=duration)continue;
    const sample=progress(p.stops,t),position=sample.distance===null?null:pointAlong(data.shapes[p.shape],sample.distance);
    out.push({route:route.number,type:route.type===1?'metro':'bus',serviceDate,direction:p.direction,shape:p.shape,dwell:sample.dwell,position});
   }
  }
 }
 return out;
}
// Runtime can use the small local snapshot without any third-party request.
export async function loadTransitSchedule(url='/atlanta-transit-v1/schedule-pilot.json.gz',fetcher=fetch){
 const result=await fetcher(url);if(!result.ok)throw new Error(`Transit schedule unavailable (${result.status})`);
 const bytes=new Uint8Array(await result.arrayBuffer()),gzip=bytes[0]===31&&bytes[1]===139;
 const stream=new Blob([bytes]).stream();const decoded=gzip?stream.pipeThrough(new DecompressionStream('gzip')):stream;
 const data=JSON.parse(await new Response(decoded).text());if(data.schema!==1||!data.routes||!data.patterns||!data.calendars||!data.shapes||!Array.isArray(data.exceptions))throw new Error('invalid transit schedule snapshot');return data;
}
