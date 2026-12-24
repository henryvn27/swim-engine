import {buildingHeight} from './atlanta-world-geometry.js';
import {roofProfile} from './atlanta-building-roof.js';
const hash=s=>{let h=2166136261;for(let c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0};
const palette={
 residential:['#beaa92','#d0c4ae','#9c6956','#f0ede5','#b2b8b3'],
 brick:['#a85f50','#975748','#bc7662','#a86e55'],
 office:['#7a909e','#91a5b0','#6c7d87','#b9bfc0'],
 retail:['#c0b6a7','#b3a697','#d4d0c6'],
 industrial:['#a5aaa8','#8b928f','#babdb8'],
 institutional:['#ad927a','#a46655','#d7c4ac','#b8b6af']
};
const colors={white:'#f1eee8',cream:'#e5ddc8',red:'#9f564c',brown:'#8b6451',grey:'#acb0af',gray:'#acb0af',beige:'#bfb29d',black:'#36393c',blue:'#738eaa',green:'#899b81',yellow:'#e3cf87'};
function colorTag(raw){return typeof raw==='string'&&/^#[\da-f]{6}$/i.test(raw)?raw:colors[String(raw??'').toLowerCase()]??null;}
export function buildingStyle(building){
 const t=building.tags??{}, kind=t.building??'yes',use=t['building:use']??kind;
 let h=buildingHeight(t);
 const ring=building.ring??[],area=Math.abs(ring.reduce((v,p,i)=>{const q=ring[(i+1)%ring.length];return v+p[0]*q[1]-q[0]*p[1]},0))/2;
 // Small unclassified footprints are approximations, not measured houses. Preserve all source heights and levels.
 if(h.source==='estimated'&&area>15&&area<320&&/^(yes|house|detached|residential|semidetached_house|terrace|bungalow)$/.test(use)){
  h={height:area<105||use==='bungalow'?4.6:6.6,source:'estimated'};
 }
 const residential=/house|residential|apartments|detached|terrace|semidetached/.test(use);
 const institutional=/school|university|college|public|civic|church|hospital|museum/.test(use);
 const industrial=/industrial|warehouse|garages?|parking|service|shed/.test(use);
 const retail=/retail|commercial|supermarket/.test(use);
 const office=use==='office'||h.height>32;
 const type=industrial?'industrial':office?'office':institutional?'institutional':residential?'residential':retail?'retail':'residential';
 const material=t['building:material'];
 const choices=material==='brick'?palette.brick:palette[type], col=colorTag(t['building:colour']??t['building:color']);
 const levelsRaw=Number(t['building:levels']),levels=Number.isFinite(levelsRaw)&&levelsRaw>=1?Math.floor(levelsRaw):Math.max(1,Math.round(h.height/(office?3.7:residential?3.0:3.5)));
 const explicitRoof=t['roof:shape'];
 const smallHome=(residential||kind==='yes'&&area>15&&area<320)&&levels<=2;
 return {height:h.height,heightSource:h.source,levels,levelsSource:levelsRaw>=1?'osm':'estimated',type,material:material??(office?'glass':residential?'mixed':institutional?'brick':'masonry'),materialSource:material?'osm':'estimated',wallColor:col??choices[hash(building.id)%choices.length],colorSource:col?'osm':'estimated',roofShape:explicitRoof??(smallHome?'gabled':'flat'),roofSource:explicitRoof?'osm':'estimated',roofColor:colorTag(t['roof:colour']??t['roof:color'])??'#53595c',glassColor:office?'#405a6c':'#35414b'};
}
// Original window planes along the actual footprint edges, limited to near LOD.
// Face planes inset from ends/corners, use outward winding and a small offset.
export function facadeWindows(building,{distance=0,limit=1400,style=buildingStyle(building),roof=null}={}){if(distance>260||style.type==='industrial')return [];
 const ring=building.ring;if(!ring?.length||ring.length<4)return [];
 let twice=0;for(let i=1;i<ring.length;i++)twice+=ring[i-1][0]*ring[i][1]-ring[i][0]*ring[i-1][1];
 const sign=twice>=0?1:-1, floorHeight=(roof??roofProfile(building,style)).eave/style.levels,windows=[];
 for(let i=1;i<ring.length;i++){
  const a=ring[i-1],b=ring[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);if(length<2.8)continue;
  const ux=dx/length,uz=dz/length,nx=sign*uz,nz=-sign*ux;
  const pitch=style.type==='office'?2.15:style.type==='retail'?3.6:2.9,count=Math.max(1,Math.floor((length-1.0)/pitch)),spacing=length/(count+1);
  const step=distance>130?2:1;
  for(let level=0;level<style.levels;level+=step)for(let k=1;k<=count;k++){
   if(windows.length>=limit)return windows;
   const w=Math.min(spacing*.74,style.type==='office'?1.7:1.35),h=Math.min(floorHeight*.67,style.type==='office'?2.25:1.5);
   windows.push({x:a[0]+ux*spacing*k+nx*.035,z:a[1]+uz*spacing*k+nz*.035,y:level*floorHeight+floorHeight*.55,width:w,height:h,yaw:Math.atan2(nx,nz),color:style.glassColor});
  }
 }
 return windows;
}
