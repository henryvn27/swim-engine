// Public ODbL place labels are navigation UI data only, never control truth.
export const normalizePlaceText=value=>String(value??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/['’]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const pointOK=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const distance=(a,b)=>pointOK(a)&&pointOK(b)?Math.hypot(a[0]-b[0],a[1]-b[1]):0;
// Exact everyday category phrases map to OSM types, not fuzzy words in
// company names. These are named public POIs; completeness is not implied.
export const ATLANTA_SEARCH_CATEGORIES=Object.freeze([
 {label:'Coffee',query:'coffee',aliases:['coffee','coffee shop','coffee shops','cafe','cafes'],types:['cafe']},
 {label:'Food',query:'restaurants',aliases:['food','restaurant','restaurants','fast food','food places'],types:['restaurant','fast_food','food_court']},
 {label:'Gas',query:'gas station',aliases:['gas','gas station','gas stations','fuel','fuel station','petrol station'],types:['fuel']},
 {label:'Charging',query:'ev charging',aliases:['charging','ev charging','charging station','charging stations','ev chargers'],types:['charging_station']},
 {label:'Groceries',query:'grocery store',aliases:['groceries','grocery','grocery store','grocery stores','supermarket','supermarkets'],types:['supermarket','greengrocer']},
 {label:'Pharmacy',query:'pharmacy',aliases:['pharmacy','pharmacies','drugstore','drugstores'],types:['pharmacy']},
]);
const categoryByQuery=new Map(ATLANTA_SEARCH_CATEGORIES.flatMap(c=>c.aliases.map(a=>[a,c])));
export function atlantaSearchCategory(raw){return categoryByQuery.get(normalizePlaceText(raw).replace(/\s+near me$/,''))??null;}
const addressText=x=>[x.address?.number,x.address?.street,x.address?.city,x.address?.postcode].filter(Boolean).join(' ');
// Public parking suggestions are conservative OSM evidence, not live
// availability/permission or verified entrances. Every motor-access tag is
// checked: a restrictive tag cannot be hidden by an earlier permissive tag.
export function parkingAccess(place,parking){
 const result=(visible,routeAllowed,classification,label)=>({visible,routeAllowed,classification,label});
 if(!parking||parking.kind!=='parking'||!/^([nwr])\d+$/.test(parking.id??'')||!pointOK(parking.point))return result(false,false,'invalid','Invalid parking record');
 const tags=[parking.access,parking.motorcar,parking.motor_vehicle,parking.vehicle].flatMap(v=>String(v??'').toLowerCase().split(/[;,]/).map(t=>t.trim()).filter(Boolean));
 const blocked=new Set(['no','private','permit','delivery','restricted','residents','staff','employee','employees','destination','emergency','official','military']);
 if(tags.some(t=>blocked.has(t))||/\b(?:loading dock|loading bay|delivery only)\b/i.test(parking.name??'')||['valet','loading','loading_dock','delivery','motorcycle','bicycle','disabled'].includes(parking.parking))return result(false,false,'restricted','Restricted parking');
 const linked=Array.isArray(place?.parkingLinks)&&place.parkingLinks.some(v=>v?.id===parking.id);
 if(tags.includes('customers')&&!linked)return result(false,false,'restricted','Unconfirmed customer-only parking');
 const publicTags=new Set(['yes','public','permissive','fee']);
 if(tags.some(t=>!publicTags.has(t)&&t!=='customers'))return result(true,false,'unknown','Access unverified');
 if(tags.includes('customers'))return result(true,true,'customers','Customers only · mapped association');
 if(tags.some(t=>publicTags.has(t)))return result(true,true,'public','Mapped public access');
 return result(true,false,'unknown','Access unverified');
}
export function createAtlantaPlaceIndex(catalog){
 if(catalog?.schema!==1||!Array.isArray(catalog.places)||!Array.isArray(catalog.parking))throw Error('Unsupported Atlanta places catalog');
 const ids=new Set();const checked=rows=>rows.filter(r=>{if(!r||!/^([nwr])\d+$/.test(r.id)||ids.has(r.id)||!pointOK(r.point)||!r.category||!r.kind)return false;ids.add(r.id);return true;});
 const places=checked(catalog.places).filter(r=>r.kind!=='parking'&&typeof r.name==='string'&&r.name.trim());
 const parking=checked(catalog.parking).filter(r=>r.kind==='parking');
 const byId=new Map([...places,...parking].map(r=>[r.id,r]));
 const records=places.map(r=>({r,name:normalizePlaceText(r.name),brand:normalizePlaceText(r.brand),address:normalizePlaceText(addressText(r)),category:normalizePlaceText([r.kind,r.category,r.cuisine].filter(Boolean).join(' '))}));
 function search(raw,{near=null,limit=12}={}){
  const q=normalizePlaceText(raw).replace(/\s+near me$/,''),tokens=q.split(' ').filter(Boolean);if(!tokens.length)return [];
  const cap=Math.max(1,Math.min(100,limit)),category=atlantaSearchCategory(q);
  if(category)return records.filter(x=>category.types.includes(x.r.category)).map(x=>({x,d:distance(near,x.r.point)})).sort((a,b)=>a.d-b.d||a.x.r.name.localeCompare(b.x.r.name)||a.x.r.id.localeCompare(b.x.r.id)).slice(0,cap).map(({x,d})=>({...x.r,distanceMetres:near?d:null}));
  const score=x=>{
   if(!tokens.every(w=>[x.name,x.brand,x.address,x.category].some(t=>t.includes(w))))return -1;
   return (x.name===q?140:x.name.startsWith(q)?105:x.name.includes(q)?85:0)+(!x.name.includes(q)&&x.brand===q?80:0)+(x.address.includes(q)?48:0)+(x.category.includes(q)?12:0)+tokens.reduce((s,w)=>s+(x.name.split(' ').some(t=>t.startsWith(w))?8:0),0);
  };
  return records.map(x=>({x,s:score(x),d:distance(near,x.r.point)})).filter(x=>x.s>=0).sort((a,b)=>(b.s-Math.min(45,b.d/350))-(a.s-Math.min(45,a.d/350))||a.d-b.d||a.x.r.name.localeCompare(b.x.r.name)||a.x.r.id.localeCompare(b.x.r.id)).slice(0,cap).map(({x,d})=>({...x.r, distanceMetres:near?d:null}));
 }
 function parkingFor(id,{maxDistance=250}={}){
  const p=byId.get(id);if(!p||p.kind==='parking')return [];
  const linked=new Set((p.parkingLinks??[]).map(v=>v.id));
  const priority={public:2,customers:1,unknown:0};
  return parking.map(x=>({...x,parkingAccess:parkingAccess(p,x),distanceMetres:distance(p.point,x.point),association:linked.has(x.id)?'osm_relation':'nearby_candidate'})).filter(x=>x.parkingAccess.visible&&(x.association==='osm_relation'||x.distanceMetres<=maxDistance)).sort((a,b)=>priority[b.parkingAccess.classification]-priority[a.parkingAccess.classification]||Number(b.association==='osm_relation')-Number(a.association==='osm_relation')||a.distanceMetres-b.distanceMetres||a.id.localeCompare(b.id));
 }
 return {search,parkingFor,byId,count:places.length,parkingCount:parking.length};
}
