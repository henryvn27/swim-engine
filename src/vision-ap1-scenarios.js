// Closed-course traffic demonstrations. The simulation configures actors;
// perception still consumes only camera and radar (never the scenario ID).
const SCENARIOS=Object.freeze({
 normal:{trafficMode:'normal',leadCourse:false,leadLane:2,leadMph:55,setMph:55},
 stopgo:{trafficMode:'stopgo',leadCourse:true,leadLane:2,leadMph:40,setMph:45},
 cutin:{trafficMode:'cutin',leadCourse:true,leadLane:3,leadMph:45,setMph:65},
 side:{trafficMode:'side',leadCourse:true,leadLane:3,leadMph:45,setMph:45},
 empty:{trafficMode:'empty',leadCourse:false,leadLane:2,leadMph:55,setMph:65}
});
export function scenarioSettings(id){return Object.hasOwn(SCENARIOS,id)?{...SCENARIOS[id]}:null;}
