// Illustrative markings based on tagged lane counts/directions, not surveyed
// paint. Uses the exact rendered/physical road triangles instead of a second
// approximate road path. No input to perception depends on these metadata.
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
function segment(piece,f0,f1,c,half){
 const v=piece.vertices,l0=v.slice(0,3),r0=v.slice(3,6),l1=v.slice(6,9),r1=v.slice(15,18);
 const line=(f,c)=>{const sideA=lerp(l0,l1,f),sideB=lerp(r0,r1,f),p=lerp(sideA,sideB,c);p[1]+=.025;return p};
 const a=line(f0,c-half),b=line(f0,c+half),d=line(f1,c-half),e=line(f1,c+half);
 return [...a,...b,...d,...d,...b,...e];
}
export function roadMarkings(piece){
 const {spec,highway,length,station}=piece;
 if(!spec||length<=0||!highway||!(/^(motorway|trunk|primary|secondary|tertiary)/.test(highway)))return [];
 const marks=[], half=.07/spec.width;
 const add=(colour,centre,solid)=>{
  if(solid){marks.push({colour,vertices:segment(piece,0,1,centre,half)});return;}
  const period=12,paint=3,first=Math.floor(station/period)*period;
  for(let a=first;a<station+length;a+=period){const f0=Math.max(station,a),f1=Math.min(station+length,a+paint);if(f1>f0)marks.push({colour,vertices:segment(piece,(f0-station)/length,(f1-station)/length,centre,half)});}
 };
 if(spec.lanes>1){
  for(let n=1;n<spec.lanes;n++){
   // Left/right are defined in source way direction and US right-hand traffic.
   const opposing=spec.oneWay===0&&(n===spec.backward||spec.shared>0&&n===spec.backward+spec.shared);
   if(opposing){add('yellow',n/spec.lanes-.1/spec.width,true);add('yellow',n/spec.lanes+.1/spec.width,true)}
   else add('white',n/spec.lanes,false);
  }
 }
 if(/^(motorway|trunk)/.test(highway)){
  add(spec.oneWay===1?'yellow':'white',.15/spec.width,true);add(spec.oneWay===-1?'yellow':'white',1-.15/spec.width,true);
 }
 return marks;
}
