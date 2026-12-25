import {createAtlantaPlaceIndex,ATLANTA_SEARCH_CATEGORIES,atlantaSearchCategory} from './atlanta-place-search.js';
import {placeAtlantaRoadLabels,placeAtlantaMarkerLabels,groupAtlantaMapMarkers,describeAtlantaMarkerLabels,placeAtlantaMarkerKey} from './atlanta-map-labels.js';
import {decodeGeoTile} from './atlanta-tile-store.js';
import {manualRouteAction,requestAtlantaManualRoute,routeProgressAt} from './atlanta-manual-route.js';
const $=(root,s)=>root.querySelector(s);
const metres=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const niceDistance=m=>m<160?'<0.1 mi':(m/1609.344).toFixed(1)+' mi';
const address=p=>[p.address?.number,p.address?.street,p.address?.city].filter(Boolean).join(' ');
async function loadIndex(base,world){
 const manifest=await fetch(base+'/manifest.json').then(r=>{if(!r.ok)throw Error('Destination directory unavailable');return r.json();});
 if(manifest.schema!==1||manifest.catalogPath!=='places.json.gz'||manifest.dataLicense!=='ODbL-1.0'||manifest.sourceSha256!==world.sourceSha256||manifest.projection!==world.projection||JSON.stringify(manifest.originProjectedMetres)!==JSON.stringify(world.originProjectedMetres))throw Error('Unsupported destination directory');
 const raw=await fetch(base+'/places.json.gz').then(r=>{if(!r.ok)throw Error('Destination directory unavailable');return r.arrayBuffer();});
 const bytes=new Uint8Array(raw),compressed=bytes[0]===0x1f&&bytes[1]===0x8b;const sha=[...new Uint8Array(await crypto.subtle.digest('SHA-256',raw))].map(n=>n.toString(16).padStart(2,'0')).join('');
 // Some static servers transparently decode Content-Encoding: gzip;
 // verify the corresponding byte-level checksum in either case.
 if(sha!==(compressed?manifest.catalogSha256:manifest.catalogJsonSha256))throw Error('Destination directory integrity mismatch');
 return {index:createAtlantaPlaceIndex(await decodeGeoTile(raw)),manifest};
}
function mapPoint(pt){return Array.isArray(pt)&&pt.length===2&&pt.every(Number.isFinite)}
// HTMLDialogElement.close() removes `open` now but queues `close` later.
// Finish the current pause before dispatch returns so that a fresh driving
// press in the intervening task is not erased by the queued notification.
export function createAtlantaMapModalLifecycle(dialog,{onPause,onResume}){
 let paused=false;
 function finishClose(){if(!paused||dialog.open)return false;paused=false;onResume();return true;}
 function close(){if(dialog.open)dialog.close();return finishClose();}
 function cancel(e){e.preventDefault();close();}
 dialog.addEventListener('close',finishClose);dialog.addEventListener('cancel',cancel);
 return {
  open(){if(dialog.open)return false;finishClose();onPause();paused=true;dialog.showModal();return true;},
  close,
  isOpen(){// Also synchronize an externally/native-closed dialog before its next input/frame query.
   if(!dialog.open)finishClose();return dialog.open;
  },
  dispose(){close();dialog.removeEventListener('close',finishClose);dialog.removeEventListener('cancel',cancel);}
 };
}
export function mountAtlantaNavigation({store,paths,getFix,onPause,onResume,requestRoute=null}){
 const widget=document.querySelector('#atlanta-nav'),dialog=$(widget,'dialog'),button=$(widget,'.atl-nav-open'),canvas=$(widget,'.atl-nav-map'),input=$(widget,'input'),results=$(widget,'.atl-results'),detail=$(widget,'.atl-place-detail'),status=$(widget,'.atl-nav-status'),routeButton=$(widget,'.atl-directions'),categories=$(widget,'.atl-nav-categories');
 let active=null,lastGuide=0,index=null,manifest=null,selected=null,parkingSelection=null,roads=[],route=null,center=[0,0],scale=.26,mapOffsetX=0,loadedAt=null,generation=0,loading=null,fix=null,selectionGeneration=0;
 const modal=createAtlantaMapModalLifecycle(dialog,{onPause,onResume:()=>{generation++;selectionGeneration++;onResume();}});
 const ctx=canvas.getContext('2d');canvas.setAttribute('role','img');
 const markerLegend=document.createElement('div');markerLegend.className='atl-marker-legend';markerLegend.hidden=true;markerLegend.setAttribute('role','group');markerLegend.setAttribute('aria-label','Map marker key');$(widget,'.atl-nav-credit').before(markerLegend);
 let markerLegendKey='';
 function updateMarkerLegend(markers,hidden){
  const {description,fallback}=describeAtlantaMarkerLabels(markers,hidden,{hasDestination:!!selected,hasRoute:!!route});if(canvas.getAttribute('aria-label')!==description)canvas.setAttribute('aria-label',description);
  // A visible fallback key occupies a bounded map overlay, not the
  // scrolling destination sidebar or its primary Directions action.
  const show=fallback.length>0;
  const key=show?JSON.stringify(fallback):'';
  if(key===markerLegendKey)return;markerLegendKey=key;markerLegend.hidden=!show;markerLegend.replaceChildren();
  if(show)for(const m of fallback){const row=document.createElement('div'),dot=document.createElement('i'),label=document.createElement('span');dot.style.background=m.color;dot.setAttribute('aria-hidden','true');label.textContent=m.text;row.append(dot,label);markerLegend.append(row);}
 }
 const paint=(reason='')=>{
  if(!dialog.open)return;const b=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2),w=Math.round(b.width),h=Math.round(b.height);if(!w||!h)return;
  if(canvas.width!==w*dpr||canvas.height!==h*dpr){canvas.width=w*dpr;canvas.height=h*dpr}
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.fillStyle='#e9edf0';ctx.fillRect(0,0,w,h);
  const xy=p=>[(p[0]-center[0])*scale+w/2+mapOffsetX,(p[1]-center[1])*scale+(w<700?h*.69:h/2)];
  const line=(points,color,width)=>{if(!points?.length)return;ctx.beginPath();for(let i=0;i<points.length;i++){const [x,y]=xy(points[i]);i===0?ctx.moveTo(x,y):ctx.lineTo(x,y)}ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke()};
  // Batch all visible road paths by style; thousands of individual stroke
  // submissions can stall the canvas during route-overview rendering.
  const extent={minX:center[0]-w/(2*scale)-100,maxX:center[0]+w/(2*scale)+100,minZ:center[1]-h/scale-100,maxZ:center[1]+h/scale+100};
  const visible=r=>r.points?.some(p=>p[0]>=extent.minX&&p[0]<=extent.maxX&&p[1]>=extent.minZ&&p[1]<=extent.maxZ);
  const classified=roads.filter(visible),isMajor=r=>/^(motorway|trunk|primary|secondary)/.test(r.tags?.highway??'');
  const major=classified.filter(isMajor),local=classified.filter(r=>!isMajor(r));
  function network(rows,color,width){ctx.beginPath();for(const r of rows){for(let i=0;i<r.points.length;i++){const [x,y]=xy(r.points[i]);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}}ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();}
  network(local,'#c8cfd3',scale>.25?3.6:2.2);network(local,'#fafbfc',scale>.25?2.2:1.1);
  network(major,'#b5bdc6',scale>.25?7:4.8);network(major,'#fffefa',scale>.25?5.1:3);
  if(route?.points?.length)line(route.points,'#2682e6',6);
  const boxOf=el=>{const r=el.getBoundingClientRect();return {left:r.left-b.left-5,right:r.right-b.left+5,top:r.top-b.top-5,bottom:r.bottom-b.top+5};};
  const avoid=['.atl-nav-side','.atl-map-controls','.atl-nav-credit'].map(sel=>boxOf($(widget,sel)));
  avoid.push({left:w-110,right:w,top:h-52,bottom:h}); // scale bar
  const markers=[];
  const addMarker=(id,pt,color,ring,name,role)=>{if(mapPoint(pt))markers.push({id,point:xy(pt),color,ring,name,role});};
  if(selected)addMarker('destination',selected.point,'#e84c57',10,selected.name,'Destination');
  if(route?.approach?.point)addMarker('approach',route.approach.point,'#0b66c6',8,route.approach.source==='mapped-public-way'?'Road approach':'Street estimate',route.approach.source==='mapped-public-way'?'Mapped public-road approach':'Estimated public-road approach');
  if(fix)addMarker('you',fix.point,'#247fea',10,'You','Current simulated position');
  if(parkingSelection)addMarker('parking',parkingSelection.point,'#697989',8,'Parking candidate','Mapped parking candidate, not an entrance');
  ctx.font='600 12px -apple-system,BlinkMacSystemFont,sans-serif';ctx.textAlign='center';ctx.textBaseline='alphabetic';
  const layoutOptions={width:w,height:h,measure:s=>ctx.measureText(s).width,avoid};
  let markerLayout=placeAtlantaMarkerLabels(markers,layoutOptions);
  // Decide whether fallback is needed before reserving its own box. This
  // prevents a previously shown key from making itself permanently needed.
  updateMarkerLegend(markers,markerLayout.hidden);
  if(!markerLegend.hidden){
   const keyRect=markerLegend.getBoundingClientRect(),placement=placeAtlantaMarkerKey({width:w,height:h,keyWidth:keyRect.width,keyHeight:keyRect.height,avoid,markers,route:route?.points?.map(xy)??[]});
   // If the entire view is occupied, retain the accessible role text and
   // existing place/approach disclosures instead of obscuring the route.
   markerLegend.style.visibility=placement?'visible':'hidden';
   if(placement){
    markerLegend.style.left=placement.left+'px';markerLegend.style.top=placement.top+'px';markerLegend.style.bottom='auto';
    avoid.push(boxOf(markerLegend));
    markerLayout=placeAtlantaMarkerLabels(markers,layoutOptions);
   }
  }
  if(scale>.14){
   ctx.font='11px -apple-system,BlinkMacSystemFont,sans-serif';
   const priority=r=>/^(motorway|trunk)/.test(r.tags?.highway??'')?3:/^primary/.test(r.tags?.highway??'')?2:1;
   const candidates=major.filter(r=>r.points?.length>1&&(r.tags?.name||r.tags?.ref)).map(r=>({
    name:r.tags.name??r.tags.ref,priority:priority(r),
    positions:[.5,.25,.75].map(f=>xy(r.points[Math.round((r.points.length-1)*f)]))
   }));
   for(const l of placeAtlantaRoadLabels(candidates,{width:w,height:h,measure:s=>ctx.measureText(s).width,avoid:[...avoid,...markerLayout.avoid]})){
    ctx.lineWidth=3;ctx.strokeStyle='#eef1f2';ctx.strokeText(l.name,...l.point);ctx.fillStyle='#62707c';ctx.fillText(l.name,...l.point);
   }
  }
  // Colored leaders precede markers and text, and never shift the marker
  // centers. Exact coincidence retains every role in one split glyph.
  for(const l of markerLayout.labels){if(!l.leader)continue;line(l.leader,'#fff',3);line(l.leader,l.color,1.2);}
  for(const group of groupAtlantaMapMarkers(markers)){
   const [x,y]=group[0].point,ring=Math.max(...group.map(m=>m.ring));
   ctx.beginPath();ctx.arc(x,y,ring,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();
   group.forEach((m,i)=>{const a=-Math.PI/2+i*2*Math.PI/group.length,end=-Math.PI/2+(i+1)*2*Math.PI/group.length;ctx.beginPath();if(group.length>1)ctx.moveTo(x,y);ctx.arc(x,y,ring-3,a,end);ctx.closePath();ctx.fillStyle=m.color;ctx.fill();});
  }
  ctx.font='600 12px -apple-system,BlinkMacSystemFont,sans-serif';ctx.textAlign='center';
  for(const l of markerLayout.labels){ctx.fillStyle='#1f3445';ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.strokeText(l.name,...l.labelPoint);ctx.fillText(l.name,...l.labelPoint);}
  canvas.dataset.routeRendered=route?.points?.length?String(route.points.length):'';
  const barLength=scale*100;ctx.strokeStyle='#536471';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(w-20-barLength,h-25);ctx.lineTo(w-20,h-25);ctx.stroke();ctx.fillStyle='#425362';ctx.font='11px -apple-system,BlinkMacSystemFont,sans-serif';ctx.textAlign='right';ctx.fillText('100 m',w-20,h-34);
 };
 async function loadRoads(at){
  const id=++generation;loadedAt=at.slice();
  try{const d=await store.around(...at,Math.min(2150,Math.max(850,650/scale)));if(id!==generation||!dialog.open)return;roads=d.roads;paint();}
  catch(e){if(id===generation)status.textContent='Map area failed to load. Try again.';}
 }
 const recenter=(at,s=.27)=>{center=at.slice();scale=s;mapOffsetX=0;paint();void loadRoads(center);};
 function fitRoute(r){const values=[...r.points,selected.point],xs=values.map(p=>p[0]),zs=values.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs),b=canvas.getBoundingClientRect();center=[(minX+maxX)/2,(minZ+maxZ)/2];const side=b.width>700?$(widget,'.atl-nav-side').getBoundingClientRect().width+34:0;mapOffsetX=side/2;scale=Math.min(.6,Math.max(.045,Math.min(((b.width-side)*.82)/(Math.max(1,maxX-minX)+250),(b.height*.52)/(Math.max(1,maxZ-minZ)+250))));if(r.mapRoads?.length)roads=r.mapRoads;generation++;paint();}
 const readFix=()=>{try{const f=getFix();return f&&mapPoint(f.point)?f:null;}catch{return null;}};
 function updateRouteButton(currentFix=fix){
  const action=manualRouteAction(route,active,selected,parkingSelection,currentFix);
  routeButton.dataset.routeAction=action;
  routeButton.disabled=!requestRoute||!selected;
  routeButton.textContent=!requestRoute?'Directions coming soon':action==='recalculate'?'Recalculate route':action==='resume'?'Resume guidance':action==='start'?'Start guidance':parkingSelection?'Directions near parking':'Directions';
 }
 function parkingNote(x){
  return x.parkingAccess.label+' · public-street estimate only; entrance and availability not verified.';
 }
 function showDetail(p){
  selectionGeneration++;selected=p;parkingSelection=null;route=null;results.replaceChildren();categories.hidden=true;detail.hidden=false;$(detail,'h2').textContent=p.name;$(detail,'.atl-place-address').textContent=address(p)||p.category.replaceAll('_',' ');$(detail,'.atl-place-note').textContent='Mapped public destination · not a confirmed arrival point';
  const park=$(detail,'.atl-park-options');park.replaceChildren();
  const placeApproach=document.createElement('button');placeApproach.type='button';placeApproach.className='atl-park-option atl-place-approach';placeApproach.textContent='Use destination approach';placeApproach.hidden=true;
  placeApproach.addEventListener('click',()=>{selectionGeneration++;parkingSelection=null;route=null;placeApproach.hidden=true;$(detail,'.atl-place-note').textContent='Mapped public destination · not a confirmed arrival point';recenter(p.point,.42);updateRouteButton();});
  for(const x of index.parkingFor(p.id).slice(0,3)){
   const option=document.createElement('button');option.type='button';option.className='atl-park-option';const name=document.createElement('span'),access=document.createElement('small');
   name.textContent=(x.name||x.parking?.replaceAll('_',' ')||x.category.replaceAll('_',' '))+' · '+Math.round(x.distanceMetres)+' m';
   access.textContent=x.parkingAccess.label+(x.parkingAccess.routeAllowed?' · nearby street only':' · no parking route');option.append(name,access);
   option.disabled=!x.parkingAccess.routeAllowed;option.title=x.parkingAccess.routeAllowed?parkingNote(x):'Access unverified; use destination directions instead.';
   if(x.parkingAccess.routeAllowed)option.addEventListener('click',()=>{selectionGeneration++;parkingSelection=x;route=null;placeApproach.hidden=false;$(detail,'.atl-place-note').textContent=parkingNote(x);recenter(x.point,.45);updateRouteButton();});park.append(option);
  }
  park.append(placeApproach);
  updateRouteButton();recenter(p.point,.42);
 }
 function search(){
  selectionGeneration++;results.replaceChildren();detail.hidden=true;selected=null;parkingSelection=null;route=null;
  const q=input.value.trim();if(!index)return;
  if(!q){categories.hidden=false;status.textContent=manifest.places.toLocaleString()+' mapped destinations';paint();return;}
  categories.hidden=true;
  const entries=index.search(q,{near:fix?.point,limit:12});const category=atlantaSearchCategory(q);status.textContent=entries.length?(category?(fix?'Nearest mapped '+category.label.toLowerCase():'Mapped '+category.label.toLowerCase()):'Search results'):'No mapped match. Try a place name or mapped business address.';
  for(const row of entries){
   const el=document.createElement('button');el.type='button';el.className='atl-result';
   const main=document.createElement('span'),name=document.createElement('strong'),sub=document.createElement('span'),dist=document.createElement('span');name.textContent=row.name;sub.textContent=address(row)||row.category.replaceAll('_',' ');dist.className='atl-result-distance';dist.textContent=Number.isFinite(row.distanceMetres)?niceDistance(row.distanceMetres):'';main.append(name,sub);el.append(main,dist);el.addEventListener('click',()=>showDetail(row));results.append(el);
  }
  paint();
 }
 async function open(){
  if(!modal.open())return;selectionGeneration++;categories.hidden=true;fix=readFix();center=fix?.point.slice()??[0,0];mapOffsetX=0;input.value='';detail.hidden=true;results.replaceChildren();selected=null;parkingSelection=null;route=null;status.textContent='Loading Atlanta directory…';paint();void loadRoads(center);
  try{loading??=loadIndex(paths.places,store.manifest);const d=await loading;if(!dialog.open)return;index=d.index;manifest=d.manifest;if(active){showDetail(active.selected);parkingSelection=active.parking;route=active.route;if(parkingSelection){$(detail,'.atl-place-approach').hidden=false;$(detail,'.atl-place-note').textContent=parkingNote(parkingSelection);}status.textContent=manualRouteAction(route,active,selected,parkingSelection,fix)==='recalculate'?'Off route · Recalculate from your current position':'Active route · '+niceDistance(route.distanceM);updateRouteButton();fitRoute(route);}else search();}
  catch(e){loading=null;console.warn('Atlanta place directory failed',e);status.textContent='Place search unavailable in this build.';}
 }
 button.addEventListener('click',open);$(widget,'.atl-nav-close').addEventListener('click',modal.close);input.addEventListener('input',search);
 for(const category of ATLANTA_SEARCH_CATEGORIES){
  const el=document.createElement('button');el.type='button';el.className='atl-nav-category';el.textContent=category.label;
  el.addEventListener('click',()=>{input.value=category.query;search();});categories.append(el);
 }
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){const first=results.querySelector('button');if(first){e.preventDefault();first.click();routeButton.focus();}}});

 const guidance=$(widget,'.atl-guidance'),guideCanvas=$(guidance,'canvas'),guideCtx=guideCanvas.getContext('2d');
 function tick(now){if(!active||dialog.open||now-lastGuide<850)return;lastGuide=now;const f=readFix(),p=f?.point;if(!mapPoint(p))return;const r=active.route,m=routeProgressAt(r,p),off=!m||m.d>32,remaining=off?r.distanceM:Math.max(0,r.distanceM-m.progress);
   const e=!off?r.edges[m.index]:null;$(guidance,'.atl-guide-road').textContent=off?'Off route':remaining<12?'Road approach reached':e?.name||'Follow the mapped route';$(guidance,'.atl-guide-distance').textContent=off?'Open map to recalculate':remaining<12?'Parking availability not verified':niceDistance(remaining)+' to approach';
   const width=guideCanvas.clientWidth||170,height=guideCanvas.clientHeight||88,ratio=Math.min(devicePixelRatio||1,2);guideCanvas.width=width*ratio;guideCanvas.height=height*ratio;guideCtx.setTransform(ratio,0,0,ratio,0,0);guideCtx.fillStyle='#e9edf0';guideCtx.fillRect(0,0,width,height);const k=.22,xy=x=>[(x[0]-p[0])*k+width/2,(x[1]-p[1])*k+height/2];
   guideCtx.beginPath();for(const road of r.mapRoads??[]){if(!road.points?.some(x=>Math.hypot(x[0]-p[0],x[1]-p[1])<550))continue;for(let i=0;i<road.points.length;i++){const [x,y]=xy(road.points[i]);if(i===0)guideCtx.moveTo(x,y);else guideCtx.lineTo(x,y)}}guideCtx.strokeStyle='#fff';guideCtx.lineWidth=2.4;guideCtx.stroke();
   guideCtx.beginPath();for(let i=0;i<r.points.length;i++){const [x,y]=xy(r.points[i]);i===0?guideCtx.moveTo(x,y):guideCtx.lineTo(x,y)}guideCtx.strokeStyle='#2784e7';guideCtx.lineWidth=4;guideCtx.lineJoin='round';guideCtx.stroke();guideCtx.beginPath();guideCtx.arc(width/2,height/2,6,0,Math.PI*2);guideCtx.fillStyle='#fff';guideCtx.fill();guideCtx.beginPath();guideCtx.arc(width/2,height/2,4,0,Math.PI*2);guideCtx.fillStyle='#2784e7';guideCtx.fill();
 }
 $(guidance,'.atl-guide-cancel').addEventListener('click',()=>{active=null;route=null;guidance.hidden=true});
 routeButton.addEventListener('click',async()=>{
  if(!selected||!requestRoute||routeButton.disabled)return;
  const mode=routeButton.dataset.routeAction==='recalculate'?'recalculate':manualRouteAction(route,active,selected,parkingSelection,readFix());
  if(mode==='start'||mode==='resume'){active={route,selected,parking:parkingSelection};guidance.hidden=false;lastGuide=0;modal.close();tick(performance.now());return;}
  const current=selected,parking=parkingSelection,requestGeneration=++selectionGeneration,isCurrent=()=>requestGeneration===selectionGeneration&&current===selected&&parking===parkingSelection&&dialog.open;
  routeButton.disabled=true;routeButton.textContent=mode==='recalculate'?'Recalculating route…':'Calculating route…';
  const result=await requestAtlantaManualRoute({mode,active,selected:current,parking,getFix:readFix,requestRoute,isCurrent});
  if(!isCurrent()||result.status==='stale')return;
  fix=result.fix??fix;
  if(result.status!=='available'){
   const text={'position-uncertain':'Current position is uncertain. Try again on a clear street.','position-not-unambiguously-mapped':'Current position could not be matched to one public road. Try moving to a clear street.','public-approach-unavailable':'No uniquely mapped public-road approach for this place.','route-outside-bounds':'Destination is outside the currently supported routing distance.','no-bounded-public-route':'No verified public-road connection within this area.','parking-access-unverified':'Parking access is unverified. Use the destination approach.','route-request-failed':'Unable to calculate a verified route.'};
   status.textContent=(text[result.reason]??'No verified route available for this destination.')+(mode==='recalculate'?' Previous guidance retained.':'');
   updateRouteButton();paint();return;
  }
  route=result.route;active=result.active;status.textContent=niceDistance(route.distanceM)+' · '+(route.approach.source==='mapped-public-way'?'Mapped public-road approach':'Estimated public-road approach');$(detail,'.atl-place-note').textContent='Arrival point is a road approach, not a confirmed parking space.';fitRoute(route);updateRouteButton();
 });
 $(widget,'.atl-map-locate').addEventListener('click',()=>{if(fix)recenter(fix.point)});
 const zoom=amount=>{scale=Math.max(.065,Math.min(1.8,scale*amount));paint();if(scale<.25)void loadRoads(center)};
 $(widget,'.atl-map-in').addEventListener('click',()=>zoom(1.35));$(widget,'.atl-map-out').addEventListener('click',()=>zoom(1/1.35));
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.001))},{passive:false});
 let drag=null;canvas.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)});canvas.addEventListener('pointermove',e=>{if(!drag)return;center=[center[0]-(e.clientX-drag[0])/scale,center[1]-(e.clientY-drag[1])/scale];drag=[e.clientX,e.clientY];paint()});canvas.addEventListener('pointerup',()=>{drag=null;if(!loadedAt||metres(center,loadedAt)>240)void loadRoads(center)});
 const resize=new ResizeObserver(()=>paint());resize.observe(canvas);
 return {isOpen:modal.isOpen,tick,dispose(){resize.disconnect();modal.dispose();}};
}
