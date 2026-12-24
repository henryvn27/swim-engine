// A parking exercise is drivable by default. Only an explicitly active
// maneuver controls the car, and every deliberate manual input revokes it.
const terminal=new Set(['ready','complete','blocked','cancelled','not centered','no space']);
export function parkingAuthority({manual={},mode,direction=null,autoparkState='ready',hold=false}={}){
 const driver=['steer','throttle','brake','handbrake'].some(k=>Math.abs(manual[k]||0)>.035);
 if(driver)return{owner:'manual',driver:true};
 if(mode==='summon')return{owner:direction||hold?'summon':'manual',driver:false};
 return{owner:!terminal.has(autoparkState)||hold?'autopark':'manual',driver:false};
}

// The blinker indicates the observed parking space, not instantaneous
// steering direction (parallel parking countersteers). Controller authority
// and a confirmed plan are both required; all terminal states switch it off.
const signalStates=new Set(['positioning','reposition reverse','stopping','reverse turn','counterturn','perp align','centering','settling']);
export function parkingSignal(report,authorityState=report?.state){
 return signalStates.has(authorityState)&&['left','right'].includes(report?.plan?.direction)?report.plan.direction:null;
}
