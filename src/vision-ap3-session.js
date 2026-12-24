// Browser-game navigation authority: consumes only coarse GNSS and sensor
// observations. A recommendation is never an actuator instruction.
import {observeNavigation} from './vision-ap3-route.js';
import {createNavigationIntent} from './vision-ap3-intent.js';
export function createNavigationSession(graph,{destination='downtown'}={}){
 let enabled=false,route=null,navigation={status:'unavailable'},suggestion=null,owned=null,state=null;
 const intent=createNavigationIntent();
 function reset(){enabled=false;route=null;navigation={status:'unavailable'};suggestion=null;owned=null;state=null;intent.reset();}
 function setDestination(value){if(!graph.segment(value))return false;enabled=false;route=null;navigation={status:'unavailable'};suggestion=null;state=null;intent.reset();destination=value;return true;}
 function setEnabled(next){enabled=!!next;if(!enabled){suggestion=null;intent.reset();}}
 function update(input){
  if(navigation.status!=='arrived'&&!navigation.arrived)navigation=observeNavigation(graph,input.fix,route,destination,input.time);
  if(navigation.route)route=navigation.route;
  if(navigation.status==='off-highway'||navigation.status==='arrived'){enabled=false;intent.reset();}
  const activeRoute=['available','rerouted'].includes(navigation.status);
  let cancelQueue=false;
  // Only cancel a queued request that this session created. Never tear down
  // the independent pilot in mid-crossing, or a driver's own turn signal.
  if(owned){
   if(!input.queueDirection&&!input.pilotActive)owned=null;
   else if(!input.pilotActive&&input.queueDirection===owned.direction&&(!enabled||!activeRoute||navigation.route.join('>')!==owned.routeKey||input.manualOverride||!input.assistActive)){cancelQueue=true;owned=null;}
   else if(input.queueDirection!==owned.direction&&!input.pilotActive)owned=null;
  }
  state={...input,enabled,navigation,navigationTime:input.fix?.time,laneChangeActive:!!input.queueDirection||!!input.pilotActive};
  suggestion=intent.update(state).suggestion;
  return {cancelQueue,enabled,navigation,destination,suggestion};
 }
 function confirm(id,input){
  const result=update(input);if(result.cancelQueue)return {...result,request:null};
  const issued=intent.confirm(id,state);suggestion=issued.suggestion;
  if(issued.request)owned={direction:issued.request.direction,routeKey:navigation.route.join('>')};
  return {...result,suggestion,request:issued.request};
 }
 function decline(id){suggestion=intent.decline(id).suggestion;}
 function relinquish(){owned=null;}
 return {reset,setDestination,setEnabled,update,confirm,decline,relinquish,get destination(){return destination},get enabled(){return enabled},get suggestion(){return suggestion},get navigation(){return navigation}};
}
