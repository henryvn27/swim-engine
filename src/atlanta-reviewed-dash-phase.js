import {laneSpec} from './atlanta-world-geometry.js';
// Reviewed finite OSM continuity chains. This is the phase of
// the game's illustrative 3m paint/9m gap rhythm, NOT surveyed paint.
// For North Avenue both complete ways occur in replicated atlas tile (3,-5),
// including the full upstream way; no phase depends on visible strip extent.
const common={highway:'secondary',name:'North Avenue Northeast',lanes:'5','lanes:forward':'2','lanes:backward':'2','lanes:both_ways':'1',maxspeed:'35 mph'};
export const NORTH_DASH_REFERENCE=Object.freeze({
 upstream:Object.freeze({id:'630048363',tags:common,nodes:['2517027852','5421841871','8481817356','6696317441','69256295','10789854946','5421844560','5421844559','69256299','4307874006'],points:[[1489.75,-2498.76],[1503.25,-2498.88],[1509.48,-2499],[1511.78,-2499.04],[1575.31,-2500.17],[1620.33,-2500.65],[1646.04,-2500.93],[1664.99,-2501.14],[1703.57,-2501.56],[1739.15,-2501.85]]}),
 downstream:Object.freeze({id:'431571134',tags:{...common,surface:'asphalt'},nodes:['4307874006','13021533290','12060723053'],points:[[1739.15,-2501.85],[1759.28,-2502],[1793.82,-2502.29]]})
});
// Williams Street Northwest: existing branch at upstream anchor and
// existing signalized crossing at downstream anchor. Both full ways in
// replicated atlas tile (-1,-9); no unsurveyed crosswalk or width change.
const williamsTags={highway:'tertiary',name:'Williams Street Northwest',oneway:'yes',lanes:'3',maxspeed:'25 mph',surface:'asphalt'};
export const WILLIAMS_DASH_REFERENCE=Object.freeze({
 upstream:Object.freeze({id:'1428164321',tags:williamsTags,nodes:['10696536695','13129911694'],points:[[-333.34,-4081.34],[-332.39,-4122.17]]}),
 downstream:Object.freeze({id:'1428164322',tags:williamsTags,nodes:['13129911694','13320064395','13129051190'],points:[[-332.39,-4122.17],[-331.79,-4148.21],[-331.72,-4151.38]]})
});
const references=[NORTH_DASH_REFERENCE,WILLIAMS_DASH_REFERENCE];
const sortedTags=tags=>Object.entries(tags??{}).sort((a,b)=>a[0].localeCompare(b[0]));
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const length=road=>road.points.slice(1).reduce((s,p,i)=>s+Math.hypot(p[0]-road.points[i][0],p[1]-road.points[i][1]),0);
const match=(r,ref)=>r&&String(r.id)===ref.id&&String(r.osmWay)===ref.id&&r.clipped===false&&r.category==='motor'&&Array.isArray(r.nodes)&&Array.isArray(r.points)&&equal(sortedTags(r.tags),sortedTags(ref.tags))&&equal(r.nodes.map(String),ref.nodes)&&equal(r.points,ref.points);
export function reviewedDashPhases(roads,controls=[]){
 const phases=new Map();
 for(const {upstream,downstream} of references){
  const a=roads.find(r=>String(r.id)===upstream.id),b=roads.find(r=>String(r.id)===downstream.id);
  if(!match(a,upstream)||!match(b,downstream))continue;
  // If the source split is newly a branch or control, it is no longer the
  // uninterrupted continuation we reviewed; preserve original behavior.
  const id=upstream.nodes.at(-1),p=upstream.points.at(-1);
  if(roads.filter(r=>r.nodes?.map(String).includes(id)).length!==2||controls.some(c=>c.connected!==false&&c.point&&Math.hypot(c.point[0]-p[0],c.point[1]-p[1])<12))continue;
  phases.set(downstream.id,length(a)%12);
 }
 return phases;
}
export function reviewedPieceDashPhase(piece,phases){
 const id=String(piece.roadId),phase=phases.get(id);
 if(!phase)return 0;
 const ref=references.find(r=>r.downstream.id===id)?.downstream,s=piece.spec;
 if(!ref||String(piece.way)!==ref.id||piece.highway!==ref.tags.highway||piece.layer!==0||piece.structure||piece.tunnel||piece.junction||piece.laneLayout||!s||Object.entries(laneSpec(ref.tags)).some(([k,v])=>s[k]!==v)||!Number.isFinite(piece.station)||!Number.isFinite(piece.length)||piece.station<-.001||piece.station+piece.length>length(ref)+.001)return 0;
 return phase;
}
