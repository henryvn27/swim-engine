// Reviewed finite North Avenue OSM continuity chain. This is the phase of
// the game's illustrative 3m paint/9m gap rhythm, NOT surveyed paint.
// Both complete source ways occur in the same replicated atlas tile (3,-5),
// including the full upstream way; no phase depends on visible strip extent.
const common={highway:'secondary',name:'North Avenue Northeast',lanes:'5','lanes:forward':'2','lanes:backward':'2','lanes:both_ways':'1',maxspeed:'35 mph'};
export const NORTH_DASH_REFERENCE=Object.freeze({
 upstream:Object.freeze({id:'630048363',tags:common,nodes:['2517027852','5421841871','8481817356','6696317441','69256295','10789854946','5421844560','5421844559','69256299','4307874006'],points:[[1489.75,-2498.76],[1503.25,-2498.88],[1509.48,-2499],[1511.78,-2499.04],[1575.31,-2500.17],[1620.33,-2500.65],[1646.04,-2500.93],[1664.99,-2501.14],[1703.57,-2501.56],[1739.15,-2501.85]]}),
 downstream:Object.freeze({id:'431571134',tags:{...common,surface:'asphalt'},nodes:['4307874006','13021533290','12060723053'],points:[[1739.15,-2501.85],[1759.28,-2502],[1793.82,-2502.29]]})
});
const sortedTags=tags=>Object.entries(tags??{}).sort((a,b)=>a[0].localeCompare(b[0]));
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const length=road=>road.points.slice(1).reduce((s,p,i)=>s+Math.hypot(p[0]-road.points[i][0],p[1]-road.points[i][1]),0);
const match=(r,ref)=>r&&String(r.id)===ref.id&&String(r.osmWay)===ref.id&&r.clipped===false&&r.category==='motor'&&Array.isArray(r.nodes)&&Array.isArray(r.points)&&equal(sortedTags(r.tags),sortedTags(ref.tags))&&equal(r.nodes.map(String),ref.nodes)&&equal(r.points,ref.points);
export function reviewedDashPhases(roads,controls=[]){
 const phases=new Map(),{upstream,downstream}=NORTH_DASH_REFERENCE,a=roads.find(r=>String(r.id)===upstream.id),b=roads.find(r=>String(r.id)===downstream.id);
 if(!match(a,upstream)||!match(b,downstream))return phases;
 // If the source split is newly a branch or control, it is no longer the
 // uninterrupted continuation we reviewed; preserve original behavior.
 const id=upstream.nodes.at(-1),p=upstream.points.at(-1);
 if(roads.filter(r=>r.nodes?.map(String).includes(id)).length!==2||controls.some(c=>c.connected!==false&&c.point&&Math.hypot(c.point[0]-p[0],c.point[1]-p[1])<12))return phases;
 phases.set(downstream.id,length(a)%12);
 return phases;
}
export function reviewedPieceDashPhase(piece,phases){
 const s=piece.spec;
 if(String(piece.roadId)!==NORTH_DASH_REFERENCE.downstream.id||String(piece.way)!==NORTH_DASH_REFERENCE.downstream.id||piece.highway!=='secondary'||piece.layer!==0||piece.structure||piece.tunnel||piece.junction||piece.laneLayout||!s||s.lanes!==5||s.forward!==2||s.backward!==2||s.shared!==1||s.oneWay!==0||s.width!==15.75||s.laneCountSource!=='osm'||s.widthSource!=='estimated'||piece.station<-.001||piece.station+piece.length>length(NORTH_DASH_REFERENCE.downstream)+.001)return 0;
 return phases.get(String(piece.roadId))??0;
}
