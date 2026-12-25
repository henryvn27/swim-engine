// A source-synthesized upper slice may share an *exact* directed façade
// edge with a lower sibling of the same retained flat parent. Keep the lower
// sibling's already-emitted illustrative window schedule on that shared
// vertical interval. Do not infer tier footprints, move walls or clip panes.
const winding=ring=>Math.sign(ring.slice(1).reduce((a,p,i)=>a+ring[i][0]*p[1]-p[0]*ring[i][1],0));
const samePoint=(a,b)=>a?.length===2&&b?.length===2&&a[0]===b[0]&&a[1]===b[1];
function edgeKey(entry,w,sign){
 const ring=entry.building.ring,a=ring[w.edge-1],b=ring[w.edge];if(!a||!b||samePoint(a,b)||!a.every(Number.isFinite)||!b.every(Number.isFinite))return null;
 return JSON.stringify([sign,a,b,w.profile]);
}
export function redundantStackWindows(entries){
 const groups=new Map(),removed=new Set();
 for(const entry of entries){
  const {building,base,minHeight,roofTop,style,windows}=entry,anchor=building.stackBaseRing,ring=building.ring;
  if(!anchor||!ring?.length||!samePoint(ring[0],ring.at(-1))||building.holes?.length||!windows?.length||!Number.isFinite(base)||!(minHeight>0&&roofTop>minHeight))continue;
  const sign=winding(ring);if(!sign)continue;
  // Actual shared object identifies one resolver-created parent, not merely
  // a matching footprint elsewhere. Material/class changes are ambiguous.
  if(!groups.has(anchor))groups.set(anchor,new Map());
  const group=groups.get(anchor),key=JSON.stringify([base,minHeight,style.type,style.material,style.wallColor]);
  if(!group.has(key))group.set(key,[]);group.get(key).push({...entry,sign});
 }
 for(const group of groups.values())for(const rows of group.values()){
  if(rows.length<2)continue;rows.sort((a,b)=>a.roofTop-b.roofTop);
  const owned=new Map();
  // Equal-top siblings do not establish precedence over one another.
  for(let i=0;i<rows.length;){
   let end=i+1;while(end<rows.length&&Math.abs(rows[end].roofTop-rows[i].roofTop)<1e-6)end++;
   const claims=[];
   for(let j=i;j<end;j++){
    const row=rows[j],lo=row.base+row.minHeight,hi=row.base+row.roofTop;
    for(const w of row.windows){
     const key=edgeKey(row,w,row.sign),bottom=w.y-w.height*.5,top=w.y+w.height*.5;
     if(!key||!Number.isFinite(bottom)||!Number.isFinite(top)||!(top>bottom)||bottom<lo-1e-6||top>hi+1e-6)continue;
     if(top<=(owned.get(key)??-Infinity)+1e-6)removed.add(w);
     else claims.push([key,hi]);
    }
   }
   for(const [key,hi]of claims)owned.set(key,Math.max(owned.get(key)??-Infinity,hi));
   i=end;
  }
 }
 return removed;
}
