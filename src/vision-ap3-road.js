// AP3 navigation test environment: actual split road surface geometry.
// This belongs to the simulated WORLD (renderer/physics/virtual sensors),
// not the driver or route-intent policy. Lane markings remain visible paint.
import {DISTRICT_START,districtMapSegments,districtPavedBands,districtBoundarySegments} from './vision-ap3-district.js';
export const NAV_LANE=3.7;
export const NAV_EAST_WIDEN=Object.freeze({start:705,end:825});
export const NAV_JUNCTIONS=Object.freeze({
 interchange:Object.freeze({start:500,end:700,separationM:15}),
 exit:Object.freeze({start:1320,end:1510,separationM:15}),
 alternate:Object.freeze({start:1020,end:1250,separationM:8.5})
});
const unit=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const u=unit(x);return u*u*u*(10+u*(-15+6*u));};
const diverge=(z,j)=>j.separationM*smooth((z-j.start)/(j.end-j.start));
const shoulderBetween=gap=>Math.min(2.75,Math.max(.65,gap*.5-.35));
const T= NAV_LANE;
const mainLeft=-2.5*T,mainRight=2.5*T,splitMain=1.5*T;
export function navRoadGeometry(z){
 if(!Number.isFinite(z))throw Error('Invalid station');
 if(z>=DISTRICT_START)return {roads:districtPavedBands(z).map((r,i)=>({id:'district-band-'+i,...r,controlledAccess:false})),markings:[],barriers:[]};
 const a=NAV_JUNCTIONS.interchange,b=NAV_JUNCTIONS.exit,c=NAV_JUNCTIONS.alternate;
 const roads=[],markings=[],barriers=[];
 const add=(id,left,right,extra={})=>roads.push({id,left,right,...extra});
 const mark=(id,x,kind='dashed')=>markings.push({id,x,kind});
 const rail=(name,x)=>barriers.push({name,x});
 // A real freeway has usable paved shoulders. The outside barrier must
 // not be on the edge stripe, and branch interiors keep a narrow gore.
 const outsideShoulder=2.75;
 const mainEdge=z<a.start?mainRight:z<c.start?splitMain:.5*T;
 const mainGap=z<a.start?Infinity:z<c.start?diverge(z,a):diverge(z,c);
 const mainShoulder=shoulderBetween(mainGap);
 add('main',mainLeft,mainEdge,{rightShoulder:mainShoulder-.1});
 rail('main-left',mainLeft-.85);
 mark('main-left',mainLeft,'yellow');
 for(let i=1;i<5;i++){
  const x=mainLeft+i*T;
  if(x<mainEdge-1e-6)mark('main-divider-'+i,x);
 }
 mark('main-right',mainEdge,z>=a.start&&z<a.end||z>=c.start&&z<c.end?'solid':'white');
 if(z<a.start){rail('main-right',mainRight+outsideShoulder);return {roads,markings,barriers};}
 // A later, physically separate local-road approach serves the same downtown
 // district. It peels out of the remaining connector's right travel lane.
 // The road is an actual alternative, not a teleport after a missed exit.
 let alternativeRight=mainEdge;
 if(z>=c.start){
  const left=mainEdge+diverge(z,c);alternativeRight=left+T;
  const rightShoulder=shoulderBetween(splitMain+diverge(z,a)-alternativeRight);
  add('west-exit',left,alternativeRight,{controlledAccess:z<1600,rightShoulder:rightShoulder-.1});
  mark('west-exit-left',left,'solid');mark('west-exit-right',alternativeRight,'white');
  if(left-mainEdge>=2.6){rail('main-right',mainEdge+mainShoulder);rail('west-exit-left',left-.65);}
  rail('west-exit-right',alternativeRight+rightShoulder);
 }
 // One existing paint-defined lane peels right; smoothly gains a lane only
 // as the connecting road becomes its own freeway. No world teleport.
 const eastLeft=splitMain+diverge(z,a);
 const eastFullWidth=T*(1+smooth((z-NAV_EAST_WIDEN.start)/(NAV_EAST_WIDEN.end-NAV_EAST_WIDEN.start)));
 const eastEdge=z<b.start?eastLeft+eastFullWidth:eastLeft+T;
 add('east',eastLeft,eastEdge);
 mark('east-left',eastLeft,'solid');
 if(z>=NAV_EAST_WIDEN.start&&z<b.start){
  // Keep the continuing ramp boundary visible through the auxiliary lane
  // taper; the new shoulder edge emerges separately as the lane widens.
  mark('east-divider',eastLeft+T,eastFullWidth<1.5*T?'solid':'dashed');
  if(eastFullWidth>=1.22*T)mark('east-right',eastEdge,'solid');
 }else mark('east-right',eastEdge,'solid');
 if(eastLeft-alternativeRight>=2.6){
  if(z<c.start)rail('main-right',mainEdge+mainShoulder);rail('east-left',eastLeft-.65);
 }
 if(z<b.start){rail('east-right',eastEdge+outsideShoulder);return {roads,markings,barriers};}
 // East freeway's right lane is now its own actual exit pavement ribbon.
 const exitLeft=eastEdge+diverge(z,b),exitEdge=exitLeft+T;
 add('exit',exitLeft,exitEdge,{controlledAccess:z<b.end});
 mark('exit-left',exitLeft,'solid');mark('exit-right',exitEdge,'white');
 if(exitLeft-eastEdge>=2.6){rail('east-right',eastEdge+.65);rail('exit-left',exitLeft-.65);}
 rail('exit-right',exitEdge+outsideShoulder);
 return {roads,markings,barriers};
}
// Abstract navigation topology may be consumed by the route planner. It
// never contains world coordinates, markings, lane IDs, or control paths.
export function navMapSegments(){
 const a=NAV_JUNCTIONS.interchange,b=NAV_JUNCTIONS.exit,c=NAV_JUNCTIONS.alternate;
 return [
  {id:'connector-approach',lengthM:a.start,controlledAccess:true,next:[{to:'connector-through',kind:'continue'},{to:'east-ramp',kind:'interchange',side:'right'}]},
  {id:'connector-through',lengthM:c.start-a.start,controlledAccess:true,next:[{to:'connector-north',kind:'continue'},{to:'west-ramp',kind:'exit',side:'right'}]},
  {id:'connector-north',lengthM:DISTRICT_START-c.start,controlledAccess:true,next:[{to:'connector-local',kind:'continue'}]},
  {id:'west-ramp',lengthM:c.end-c.start,controlledAccess:true,next:[{to:'west-approach',kind:'continue'}]},
  {id:'west-approach',lengthM:1600-c.end,controlledAccess:true,next:[{to:'downtown-west',kind:'continue'}]},
  {id:'downtown-west',lengthM:DISTRICT_START-1600,controlledAccess:false,arrivalFor:'downtown',next:[{to:'local-west-south',kind:'continue'}]},
  {id:'east-ramp',lengthM:a.end-a.start,controlledAccess:true,next:[{to:'east-freeway',kind:'continue'}]},
  {id:'east-freeway',lengthM:b.start-a.end,controlledAccess:true,next:[{to:'east-through',kind:'continue'},{to:'downtown-exit',kind:'exit',side:'right'}]},
  {id:'east-through',lengthM:DISTRICT_START-b.start,controlledAccess:true,next:[{to:'east-through-local',kind:'continue'}]},
  {id:'downtown-exit',lengthM:b.end-b.start,controlledAccess:true,next:[{to:'downtown',kind:'continue'}]},
  {id:'downtown',lengthM:DISTRICT_START-b.end,controlledAccess:false,next:[{to:'local-east-south',kind:'continue'}]},
  ...districtMapSegments()
 ];
}

// The exact barrier segments are shared by renderer and Rapier, never by
// steering control. A gore barrier starts only after physical separation.
export function navRailSegments(from,to){
 if(!Number.isFinite(from)||!Number.isFinite(to)||to<=from)return [];
 const segments=[];
 const freewayEnd=Math.min(to,DISTRICT_START);
 for(let a=from;a<freewayEnd;a+=3){
  const b=Math.min(freewayEnd,a+3),start=navRoadGeometry(a+1e-5).barriers,end=navRoadGeometry(b-1e-5).barriers;
  for(const f of start){const r=end.find(v=>v.name===f.name);if(r)segments.push({name:f.name,from:a,to:b,x0:f.x,x1:r.x});}
 }
 return [...segments,...districtBoundarySegments(Math.max(from,DISTRICT_START),to)];
}

// Roadside lighting is shared scene geometry, not a perception input.
// Only mount a pole where there is a real clear verge beside the ribbon.
export function navigationLampSites(z){
 const {roads}=navRoadGeometry(z);
 return roads.flatMap((road,i)=>{
  const next=roads[i+1],shoulder=road.rightShoulder??(next?.left>road.right+5?2.6:.68);
  const pole=road.right+shoulder+.55;
  if(next&&pole>next.left-.8)return [];
  return [{road:road.id,poleX:pole,lightX:pole-2.9,poolX:(road.left+road.right)*.5,poolWidth:Math.min(30,road.right-road.left+9),z}];
 });
}
