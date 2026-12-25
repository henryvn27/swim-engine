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
