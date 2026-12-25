import {buildingHeight} from './atlanta-world-geometry.js';
import {roofProfile} from './atlanta-building-roof.js';
const hash=s=>{let h=2166136261;for(let c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0};
const palette={
 residential:['#beaa92','#d0c4ae','#9c6956','#f0ede5','#b2b8b3'],
 brick:['#a85f50','#975748','#bc7662','#a86e55'],
 office:['#7a909e','#91a5b0','#6c7d87','#b9bfc0'],
 retail:['#c0b6a7','#b3a697','#d4d0c6'],
 industrial:['#a5aaa8','#8b928f','#babdb8'],
 institutional:['#ad927a','#a46655','#d7c4ac','#b8b6af'],
 hospitality:['#b8aba0','#cdc7bb','#a78e7f','#c4c6bf'],
 parking:['#b5b3ab','#a3a59f','#c7c5bc'],
 concrete:['#b9bab4','#a6a9a5','#cbc8bd'],
 metal:['#9ca3a4','#b3baba','#8d979b'],
 wood:['#b0a08a','#b7a68c','#e0d5c1'],
 stone:['#c6bdac','#b5ab98','#d0ccbf']
};
const colors={white:'#f1eee8',cream:'#e5ddc8',red:'#9f564c',brown:'#8b6451',grey:'#acb0af',gray:'#acb0af',beige:'#bfb29d',black:'#36393c',blue:'#738eaa',green:'#899b81',yellow:'#e3cf87'};
function colorTag(raw){return typeof raw==='string'&&/^#[\da-f]{6}$/i.test(raw)?raw:colors[String(raw??'').toLowerCase()]??null;}
// Two public commercial envelopes independently confirmed in the exterior
// photographs/aerial in the 485 Edgewood brochure (see docs). This is not a
// near-POI or footprint-size inference, and makes no current tenant claim.
const observedFlatStorefronts=Object.freeze(['108693218','665458584']);
export function buildingStyle(building){
 const t=building.tags??{}, kind=t.building??'yes',use=t['building:use']??kind;
 let h=buildingHeight(t);
 if(Number.isFinite(building.resolvedBaseHeight)&&h.source==='estimated')h={height:building.resolvedBaseHeight,source:'estimated from mapped ground-contact part'};
 const ring=building.ring??[],area=Math.abs(ring.reduce((v,p,i)=>{const q=ring[(i+1)%ring.length];return v+p[0]*q[1]-q[0]*p[1]},0))/2;
 // Small unclassified footprints are approximations, not measured houses. Preserve all source heights and levels.
 if(h.source==='estimated'&&area>15&&area<320&&/^(yes|house|detached|residential|semidetached_house|terrace|bungalow)$/.test(use)){
  h={height:area<105||use==='bungalow'?4.6:6.6,source:'estimated'};
 }
 const residential=/house|residential|apartments|detached|terrace|semidetached|bungalow|dormitory/.test(use);
 const institutional=/school|university|college|public|civic|church|hospital|museum/.test(use);
 const parking=/parking|garages?/.test(use),industrial=/industrial|warehouse|service|shed|manufacture/.test(use),hospitality=/hotel|hostel|motel/.test(use);
 const retail=/retail|commercial|supermarket/.test(use);
 const office=use==='office'||kind==='yes'&&h.height>22;
 // Explicit mapped use wins over height-based fallback. A 25-storey
 // apartment is not a glass office simply because it is tall.
 const observedStorefront=kind==='yes'&&!t['building:use']&&!t['building:part']&&observedFlatStorefronts.includes(String(building.id));
 const type=observedStorefront?'retail':parking?'parking':industrial?'industrial':institutional?'institutional':residential?'residential':retail?'retail':hospitality?'hospitality':office?'office':'residential';
 const material=t['building:material'];
 const choices=palette[material==='masonry'?'stone':material]??palette[type], col=colorTag(t['building:colour']??t['building:color']);
 const levelsRaw=Number(t['building:levels']),levels=Number.isFinite(levelsRaw)&&levelsRaw>=1?Math.floor(levelsRaw):Math.max(1,Math.round(h.height/(type==='office'?3.7:type==='residential'||type==='hospitality'?3.0:3.5)));
 const explicitRoof=t['roof:shape'];
 const smallHome=(residential||kind==='yes'&&area>15&&area<320)&&type==='residential'&&levels<=2;
 const roofShape=explicitRoof??(observedStorefront?'flat':smallHome?'gabled':'flat'),roofChoices=smallHome?['#555553','#62605b','#61534d','#494e50']:['#626760','#6f716b','#5b6062','#72736b'];
 return {height:h.height,heightSource:h.source,levels,levelsSource:levelsRaw>=1?'osm':'estimated',type,...(observedStorefront?{typeSource:'observed public exterior'}:{}),material:material??(type==='office'&&h.height>32?'glass':type==='industrial'?'metal':type==='parking'?'concrete':type==='residential'?'mixed':type==='institutional'?'brick':'masonry'),materialSource:material?'osm':'estimated',wallColor:col??choices[hash(building.id)%choices.length],colorSource:col?'osm':'estimated',roofShape,roofSource:explicitRoof?'osm':observedStorefront?'observed public exterior':'estimated',roofColor:colorTag(t['roof:colour']??t['roof:color'])??roofChoices[hash(building.id+'roof')%roofChoices.length],glassColor:type==='office'?'#527180':'#465460'};
}
// Window bay geometry follows actual footprint edges. All style choices are
// deterministic visual estimates; no untagged business entrance is claimed.
// The budget is spread across every face and floor, never spent on the first
// facade (which formerly left the upper floors of large towers blank).
export function facadeWindows(building,{distance=0,limit=1400,style=buildingStyle(building),roof=null,lightingMetadata=false}={}){
 if(distance>260||!Number.isInteger(limit)||limit<1||/^(shed|roof|carport|canopy)$/.test(building.tags?.building??''))return [];
 const source=building.ring;if(!source?.length||source.length<3||!Number.isFinite(style.levels)||style.levels<1)return [];
 const ring=source[0][0]===source.at(-1)[0]&&source[0][1]===source.at(-1)[1]?source:[...source,source[0]];
 let twice=0;for(let i=1;i<ring.length;i++)twice+=ring[i-1][0]*ring[i][1]-ring[i][0]*ring[i-1][1];
 const sign=twice>=0?1:-1,eave=(roof??roofProfile(building,style)).eave,floorHeight=eave/style.levels;
 if(!(floorHeight>1.2))return [];
 const type=style.type,curtain=type==='office'&&style.material==='glass',industrial=type==='industrial',parking=type==='parking';
 const pitch=industrial?8:parking?5:curtain?2.4:type==='retail'?3.15:type==='institutional'?2.85:2.8;
 const faces=[];for(let i=1;i<ring.length;i++){
  const a=ring[i-1],b=ring[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);if(length<2.8)continue;
  const ux=dx/length,uz=dz/length;faces.push({i,a,length,ux,uz,nx:sign*uz,nz:-sign*ux,count:Math.max(1,Math.min(120,Math.floor((length-1.2)/pitch)))});
 }
 if(!faces.length)return [];
 const step=distance>130?2:1,maxRows=Math.min(80,Math.ceil(style.levels/step)),levels=industrial?[Math.max(0,Math.ceil(style.levels*.65)-1)]:Array.from({length:maxRows},(_,i)=>maxRows===1?0:Math.round(i*(style.levels-1)/(maxRows-1)));
 const total=faces.reduce((n,f)=>n+f.count,0)*levels.length,scale=Math.min(1,limit/Math.max(1,total)),windows=[];
 for(const f of faces){
  const count=Math.max(1,Math.floor(f.count*scale)),spacing=f.length/(count+1);
  for(const level of levels)for(let k=1;k<=count;k++){
   const profile=industrial?'clerestory':parking?'parking':type==='retail'&&level===0?'storefront':curtain?'curtain':type==='institutional'?'institutional':'punched';
   const [widthFactor,maxW,heightFactor,maxH,center]=profile==='storefront'?[.87,4.2,.77,4.4,.46]:profile==='curtain'?[.87,5.4,.83,3.6,.52]:profile==='parking'?[.88,4.5,.53,1.8,.60]:profile==='institutional'?[.74,2.0,.67,2.8,.56]:profile==='clerestory'?[.58,3.3,.22,1.1,.78]:[.67,type==='retail'?2.15:1.75,.65,2.2,.56];
   const w=Math.min(spacing*widthFactor,maxW),h=Math.min(floorHeight*heightFactor,maxH),y=industrial?Math.min(eave-h*.5-.08,eave*.78):Math.min(eave-h*.5-.08,level*floorHeight+floorHeight*center);
   if(y-h*.5<.05||w<=0||h<=0)continue;
   const variant=hash(building.id+':'+f.i+':'+level+':'+k)%4;
   windows.push({edge:f.i,x:f.a[0]+f.ux*spacing*k+f.nx*.045,z:f.a[1]+f.uz*spacing*k+f.nz*.045,y,width:w,height:h,yaw:Math.atan2(f.nx,f.nz),profile,color:style.glassColor,variant,...(lightingMetadata?{level,offset:spacing*k}:{})});
  }
 }
 return windows.length<=limit?windows:Array.from({length:limit},(_,i)=>windows[Math.min(windows.length-1,Math.floor((i+.5)*windows.length/limit))]);
}
