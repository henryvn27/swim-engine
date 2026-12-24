// Schematic public road map. These screen coordinates are display-only;
// live position is derived from the same coarse GNSS fix as route intent.
import {routeFrom} from './vision-ap3-route.js';
const SVG='http://www.w3.org/2000/svg';
export const NAV_MAP_ROADS=Object.freeze({
 'connector-approach':[[58,224],[58,161]],
 'connector-through':[[58,161],[58,101]],
 'connector-north':[[58,101],[58,18]],
 'east-ramp':[[58,161],[91,148],[123,133],[153,119]],
 'east-freeway':[[153,119],[171,99],[171,56]],
 'east-through':[[171,56],[171,18]],
 'downtown-exit':[[171,56],[200,44],[240,34],[270,34]],
 downtown:[[270,34],[310,34]],
 'west-ramp':[[58,101],[83,85],[99,67]],
 'west-approach':[[99,67],[99,33],[121,18]],
 'downtown-west':[[121,18],[141,18]]
});
export const NAV_MAP_STARTS=Object.freeze([
 {id:'connector-start',label:'Connector south',segmentId:'connector-approach',progressM:0},
 {id:'connector-mid',label:'Connector northbound',segmentId:'connector-through',progressM:260},
 {id:'east-start',label:'East freeway',segmentId:'east-freeway',progressM:200}
]);
export const NAV_MAP_DESTINATIONS=Object.freeze([
 {id:'connector-through',label:'Connector',segmentId:'connector-through',progressM:0},
 {id:'east-through',label:'East freeway',segmentId:'east-through',progressM:0},
 {id:'downtown',label:'Downtown',segmentId:'downtown',progressM:0}
]);
export function mapPoint(graph,fix){
 const s=graph.segment(fix?.segmentId),p=NAV_MAP_ROADS[fix?.segmentId];if(!s||!p||!Number.isFinite(fix.progressM)||fix.progressM<0||fix.progressM>s.lengthM)return null;
 const ds=p.slice(1).map((v,i)=>Math.hypot(v[0]-p[i][0],v[1]-p[i][1]));let target=ds.reduce((a,b)=>a+b,0)*fix.progressM/s.lengthM;
 for(let i=0;i<ds.length;i++){if(target<=ds[i]||i===ds.length-1){const f=Math.min(1,target/ds[i]);return [p[i][0]+(p[i+1][0]-p[i][0])*f,p[i][1]+(p[i+1][1]-p[i][1])*f];}target-=ds[i];}return null;
}
export function mapDraft(graph,fix,startId,destination){
 const start=NAV_MAP_STARTS.find(v=>v.id===startId);
 if(startId&&!start||!NAV_MAP_DESTINATIONS.some(v=>v.id===destination))return {valid:false,route:null,start:null};
 const origin=start?.segmentId??fix?.segmentId;
 const route=origin?routeFrom(graph,origin,destination):null;
 return {start:start??null,route,valid:!start&&!origin||!!route&&(!start||route.length>1)};
}
// Distances use the published route graph, not screen pixels or car pose.
export function mapRouteDetails(graph,route,origin,destination){
 const d=NAV_MAP_DESTINATIONS.find(v=>v.id===destination);
 if(!d)return null;
 const last=graph.segment(route?.at(-1));
 const arrival=last&&(last.id===destination||last.arrivalFor===destination)?last.id:destination;
 const destinationPoint=mapPoint(graph,{segmentId:arrival,progressM:0});
 if(!Array.isArray(route)||!route.length||!origin||route[0]!==origin.segmentId||!Number.isFinite(origin.progressM))return {distanceM:null,maneuvers:null,arrivalSegment:arrival,destinationPoint};
 let distanceM=0,maneuvers=0;
 for(let i=0;i<route.length-1;i++){
  const seg=graph.segment(route[i]),edge=seg?.next.find(e=>e.to===route[i+1]);if(!seg||!edge)return {distanceM:null,maneuvers:null,arrivalSegment:arrival,destinationPoint};
  distanceM+=seg.lengthM-(i===0?origin.progressM:0);if(edge.kind!=='continue')maneuvers++;
 }
 return {distanceM:Math.max(0,distanceM),maneuvers,arrivalSegment:arrival,destinationPoint};
}
function svg(tag,attrs={},label){const n=document.createElementNS(SVG,tag);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,String(v));if(label)n.textContent=label;return n;}
const poly=points=>points.map(p=>p.join(',')).join(' ');
function roadLabel(x,y,text,attrs={}){return svg('text',{x,y,class:'nav-map-road-label',...attrs},text);}
function drawBase(root){
 root.replaceChildren();root.setAttribute('viewBox','0 0 332 240');root.setAttribute('preserveAspectRatio','xMidYMid meet');
 const roads=svg('g',{class:'nav-map-roads'}),route=svg('g',{class:'nav-map-route'}),labels=svg('g'),pins=svg('g'),location=svg('g',{class:'nav-map-location'});
 for(const points of Object.values(NAV_MAP_ROADS))roads.append(svg('polyline',{points:poly(points),class:'nav-map-road-outline'}));
 for(const [id,points] of Object.entries(NAV_MAP_ROADS)){const p=poly(points);roads.append(svg('polyline',{points:p,class:'nav-map-road'}));route.append(svg('polyline',{points:p,'data-road':id,class:'nav-map-route-line',visibility:'hidden'}));}
 labels.append(roadLabel(48,140,'CONNECTOR',{transform:'rotate(-90 48 140)'}),roadLabel(182,106,'EAST FREEWAY'),roadLabel(252,21,'Downtown'),roadLabel(75,59,'West exit'),roadLabel(100,10,'Downtown west'));
 root.append(roads,route,labels,pins,location);
 const dot=svg('g',{visibility:'hidden'});dot.append(svg('circle',{r:8,class:'nav-map-location-halo'}),svg('path',{d:'M0 -5.5 L4.5 4 L0 2.2 L-4.5 4 Z',class:'nav-map-location-arrow'}));location.append(dot);
 return {route,pins,location:dot};
}
function showRoute(graph,view,ids,origin){
 const active=new Set((ids??[]).slice(0,-1));
 for(const el of view.route.children){
  const id=el.dataset.road,pts=NAV_MAP_ROADS[id];
  let shown=pts;
  if(origin?.segmentId===id&&ids?.[0]===id){
   const start=mapPoint(graph,origin);
   if(start){let i=0;for(;i<pts.length-1;i++){const a=pts[i],b=pts[i+1];if(Math.abs(Math.hypot(start[0]-a[0],start[1]-a[1])+Math.hypot(start[0]-b[0],start[1]-b[1])-Math.hypot(a[0]-b[0],a[1]-b[1]))<.002)break;}shown=[start,...pts.slice(i+1)];}
  }
  el.setAttribute('points',poly(shown));el.setAttribute('visibility',active.has(id)?'visible':'hidden');
 }
}
function showLocation(view,point){view.location.setAttribute('visibility',point?'visible':'hidden');if(point)view.location.setAttribute('transform','translate('+point.join(' ')+')');}
function pin(view,point,label,kind,chosen,onClick,caption){
 if(!point)return;
 const g=svg('g',{transform:'translate('+point.join(' ')+')',class:'nav-map-pin '+kind+(chosen?' selected':'')});
 if(onClick){g.setAttribute('role','button');g.setAttribute('tabindex','0');g.setAttribute('aria-label',label);g.setAttribute('aria-pressed',String(chosen));g.append(svg('circle',{r:20,class:'nav-map-pin-hit'}));g.addEventListener('click',onClick);g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onClick();}});}
 g.append(svg('circle',{r:chosen?7:5,class:'nav-map-pin-body'}),svg('circle',{r:2,class:'nav-map-pin-center'}));if(caption)g.append(svg('text',{x:10,y:12,class:'nav-map-pin-caption'},caption));view.pins.append(g);
}
export function createNavigationMap(graph,{mini,dialog,onApply,onOpen}){
 const m=drawBase(mini),large=drawBase(dialog.querySelector('svg'));
 const startSelect=dialog.querySelector('#vision-nav-map-start'),endSelect=dialog.querySelector('#vision-nav-map-end'),status=dialog.querySelector('#vision-nav-map-summary'),apply=dialog.querySelector('#vision-nav-map-apply');
 let fix=null,route=null,destination='downtown',startId='',draftDestination=destination,mode='end';
 let lastMiniKey='',lastLargeKey='',lastPinsKey='',driving=false,navigationEnabled=false;
 const field=(id)=>dialog.querySelector(id);
 function updateMini(){
  const pt=mapPoint(graph,fix),key=String(pt)+':'+String(route)+':'+destination;
  if(key===lastMiniKey)return;lastMiniKey=key;
  showRoute(graph,m,route,fix);showLocation(m,pt);m.pins.replaceChildren();const d=NAV_MAP_DESTINATIONS.find(v=>v.id===destination);if(d)pin(m,mapRouteDetails(graph,route,fix,destination)?.destinationPoint,d.label,'end',true);
 }
 function chooseMode(v){mode=v;field('#vision-nav-map-mode-start').setAttribute('aria-pressed',String(mode==='start'));field('#vision-nav-map-mode-end').setAttribute('aria-pressed',String(mode==='end'));field('#vision-map-instruction').textContent=mode==='start'?'Choose a starting point':'Choose a destination';lastLargeKey='';updateLarge();}
 function updateLarge(){
  const d=mapDraft(graph,fix,startId,draftDestination),origin=d.start??fix,pt=mapPoint(graph,fix),details=mapRouteDetails(graph,d.route,origin,draftDestination);
  const key=[mode,startId,draftDestination,String(d.route),String(pt),navigationEnabled].join('|');if(key===lastLargeKey)return;lastLargeKey=key;
  showRoute(graph,large,d.route,d.start??fix);showLocation(large,pt);
  // GPS progress changes only the marker and route. Keep keyboard focus
  // on the actual selectable SVG element while the car moves.
  const pinsKey=[mode,startId,draftDestination,details?.arrivalSegment].join('|');
  if(pinsKey!==lastPinsKey){
   lastPinsKey=pinsKey;
   const focused=large.pins.contains(document.activeElement)?document.activeElement.getAttribute('aria-label'):null;
   large.pins.replaceChildren();
  if(mode==='start'){
   for(const v of NAV_MAP_STARTS)pin(large,mapPoint(graph,v),'Start: '+v.label,'start',startId===v.id,()=>{startId=v.id;startSelect.value=v.id;chooseMode('end');});
   const v=NAV_MAP_DESTINATIONS.find(v=>v.id===draftDestination);if(v)pin(large,details?.destinationPoint,v.label,'end',true,null,v.id==='downtown'?null:v.label);
  }else{
   for(const v of NAV_MAP_DESTINATIONS){const selected=draftDestination===v.id;pin(large,selected?details?.destinationPoint:mapPoint(graph,v),'Destination: '+v.label,'end',selected,()=>{draftDestination=v.id;endSelect.value=v.id;updateLarge();},selected&&v.id!=='downtown'?v.label:null);}
   if(d.start)pin(large,mapPoint(graph,d.start),d.start.label,'start',true,null,'Start');
  }
   if(focused){const replacement=[...large.pins.querySelectorAll('[role=button]')].find(n=>n.getAttribute('aria-label')===focused);(replacement??(mode==='start'?startSelect:endSelect)).focus({preventScroll:true});}
  }
  const distance=details?.distanceM,maneuvers=details?.maneuvers;
  status.textContent=!d.valid?'No forward route between these points':Number.isFinite(distance)?(distance/1609.344).toFixed(2)+' mi':'Route available';
  field('#vision-nav-map-via').textContent=d.valid&&Number.isFinite(maneuvers)?(maneuvers===1?'1 maneuver':maneuvers+' maneuvers')+(details.arrivalSegment==='downtown-west'?' · via West exit':d.route.includes('east-ramp')?' · via East freeway':''):'';
  apply.disabled=!d.valid;apply.textContent=startId?'Start new drive':driving&&!navigationEnabled?'Set route & navigate':'Set destination';
  field('#vision-nav-map-note').textContent=startId?'Starts a new drive with Autopilot off.':driving?'Lane changes require confirmation.':'Start Autopilot to navigate.';
 }
 function open(){if(dialog.open)return;driving=onOpen?.()===true;field('#vision-nav-map-drive-status').textContent=driving?'Autopilot active · close to drive':'Drive paused while map is open';startId='';draftDestination=destination;startSelect.value='';endSelect.value=destination;dialog.showModal();chooseMode('end');}
 function close(){if(dialog.open)dialog.close();}
 startSelect.onchange=()=>{startId=startSelect.value;chooseMode('end');};endSelect.onchange=()=>{draftDestination=endSelect.value;updateLarge();};
 field('#vision-nav-map-mode-start').onclick=()=>chooseMode('start');field('#vision-nav-map-mode-end').onclick=()=>chooseMode('end');
 field('#vision-nav-map-close').onclick=close;
 apply.onclick=()=>{const d=mapDraft(graph,fix,startId,draftDestination);if(!d.valid)return;close();onApply({startId:startId||null,destination:draftDestination,navigate:driving&&!navigationEnabled&&!startId});};
 dialog.addEventListener('keydown',e=>{if(['w','a','s','d'].includes(e.key.toLowerCase())&&!e.target.closest('select,input,textarea')){close();return;}e.stopPropagation();});dialog.addEventListener('click',e=>{if(e.target===dialog)close();});
 return {open,close,get holdDrive(){return dialog.open&&!driving;},update(state){fix=state.fix??null;route=state.route??null;destination=state.destination??destination;navigationEnabled=!!state.navigationEnabled;updateMini();if(dialog.open&&driving&&!state.assistActive)close();if(dialog.open)updateLarge();}};
}
