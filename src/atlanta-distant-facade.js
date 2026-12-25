import {Float32BufferAttribute} from 'three';
// Coarse, original visual estimate for tall, mapped occupied envelopes.
// No per-opening claim, extra geometry, building-part inference or roof detail.
export function distantFacadeSpec(b,style,envelope,distance){
 const t=b.tags??{},levels=Number(t['building:levels']);
 if(distance<=260||!Number.isInteger(levels)||levels<8||levels>90||style.levelsSource!=='osm'||!envelope.valid||!envelope.windows||envelope.shapedRoof||envelope.minHeight!==0||t['building:part']||b.visualBaseRing||b.stackBaseRing||b.holes?.length||!['office','retail','residential','institutional','hospitality'].includes(style.type))return null;
 const floor=envelope.roofTop/levels;if(floor<2.3||floor>5.5)return null;
 const curtain=style.type==='office'&&style.material==='glass';
 return {finish:curtain?'skyline-curtain':'skyline-punched',floor,pitch:curtain?2.4:style.type==='retail'?3.15:style.type==='institutional'?2.85:2.8};
}
// Same flat wall and underside triangles: fit whole repeated bays between
// each face's ends, align full floor cycles to the existing mapped envelope.
// Up/down-facing caps never sample a window; roofs retain their own material.
export function distantFacadeUV(geometry,base,spec){
 const p=geometry.attributes.position,n=geometry.attributes.normal,uv=new Float32Array(p.count*2),faces=new Map();
 for(let i=0;i<p.count;i++){
  const nx=n.getX(i),nz=n.getZ(i),l=Math.hypot(nx,nz);if(Math.abs(n.getY(i))>.01||l<.99)continue;
  const x=p.getX(i),z=p.getZ(i),u=(x*nz-z*nx)/l,key=[Math.round(nx*1e5),Math.round(nz*1e5),Math.round((x*nx+z*nz)*100)].join(':');
  if(!faces.has(key))faces.set(key,{lo:u,hi:u,points:[]});const f=faces.get(key);f.lo=Math.min(f.lo,u);f.hi=Math.max(f.hi,u);f.points.push([i,u]);
 }
 for(const f of faces.values()){
  const length=f.hi-f.lo;if(length<2.8)continue;
  const bays=Math.max(1,Math.round(length/spec.pitch));
  for(const [i,u] of f.points){uv[2*i]=(u-f.lo)/length*bays;uv[2*i+1]=(p.getY(i)-base)/spec.floor;}
 }
 geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));return geometry;
}
