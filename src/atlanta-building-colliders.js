import {groundContactVolume} from './atlanta-building-volumes.js';
// Static walls follow resolved ground-contact footprints only. Open canopies, multistory
// car parks, elevation-separated building parts and bridge structures are not
// treated as solid boxes; parking decks need their own mapped ramp geometry.
export function isSolidBuilding(b){
 const t=b.tags??{},kind=t.building??'yes';
 return groundContactVolume(b)&&!['roof','carport','parking','bridge','canopy','ruins'].includes(kind)&&t.parking!=='multi-storey'&&!['234941899','234941900'].includes(String(b.id));
}
export function buildingWallMesh(buildings,elev,cx,cz,radius){
 const vertices=[],indices=[];
 for(const b of buildings??[]){
  if(!isSolidBuilding(b)||!b.ring?.some(([x,z])=>Math.hypot(x-cx,z-cz)<radius))continue;
  const rings=[b.ring,...(b.holes??[])];
  for(const ring of rings)for(let i=1;i<ring.length;i++){
   const [ax,az]=ring[i-1],[bx,bz]=ring[i],ay=elev(ax,az)??0,by=elev(bx,bz)??0;
   if(Math.hypot(bx-ax,bz-az)<.08)continue;
   const off=vertices.length/3;
   vertices.push(ax,ay-.9,az,ax,ay+3.5,az,bx,by-.9,bz,bx,by+3.5,bz);
   indices.push(off,off+1,off+2,off+2,off+1,off+3);
  }
 }
 return {vertices:new Float32Array(vertices),indices:new Uint32Array(indices)};
}
