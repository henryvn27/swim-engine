// Screen-space label collision checks; never alter map geometry or routes.
const intersects=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
export function placeAtlantaRoadLabels(candidates,{width,height,measure,avoid=[],limit=20}){
 const labels=[],occupied=[...avoid],seen=new Set();
 for(const road of [...candidates].sort((a,b)=>b.priority-a.priority)){
  if(!road.name||seen.has(road.name))continue;
  const half=measure(road.name)/2+5;
  for(const point of road.positions){
   const [x,y]=point,box={left:x-half,right:x+half,top:y-10,bottom:y+7};
   if(box.left<8||box.right>width-8||box.top<8||box.bottom>height-8||occupied.some(v=>intersects(v,box)))continue;
   labels.push({name:road.name,point,box});occupied.push(box);seen.add(road.name);break;
  }
  if(labels.length>=limit)break;
 }
 return labels;
}

const pointIn=(p,b)=>p[0]>=b.left&&p[0]<=b.right&&p[1]>=b.top&&p[1]<=b.bottom;
function segmentHitsBox(a,b,box){
 let lo=0,hi=1;
 for(const [i,min,max] of [[0,box.left,box.right],[1,box.top,box.bottom]]){
  const d=b[i]-a[i];if(Math.abs(d)<1e-9){if(a[i]<min||a[i]>max)return false;continue;}
  const u=(min-a[i])/d,v=(max-a[i])/d;lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));if(lo>hi)return false;
 }
 return true;
}

// Marker points are already projected to screen CSS pixels. Labels may move;
// marker anchors never do. A DOM legend identifies any label that cannot fit.
export function placeAtlantaMarkerLabels(markers,{width,height,measure,avoid=[]}){
 const visible=markers.filter(m=>m.point?.every(Number.isFinite)&&m.point[0]>=0&&m.point[0]<=width&&m.point[1]>=0&&m.point[1]<=height);
 const markerBoxes=visible.map(m=>({left:m.point[0]-m.ring-2,right:m.point[0]+m.ring+2,top:m.point[1]-m.ring-2,bottom:m.point[1]+m.ring+2}));
 const occupied=[...avoid,...markerBoxes],labels=[],hidden=[];
 for(const m of markers){
  if(!visible.includes(m)||avoid.some(b=>pointIn(m.point,b))){hidden.push(m);continue;}
  const [x,y]=m.point,r=m.ring+7,half=measure(m.name)/2+4;
  // The default overhead placement remains first. Alternatives change text
  // positions only; the colored leader identifies the original marker.
  const positions=[[x,y-r-4],[x+half+r,y],[x-half-r,y],[x,y+r+11],[x+half+r,y-r-4],[x-half-r,y-r-4],[x+half+r,y+r+11],[x-half-r,y+r+11],[x,y-r-23],[x,y+r+30]];
  let found=null;
  for(const [cx,baseline] of positions){
   const box={left:cx-half,right:cx+half,top:baseline-13,bottom:baseline+5};
   if(box.left<8||box.right>width-8||box.top<8||box.bottom>height-8||occupied.some(v=>intersects(v,box)))continue;
   const target=[Math.max(box.left,Math.min(box.right,x)),Math.max(box.top,Math.min(box.bottom,y))];
   const dx=target[0]-x,dy=target[1]-y,len=Math.hypot(dx,dy);
   const leader=len>m.ring+1?[[x+dx*m.ring/len,y+dy*m.ring/len],target]:null;
   if(leader){
    const lineAvoid=[...avoid,...labels.map(l=>l.box),...markerBoxes.filter((_,i)=>visible[i]!==m&&(visible[i].point[0]!==x||visible[i].point[1]!==y))];
    if(lineAvoid.some(b=>segmentHitsBox(...leader,b)))continue;
   }
   found={...m,labelPoint:[cx,baseline],box,leader};break;
  }
  if(found){labels.push(found);occupied.push(found.box);}else hidden.push(m);
 }
 return {labels,hidden,avoid:[...markerBoxes,...labels.map(l=>l.box)]};
}

// Only group truly coincident projected points. Nearby but distinct map
// anchors stay separate; a shared glyph may show multiple role colors.
export function groupAtlantaMapMarkers(markers){
 const groups=new Map();
 for(const marker of markers){const k=marker.point.join(',');if(!groups.has(k))groups.set(k,[]);groups.get(k).push(marker);}
 return [...groups.values()];
}

// The canvas's accessible name and visible fallback key share the same
// explicit role text. Color alone must never distinguish a POI from an
// estimated or mapped road approach.
export function describeAtlantaMarkerLabels(markers,hidden,{hasDestination=false,hasRoute=false}={}){
 const rows=markers.map(m=>({id:m.id,color:m.color,text:m.role+': '+m.name}));
 const fallback=hasDestination&&(hasRoute?hidden.length>0:hidden.some(m=>m.id!=='you'))?rows:[];
 return {description:'Atlanta street map'+(rows.length?'. Markers: '+rows.map(r=>r.text).join('; '):''),fallback};
}

// Put the fallback key in actual free screen space, not over a route line,
// marker, primary control or attribution. A compact grid of candidates is
// cheap (at most a few dozen for a normal modal) and deterministic.
export function placeAtlantaMarkerKey({width,height,keyWidth,keyHeight,avoid=[],markers=[],route=[]}){
 if(!(keyWidth>0&&keyHeight>0&&width>=keyWidth+24&&height>=keyHeight+24))return null;
 const xs=[12,width-keyWidth-12,(width-keyWidth)/2],bottom=height-keyHeight-38,ys=[];
 for(let y=bottom;y>=8;y-=16)ys.push(y);
 if(bottom>=8)ys.push(8);
 const dots=markers.map(m=>({left:m.point[0]-m.ring-4,right:m.point[0]+m.ring+4,top:m.point[1]-m.ring-4,bottom:m.point[1]+m.ring+4}));
 for(const y of ys)for(const x of xs){
  const box={left:x,right:x+keyWidth,top:y,bottom:y+keyHeight};
  if([...avoid,...dots].some(b=>intersects(b,box)))continue;
  const padded={left:x-5,right:x+keyWidth+5,top:y-5,bottom:y+keyHeight+5};
  let clear=true;for(let i=1;i<route.length;i++)if(segmentHitsBox(route[i-1],route[i],padded)){clear=false;break;}
  if(clear)return box;
 }
 return null;
}
