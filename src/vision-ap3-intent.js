// 2018-style simulator navigation recommendations, not a steering controller.
// Only an explicit confirmation returns a one-time request to the existing
// independent sensor-gated lane-change queue. A recommendation never asserts
// that the adjacent lane is clear.
const routeKinds=new Set(['exit','interchange']);
const observed=s=>s==='observed'||s==='occupied';
const fresh=(t,now,max)=>Number.isFinite(t)&&t<=now&&now-t<=max;
function candidate(s){
 const now=s?.time,nav=s?.navigation;
 if(!Number.isFinite(now)||!s.enabled||!s.assistActive||s.manualOverride||s.laneChangeActive||!['available','rerouted'].includes(nav?.status)||!fresh(s.navigationTime,now,1)||!Array.isArray(nav.route)||!nav.route.length)return null;
 const m=nav.maneuver,routeKey=nav.route.join('>');
 // The map describes the intended turn. Adjacent-lane existence is an
 // actual camera observation; branch already reached can be supplied only
 // by observed approach geometry, never a simulator lane index.
 if(routeKinds.has(m?.kind)&&['right','left'].includes(m.side)&&Number.isFinite(m.distanceM)&&m.distanceM>=0&&m.distanceM<=600){
  if(s.routeSideReached)return null;
  return {key:'route:'+routeKey+':'+m.to+':'+m.side,direction:m.side,reason:'route',distanceM:m.distanceM,ready:observed(s.adjacent?.[m.side])};
 }
 const a=s.association,l=a?.lead;
 if(a?.status!=='tracked'||!fresh(a.time,now,.25)||!observed(s.adjacent?.left)||!Number.isFinite(s.egoSpeedMps)||!Number.isFinite(s.setSpeedMps)||!Number.isFinite(l?.rangeM)||!Number.isFinite(l.rangeRateMps))return null;
 if(s.setSpeedMps-s.egoSpeedMps<2||s.egoSpeedMps+l.rangeRateMps<=3||s.setSpeedMps-(s.egoSpeedMps+l.rangeRateMps)<3||l.rangeM<Math.max(12,s.egoSpeedMps*.6)||l.rangeM>85)return null;
 return {key:'passing:'+routeKey,direction:'left',reason:'passing',ready:true};
}
export function createNavigationIntent({confirmationSeconds=5,cooldownSeconds=8}={}){
 let pending=null,declined=null,blockedUntil=-Infinity,sequence=0,lastTime=-Infinity;
 function result(request=null){return {suggestion:pending?{id:pending.id,direction:pending.direction,reason:pending.reason,...(Number.isFinite(pending.distanceM)?{distanceM:pending.distanceM}:{}),expiresAt:pending.expiresAt,ready:pending.ready}:null,request};}
 function reset(){pending=null;declined=null;blockedUntil=-Infinity;lastTime=-Infinity;}
 function evaluate(s,allowProposal){
  const now=s?.time,c=candidate(s);
  if(!Number.isFinite(now)||now<lastTime){reset();return null;}
  lastTime=now;
  if(!c){pending=null;return null;}
  if(declined&&declined!==c.key)declined=null;
  if(pending&&(pending.key!==c.key||now>pending.expiresAt)){if(pending.key===c.key)blockedUntil=Math.max(blockedUntil,now+cooldownSeconds);pending=null;}
  // Keep a route request visible while the underlying fresh route is
  // unchanged. A fleeting paint observation disables confirmation rather
  // than removing the controls; it cannot authorize a lane change.
  if(pending){pending={...pending,distanceM:c.distanceM,ready:c.ready,...(c.reason==='route'?{expiresAt:now+confirmationSeconds}:{})};return c;}
  if(allowProposal&&c.ready&&declined!==c.key&&now>=blockedUntil)pending={...c,id:'nav-'+(++sequence),expiresAt:now+confirmationSeconds};
  return c;
 }
 function update(s){evaluate(s,true);return result();}
 function confirm(id,s){
  const c=evaluate(s,false);
  if(!c?.ready||!pending||pending.id!==id||pending.key!==c.key)return result();
  const request={id:pending.id,direction:pending.direction,reason:pending.reason};
  pending=null;blockedUntil=s.time+cooldownSeconds;
  return result(request);
 }
 function decline(id){if(pending?.id===id){declined=pending.key;pending=null;}return result();}
 return {update,confirm,decline,reset};
}
