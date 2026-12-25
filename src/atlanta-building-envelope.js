// Shared building visual envelope rules. Do not convert a roof-only OSM
// feature into a ground-to-roof solid, or invent missing supporting towers.
import {explicitHeight,coversGroundFootprint,groundContactVolume} from './atlanta-building-volumes.js';
import {buildingStyle} from './atlanta-building-style.js';
import {roofProfile} from './atlanta-building-roof.js';
const positive=v=>Number.isFinite(parseFloat(v))&&parseFloat(v)>0?parseFloat(v):null;
export const isRoofOnly=b=>['roof','carport','canopy'].includes(b.tags?.['building:part']??b.tags?.building);
export const buildingBaseHeight=(b,elev)=>{const a=(b.stackBaseRing??b.ring).map(v=>elev(...v)??0).sort((x,y)=>x-y);return a[Math.floor(a.length/2)]??0;};
function mappedMinHeight(t){const h=positive(t.min_height);if(h!=null)return h;const l=positive(t['building:min_level']);return l==null?0:l*3.3;}
export function buildingVerticalEnvelope(b,style,roof){
 const t=b.tags??{},roofOnly=isRoofOnly(b),rawMin=mappedMinHeight(t),sourceTop=explicitHeight(b);
 const elevatedRoof=roofOnly&&((sourceTop??0)>7||rawMin>6);
 // Low ordinary canopies retain visible modeled posts. A tall roof-only
 // volume must sit on a supported source body, not posts from street level.
 const openRoof=roofOnly&&!elevatedRoof;
 const roofTop=openRoof?(sourceTop??3.8):roof.eave;
 if(!(roofTop>.2)||rawMin>roofTop-.05)return {valid:false,roofOnly,elevatedRoof};
 const minHeight=roofOnly?(rawMin>0?rawMin:roofTop-.30):rawMin;
 // Flat roof-only tags with an enormous stated vertical interval conflict
 // with the cap interpretation. Do not turn ambiguous data into a tower.
 if(elevatedRoof&&roofTop-minHeight>3&&!roof.vertices.length)return {valid:false,roofOnly,elevatedRoof};
 return {valid:true,roofOnly,elevatedRoof,openRoof,roofTop,minHeight,
  supports:openRoof,windows:!roofOnly,foundation:!roofOnly&&minHeight<.1&&groundContactVolume(b),
  shapedRoof:!openRoof&&roof.vertices.length>0};
}
function boxesOverlap(a,b,margin=.1){const x=a.ring.map(p=>p[0]),z=a.ring.map(p=>p[1]),u=b.ring.map(p=>p[0]),v=b.ring.map(p=>p[1]);return Math.min(...x)<=Math.max(...u)+margin&&Math.max(...x)>=Math.min(...u)-margin&&Math.min(...z)<=Math.max(...v)+margin&&Math.max(...z)>=Math.min(...v)-margin;}
// A roof-only cap may be emitted only where independently modeled flat
// support reaches its underside. Geometry coverage is real source footprint,
// not centroid coincidence. If actual tower walls are not mapped, abstain.
export function elevatedRoofSupport(b,envelope,base,candidates,elev){
 if(!envelope.elevatedRoof)return {supported:true,ids:[]};
 const underside=base+envelope.minHeight,parts=[];
 for(const p of candidates){
  if(p===b||p.id===b.id||isRoofOnly(p)||!boxesOverlap(b,p))continue;
  const t=p.tags??{};if(Number(t.layer)<0||t.tunnel&&t.tunnel!=='no'||Number(t.layer)>0&&mappedMinHeight(t)===0)continue;
  const style=buildingStyle(p);if(style.heightSource==='estimated')continue;
  const roof=roofProfile(p,style);if(roof.vertices.length)continue;// ridge alone is not support across footprint
  const env=buildingVerticalEnvelope(p,style,roof);if(!env.valid)continue;
  const top=buildingBaseHeight(p,elev)+env.roofTop;
  // Small roof slab overlap is expected; reject gaps or penetration into
  // a taller unrelated solid instead of placing a decorative floating cap.
  if(top>=underside-1e-6&&top<=base+envelope.roofTop-.09)parts.push(p);
 }
 return {supported:coversGroundFootprint(b,parts,{tolerance:.10}),ids:parts.map(p=>p.id)};
}
