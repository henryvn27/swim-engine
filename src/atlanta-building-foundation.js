// Close each actually rendered ground-contact wall loop, including courtyard
// holes. No horizontal fill, no change to terrain, no claim about entrances.
export function buildingFoundationSegments(building,base,groundAt,{outerStep=3,holeStep=.9,embed=.035}={}){
 const out=[];
 for(const [ringIndex,ring] of [building.ring,...(building.holes??[])].entries()){
  const step=ringIndex===0?outerStep:holeStep;
  for(let i=0;i<ring.length;i++){
   const a=ring[i],b=ring[(i+1)%ring.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<1e-6)continue;
   const count=Math.max(1,Math.ceil(len/step)),at=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
   for(let j=0;j<count;j++){
    const p=at(j/count),q=at((j+1)/count),m=at((j+.5)/count),heights=[p,m,q].map(v=>groundAt(...v));
    if(!heights.every(Number.isFinite))continue;// never invent missing ground
    const lowest=Math.min(...heights);if(lowest>=base-.015)continue;
    out.push({a:p,b:q,top:base,bottom:Math.min(base,lowest-embed)});
   }
  }
 }
 return out;
}
export function buildingFoundationVertices(building,base,groundAt,options){
 return buildingFoundationSegments(building,base,groundAt,options).flatMap(({a,b,top,bottom})=>[a[0],top,a[1],a[0],bottom,a[1],b[0],top,b[1],b[0],top,b[1],a[0],bottom,a[1],b[0],bottom,b[1]]);
}
