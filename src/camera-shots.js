export function arrivalBlend(state,{hood=false,rear=false,reduceMotion=false,enabled=true}={}){
 if(!enabled||hood||rear||reduceMotion||state.pursuit)return 0;
 if(state.state==='ready')return 1;
 if(state.state!=='running'||state.time>=1.2||state.z>38)return 0;
 const t=Math.max(0,Math.min(1,Math.max(state.time/1.2,(state.z||0)/36)));
 return 1-t*t*(3-2*t);
}
