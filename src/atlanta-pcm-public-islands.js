// Original bounded visual reconstruction, independently traced from the
// 2024 public Fulton County orthophoto (1110 x 1020; 3px/m). No occupancy,
// private access, new road graph, or current planting inventory inferred.
const world=([x,y])=>[1822.9895191483+x/3,-2813.6398837077+y/3];
const traces=[
 [[463,794],[466,792],[474,794],[476,800],[475,862],[473,872],[466,872],[463,868]],
 [[495,791],[498,788],[503,789],[508,794],[508,862],[506,872],[496,873],[494,868]],
 [[527,797],[531,793],[535,795],[537,801],[536,863],[535,873],[526,872],[525,869]],
];
export const PCM_PLANTED_BEDS=Object.freeze(traces.map(r=>Object.freeze(r.map(p=>Object.freeze(world(p))))));
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],add=(a,b)=>[a[0]+b[0],a[1]+b[1]],mul=(a,n)=>[a[0]*n,a[1]*n];
const unit=v=>mul(v,1/Math.hypot(...v));
// Convex traced rings; mitered inset retains the rounded/beveled source
// corners. Nominal curb width and height are modeled, not survey data.
export function insetPcmBed(ring,d=.14){
 const sign=Math.sign(ring.reduce((s,p,i)=>s+cross(p,ring[(i+1)%ring.length]),0)),n=v=>mul([-v[1],v[0]],sign*d);
 return ring.map((p,i)=>{
  const a=unit(sub(p,ring[(i+ring.length-1)%ring.length])),b=unit(sub(ring[(i+1)%ring.length],p)),u=n(a),v=n(b),den=cross(a,b);
  return Math.abs(den)<1e-7?add(p,u):add(add(p,u),mul(a,cross(sub(v,u),b)/den));
 });
}
// Visible paved connections immediately north/south of the three beds,
// traced independently; the existing mapped pathway and asphalt win.
export const PCM_BED_TIP_PAVING=Object.freeze([
 {material:'asphalt',ring:[[455,779],[544,782],[542,795],[455,795]].map(world)},
 {material:'concrete',ring:[[454,870],[543,872],[545,885],[454,885]].map(world)}
]);
// Two small visible teardrop-shaped mulched islands in the public oval lot.
// Shape includes only exterior ground, not parking/access/occupancy data.
export const PCM_OVAL_BEDS=Object.freeze([
 [[576,781],[582,778],[590,778],[592,782],[590,788],[593,794],[599,795],[598,801],[592,810],[583,810],[577,805],[573,797],[574,788]],
 [[682,784],[689,783],[696,786],[701,792],[702,801],[700,808],[695,815],[689,816],[684,811],[686,802],[682,796],[679,790]]
].map(r=>Object.freeze(r.map(world))));
// Approximate masses picked at distinct dark/green patches in the 2024
// overhead. Not a current plant inventory or species claim; sizes vary
// modestly as a visual abstraction and are never used for driving logic.
export const PCM_VISIBLE_SHRUBS=Object.freeze([
 [469,801,3.3],[469,813,3.5],[469,826,3.4],[469,837,3.4],[469,850,3.2],[469,863,3.1],
 [501,798,4.2],[501,809,3.7],[501,820,3.6],[501,833,3.5],[501,845,3.5],[501,856,3.4],[501,866,3.1],
 [531,804,3.1],[531,815,3.3],[531,827,3.5],[531,840,3.4],[531,852,3.5],[531,864,3.3],
 [582,788,2.5],[580,799,2.1],[589,802,2.0],[692,793,2.5],[695,802,2.2],[691,810,1.9],
].map(([x,y,r])=>({point:world([x,y]),radius:r/3})));

// Public upper terrace: 2024 orthophoto provides horizontal geometry;
// owner 2015, Gomez 2020 and Crabapple 2023 photos confirm lawn separated
// by pale concrete strips, some with low exposed faces. The model uses
// broad measured class-2 slope and a nominal low concrete rise, not stairs.
export const PCM_WEST_TERRACE_BANDS=Object.freeze([
 ['concrete',[[396,777],[455,779],[455,791],[397,790]]],
 ['lawn',[[397,790],[455,791],[455,799],[398,798]]],
 ['concrete',[[398,798],[455,799],[455,805],[398,804]]],
 ['lawn',[[398,804],[455,805],[455,812],[398,811]]],
 ['concrete',[[398,811],[455,812],[454,818],[398,817]]],
 ['lawn',[[398,817],[454,818],[454,824],[398,823]]],
 ['concrete',[[398,823],[454,824],[454,829],[398,828]]],
].map(([material,ring],i)=>Object.freeze({material,rise:material==='concrete'&&i>0?.10:0,ring:ring.map(world)})));
// Small visible light-paved corner ties adjoining the mapped west/east
// sidewalk mouths; not an automatic sidewalk or expanded road.
export const PCM_MOUTH_TIES=Object.freeze([
 {material:'concrete',ring:[[448,870],[464,869],[464,886],[448,887]].map(world)},
 {material:'concrete',ring:[[539,870],[549,871],[550,886],[539,886]].map(world)},
 {material:'concrete',ring:[[449,777],[462,778],[463,795],[450,795]].map(world)}
]);

// 2024 Fulton aerial at the same terrace: a dense planted fore-edge
// and a pale lower apron before the distinct mapped service roadway.
// Two 2020 obliques confirm the green mass; no exact wall/plant inventory.
export const PCM_WEST_FORE_EDGE=Object.freeze([
 {material:'hedge',ring:[[398,829],[454,830],[454,836],[398,835]].map(world)},
 {material:'lowerConcrete',ring:[[397,845],[453,845],[453,855],[397,855]].map(world)}
]);

// The same 2024 orthophoto's vegetated band between the traced hedge
// and lower pale apron. Its two shared edges remain exactly coincident.
export const PCM_WEST_SLOPE_RING=Object.freeze([
 ...[PCM_WEST_FORE_EDGE[0].ring[3],PCM_WEST_FORE_EDGE[0].ring[2]],
 ...[PCM_WEST_FORE_EDGE[1].ring[1],PCM_WEST_FORE_EDGE[1].ring[0]]
]);
