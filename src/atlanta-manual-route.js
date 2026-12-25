// Manual map guidance state only. No physics, vehicle pose, steering or
// controller imports. The caller supplies a fresh simulated GNSS reading.
const pointOK=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const same=(a,b)=>a===b||!!a&&!!b&&typeof a.id==='string'&&a.id===b.id;
export function routeProgressAt(route,p){
 if(!pointOK(p)||!Array.isArray(route?.edges))return null;let offset=0,best=null;
 for(const [i,e] of route.edges.entries()){
  if(!pointOK(e.start)||!pointOK(e.end))continue;
  const a=e.start,b=e.end,dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<.001)continue;
  const k=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(len*len))),d=Math.hypot(p[0]-a[0]-dx*k,p[1]-a[1]-dz*k);
  if(!best||d<best.d)best={d,index:i,progress:offset+k*len};offset+=len;
 }
 return best;
}
export function manualRouteAction(route,active,selected,parking,fix){
 if(!route)return 'calculate';
 if(active?.route!==route||!same(active.selected,selected)||!same(active.parking,parking))return 'start';
 const progress=routeProgressAt(route,fix?.point);
 return !progress||progress.d>32?'recalculate':'resume';
}
// No asynchronous callback may directly alter active guidance. Return a
// candidate state only when the original selection/generation is still
// current; failures and stale responses retain the prior active object.
export async function requestAtlantaManualRoute({mode,active,selected,parking,getFix,requestRoute,isCurrent}){
 const current=()=>typeof isCurrent==='function'&&isCurrent();
 if(!current())return {status:'stale',active};
 if(mode==='recalculate'&&(!active||!same(active.selected,selected)||!same(active.parking,parking)))return {status:'unavailable',reason:'route-selection-changed',active};
 let fix;
 try{fix=getFix();}catch{return {status:'unavailable',reason:'position-uncertain',active};}
 if(!pointOK(fix?.point)||!Number.isFinite(fix.x)||!Number.isFinite(fix.z))return {status:'unavailable',reason:'position-uncertain',active};
 try{
  const r=await requestRoute(fix,selected,parking);
  if(!current())return {status:'stale',active};
  if(r?.status!=='available'||!Array.isArray(r.polyline)||r.polyline.length<2||!r.polyline.every(pointOK)||!pointOK(r.approach?.point))return {status:'unavailable',reason:r?.reason??'no-bounded-public-route',active,fix};
  const route={...r,points:r.polyline};
  return {status:'available',route,active:mode==='recalculate'?{route,selected,parking}:active,fix};
 }catch{
  if(!current())return {status:'stale',active};
  return {status:'unavailable',reason:'route-request-failed',active,fix};
 }
}
