import patrolModel from './assets/packed-carla-police20-gsp.glb?url';

const KEY='swim.road-handoff.v2',maxJpegLength=640_000;
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let patrolWarm=false;
export function warmPatrolVehicle(){
 if(patrolWarm||navigator.connection?.saveData||/2g/.test(navigator.connection?.effectiveType||''))return;
 patrolWarm=true;
 if(performance.getEntriesByName(new URL(patrolModel,location.href).href).some(entry=>entry.responseEnd>0))return;
 // Only when Patrol is selected, and only its mandatory 1.4 MB hero model.
 // Reuse the browser response cache; don't decode or prefetch the rest of the fleet.
 void fetch(patrolModel,{cache:'force-cache',priority:'low'}).then(r=>{
  if(!r.ok)throw new Error('Patrol model unavailable');
  return r.arrayBuffer();
 }).catch(()=>{patrolWarm=false;});
}
export function holdRoadForNavigation(url,canvas,draw){
 if(reduced()||url.origin!==location.origin||url.pathname!==location.pathname||!canvas?.width||!canvas.height)return;
 try{
  // Render and read in the same turn: WebGL needn't retain its back buffer.
  draw();
  const thumb=document.createElement('canvas');
  // Keep close to the rendered native pixels instead of stretching a 640px
  // thumbnail across the road. Bound both pixel count and encoded storage.
  const scale=Math.min(1,1920/Math.max(canvas.width,canvas.height),Math.sqrt(2_100_000/(canvas.width*canvas.height)));
  thumb.width=Math.max(1,Math.round(canvas.width*scale));
  thumb.height=Math.max(1,Math.round(canvas.height*scale));
  const ctx=thumb.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(canvas,0,0,thumb.width,thumb.height);
  const color=(x,y)=>Array.from(ctx.getImageData(Math.floor((thumb.width-1)*x),Math.floor((thumb.height-1)*y),1,1).data).join(',');
  if(new Set([color(.50,.55),color(.26,.25),color(.65,.85),color(.90,.50)]).size<2)return;
  let jpg=thumb.toDataURL('image/jpeg',.86);
  if(jpg.length>maxJpegLength)jpg=thumb.toDataURL('image/jpeg',.74);
  if(!jpg.startsWith('data:image/jpeg;base64,')||jpg.length>maxJpegLength)return;
  sessionStorage.setItem(KEY,JSON.stringify({to:url.pathname+url.search,jpg,until:Date.now()+8_000}));
 }catch{
  // Storage can be disabled, or WebGL lost. The normal navigator and loader
  // still work without the continuity frame.
 }
}
export function finishRoadHandoff({failed=false}={}){
 const root=document.documentElement,frame=document.getElementById('road-handoff');
 if(!frame||!root.dataset.roadHandoff)return;
 delete root.dataset.roadHandoff;
 if(failed||reduced()){frame.remove();return;}
 frame.classList.add('leaving');
 frame.addEventListener('transitionend',()=>frame.remove(),{once:true});
 setTimeout(()=>frame.remove(),200);
}
