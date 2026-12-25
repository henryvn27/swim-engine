// Source style and bounded visual facts, not imagery assets or surveyed paint.
// Original dated PBF tags were lost by the v2 control whitelist. Restore only
// these exact IDs until a coordinated data refresh; photo additions are
// independently visible from Fulton County's 2024 public orthophoto.
// Unknown style still uses the prior two-line illustrative model.
const reviewed={
 '3958109775':{point:[-72.20,-793.29],style:'ladder:paired',source:'osm-2026-12-23'},
 '3958109779':{point:[-79.78,-816.00],style:'ladder:paired',source:'osm-2026-12-23'},
 '12881952259':{point:[-63.59,-813.28],style:'ladder:paired',source:'osm-2026-12-23'},
 '7693935590':{point:[1453.32,-635.81],style:'ladder',source:'fulton-2024-orthophoto'},
 '7693935591':{point:[1445.51,-625.69],style:'ladder',source:'fulton-2024-orthophoto'},
 '7693935593':{point:[1454.23,-616.32],style:'ladder',source:'fulton-2024-orthophoto'},
 '7693935595':{point:[1460.17,-625.84],style:'ladder',source:'fulton-2024-orthophoto'},
 '6016270728':{point:[1809.33,-2766.94],style:'ladder',source:'fulton-2024-orthophoto'},
 // Both dated public aerials show paired rungs; archived OSM confirms
 // markings=yes. The more faded west Third crossing is intentionally absent.
 '9561221599':{point:[99.68,-2749.73],style:'ladder:paired',source:'fulton-2020-2024-orthophoto'},
 '9561221601':{point:[78.67,-2760.16],style:'ladder:paired',source:'fulton-2020-2024-orthophoto'},
};
const known=new Set(['lines','zebra','ladder','ladder:paired']);
export function crosswalkStyle(control){
 const tags=control?.tags??{};
 if(tags.highway!=='crossing'||tags.crossing==='no'||tags.crossing==='unmarked'||tags['crossing:markings']==='no')return null;
 const value=tags['crossing:markings'];
 if(known.has(value))return {kind:value,source:'osm-tag'};
 // A future explicit non-generic tag takes precedence over a stale reference,
 // even when we do not have that specific geometry family yet.
 if(!value||value==='yes'){
  const r=reviewed[String(control.id)],p=control.point;
  if(r&&p&&Math.hypot(p[0]-r.point[0],p[1]-r.point[1])<=1.0)return {kind:r.style,source:r.source};
 }
 if(tags.crossing==='zebra'&&(!value||value==='yes'))return {kind:'zebra',source:'osm-legacy-tag'};
 return {kind:'lines',source:'modeled-unspecified'};
}
// Bounded geometry in the existing road's normalized receiving width.
// Dimensions are visual estimates based on the observed 2024 patterns and
// GDOT's 8 ft crossing width guidance, not measured roadway reconstruction.
export function crosswalkBands(style,width){
 if(!style||!(width>.3))return [];
 const n=Math.max(1,Math.ceil(width/.45)),inside=.018,usable=.964;
 const cells=(filter=()=>true)=>Array.from({length:n},(_,i)=>i).filter(filter).map(i=>[inside+usable*i/n,inside+usable*(i+1)/n]);
 if(style.kind==='zebra')return [{lo:-.8,hi:.8,across:cells(i=>i%2===0),role:'rung'}];
 if(style.kind==='lines')return [-.75,.75].map(c=>({lo:c-.13,hi:c+.13,across:cells(),role:'border'}));
 const result=[-1.13,1.13].map(c=>({lo:c-.13,hi:c+.13,across:cells(),role:'border'}));
 const paired=style.kind==='ladder:paired',pitch=paired?1.55:1.05,half=paired?.095:.11,across=[];
 const length=width*usable,count=Math.max(1,Math.floor(length/pitch));
 // Center the repeated bar groups inside the two actual road edges; two
 // narrow rungs per group for ladder:paired, one for ladder. No corner paint
 // beyond the modeled curb. Do not fabricate diagonal/pedestrian scramble.
 for(let i=0;i<count;i++)for(const off of paired?[-.17,.17]:[0]){
  const c=width*.5+(i-(count-1)/2)*pitch+off,a=(c-half)/width,b=(c+half)/width;
  if(a>=inside&&b<=1-inside)across.push([a,b]);
 }
 if(across.length)result.push({lo:-1,hi:1,across,role:'rung'});
 return result;
}
export const crosswalkExclusionExtent=style=>style?.kind?.startsWith('ladder')?1.45:1.05;
