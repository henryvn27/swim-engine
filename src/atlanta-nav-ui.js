import {createAtlantaPlaceIndex} from './atlanta-place-search.js';
import {decodeGeoTile} from './atlanta-tile-store.js';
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
export function mountAtlantaNavigation({store,paths,getFix,onPause,onResume,requestRoute=null}){
 const widget=document.querySelector('#atlanta-nav'),dialog=$(widget,'dialog'),button=$(widget,'.atl-nav-open'),canvas=$(widget,'canvas'),input=$(widget,'input'),results=$(widget,'.atl-results'),detail=$(widget,'.atl-place-detail'),status=$(widget,'.atl-nav-status'),routeButton=$(widget,'.atl-directions');
 let index=null,manifest=null,selected=null,parkingSelection=null,roads=[],route=null,center=[0,0],scale=.26,loadedAt=null,generation=0,loading=null,fix=null;
 const ctx=canvas.getContext('2d');
 const paint=(reason='')=>{
  if(!dialog.open)return;const b=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2),w=Math.round(b.width),h=Math.round(b.height);if(!w||!h)return;
  if(canvas.width!==w*dpr||canvas.height!==h*dpr){canvas.width=w*dpr;canvas.height=h*dpr}
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.fillStyle='#e9edf0';ctx.fillRect(0,0,w,h);
  const xy=p=>[(p[0]-center[0])*scale+w/2,(p[1]-center[1])*scale+(w<700?h*.69:h/2)];
  const line=(points,color,width)=>{if(!points?.length)return;ctx.beginPath();for(let i=0;i<points.length;i++){const [x,y]=xy(points[i]);i===0?ctx.moveTo(x,y):ctx.lineTo(x,y)}ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke()};
  const major=roads.filter(r=>/^(motorway|trunk|primary|secondary)/.test(r.tags?.highway??''));
  const local=roads.filter(r=>! /^(motorway|trunk|primary|secondary)/.test(r.tags?.highway??''));
  for(const r of local)line(r.points,'#c8cfd3',scale>.25?3.6:2.2);
  for(const r of local)line(r.points,'#fafbfc',scale>.25?2.2:1.1);
  for(const r of major)line(r.points,'#b5bdc6',scale>.25?7:4.8);
  for(const r of major)line(r.points,'#fffefa',scale>.25?5.1:3);
  if(route?.points?.length)line(route.points,'#2682e6',6);
  if(scale>.14){const seen=new Set();ctx.font='11px -apple-system,BlinkMacSystemFont,sans-serif';ctx.textAlign='center';for(const r of major){const name=r.tags?.name??r.tags?.ref;if(!name||seen.has(name)||!r.points?.length)continue;const p=xy(r.points[Math.floor(r.points.length/2)]);if(p[0]<15||p[0]>w-15||p[1]<15||p[1]>h-15)continue;seen.add(name);ctx.lineWidth=3;ctx.strokeStyle='#eef1f2';ctx.strokeText(name,...p);ctx.fillStyle='#62707c';ctx.fillText(name,...p);if(seen.size>20)break;}}
  const marker=(pt,color,ring,label)=>{if(!mapPoint(pt))return;const [x,y]=xy(pt);ctx.beginPath();ctx.arc(x,y,ring,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.beginPath();ctx.arc(x,y,ring-3,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();if(label){ctx.fillStyle='#1f3445';ctx.font='600 12px -apple-system,BlinkMacSystemFont,sans-serif';ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.strokeText(label,x,y-ring-8);ctx.fillText(label,x,y-ring-8);}};
  if(selected)marker(selected.point,'#e84c57',10,selected.name);
  if(parkingSelection)marker(parkingSelection.point,'#697989',8,'Parking candidate');
  if(fix)marker(fix.point,'#247fea',10,'You');
  const barLength=scale*100;ctx.strokeStyle='#536471';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(w-20-barLength,h-25);ctx.lineTo(w-20,h-25);ctx.stroke();ctx.fillStyle='#425362';ctx.font='11px -apple-system,BlinkMacSystemFont,sans-serif';ctx.textAlign='right';ctx.fillText('100 m',w-20,h-34);
 };
 async function loadRoads(at){
  const id=++generation;loadedAt=at.slice();
  try{const d=await store.around(...at,Math.min(2150,Math.max(850,650/scale)));if(id!==generation||!dialog.open)return;roads=d.roads;paint();}
  catch(e){if(id===generation)status.textContent='Map area failed to load. Try again.';}
 }
 const recenter=(at,s=.27)=>{center=at.slice();scale=s;paint();void loadRoads(center);};
 function showDetail(p){
  selected=p;parkingSelection=null;route=null;results.replaceChildren();detail.hidden=false;$(detail,'h2').textContent=p.name;$(detail,'.atl-place-address').textContent=address(p)||p.category.replaceAll('_',' ');$(detail,'.atl-place-note').textContent='Mapped public destination · not a confirmed arrival point';
  const park=$(detail,'.atl-park-options');park.replaceChildren();
  for(const x of index.parkingFor(p.id).slice(0,3)){
   const option=document.createElement('button');option.type='button';option.className='atl-park-option';option.textContent=(x.name||x.category.replaceAll('_',' '))+' · '+Math.round(x.distanceMetres)+' m';
   option.title=x.association==='osm_relation'?'Mapped association; verify access and availability':'Nearby map feature; not confirmed to serve this place';
   option.addEventListener('click',()=>{parkingSelection=x;route=null;$(detail,'.atl-place-note').textContent=option.title;recenter(x.point,.45);if(requestRoute)routeButton.disabled=false;});park.append(option);
  }
  routeButton.disabled=!requestRoute;routeButton.textContent=requestRoute?'Directions':'Directions coming soon';recenter(p.point,.42);
 }
 function search(){
  results.replaceChildren();detail.hidden=true;selected=null;parkingSelection=null;route=null;
  const q=input.value.trim();if(!index)return;
  if(!q){status.textContent=manifest.places.toLocaleString()+' mapped destinations';paint();return;}
  const entries=index.search(q,{near:fix?.point,limit:12});status.textContent=entries.length?'Search results':'No mapped match. Try a name or street.';
  for(const row of entries){
   const el=document.createElement('button');el.type='button';el.className='atl-result';
   const main=document.createElement('span'),name=document.createElement('strong'),sub=document.createElement('span'),dist=document.createElement('span');name.textContent=row.name;sub.textContent=address(row)||row.category.replaceAll('_',' ');dist.className='atl-result-distance';dist.textContent=Number.isFinite(row.distanceMetres)?niceDistance(row.distanceMetres):'';main.append(name,sub);el.append(main,dist);el.addEventListener('click',()=>showDetail(row));results.append(el);
  }
  paint();
 }
 async function open(){
  if(dialog.open)return;onPause();dialog.showModal();fix=getFix();if(!fix||!mapPoint(fix.point))fix=null;center=fix?.point.slice()??[0,0];input.value='';detail.hidden=true;results.replaceChildren();selected=null;parkingSelection=null;route=null;status.textContent='Loading Atlanta directory…';paint();void loadRoads(center);
  try{loading??=loadIndex(paths.places,store.manifest);const d=await loading;if(!dialog.open)return;index=d.index;manifest=d.manifest;search();}
  catch(e){loading=null;console.warn('Atlanta place directory failed',e);status.textContent='Place search unavailable in this build.';}
 }
 button.addEventListener('click',open);$(widget,'.atl-nav-close').addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>{generation++;onResume()});input.addEventListener('input',search);
 routeButton.addEventListener('click',async()=>{if(!selected||!requestRoute)return;const current=selected;routeButton.disabled=true;routeButton.textContent='Calculating…';try{const r=await requestRoute(fix,parkingSelection??selected);if(current!==selected||!dialog.open)return;if(!r?.points?.length){status.textContent='No verified route available for this destination.';return;}route=r;status.textContent='Mapped public-road approach';paint();}catch(e){status.textContent='Unable to calculate a verified route.';}finally{routeButton.disabled=false;routeButton.textContent='Directions';}});
 $(widget,'.atl-map-locate').addEventListener('click',()=>{if(fix)recenter(fix.point)});
 const zoom=amount=>{scale=Math.max(.065,Math.min(1.8,scale*amount));paint();if(scale<.25)void loadRoads(center)};
 $(widget,'.atl-map-in').addEventListener('click',()=>zoom(1.35));$(widget,'.atl-map-out').addEventListener('click',()=>zoom(1/1.35));
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.001))},{passive:false});
 let drag=null;canvas.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)});canvas.addEventListener('pointermove',e=>{if(!drag)return;center=[center[0]-(e.clientX-drag[0])/scale,center[1]-(e.clientY-drag[1])/scale];drag=[e.clientX,e.clientY];paint()});canvas.addEventListener('pointerup',()=>{drag=null;if(!loadedAt||metres(center,loadedAt)>240)void loadRoads(center)});
 const resize=new ResizeObserver(()=>paint());resize.observe(canvas);
 return {isOpen:()=>dialog.open,dispose(){resize.disconnect();if(dialog.open)dialog.close()}};
}
