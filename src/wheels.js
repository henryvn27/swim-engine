import * as T from 'three';
// Original Porsche asset contains all wheels in common meshes. Separate the four
// spatially isolated wheel clusters and place each at its own true axle center.
export function rigWheels(hero){
 hero.updateMatrixWorld(true);let source=[];hero.traverse(o=>{if(o.isMesh&&(Array.isArray(o.material)?o.material:[o.material]).some(m=>/nightline-Rims_/i.test(m.name)))source.push(o)});
 const buckets=new Map();
 for(const m of source){let g=m.geometry.clone();g.applyMatrix4(m.matrixWorld);let pos=g.getAttribute('position'),nor=g.getAttribute('normal'),uv=g.getAttribute('uv'),idx=g.index, count=idx?idx.count:pos.count;
  for(let i=0;i<count;i+=3){let ids=[0,1,2].map(k=>idx?idx.getX(i+k):i+k);let x=ids.reduce((s,j)=>s+pos.getX(j),0)/3,z=ids.reduce((s,j)=>s+pos.getZ(j),0)/3;
   const quadrant=(x<0?'L':'R')+(z<0?'F':'B'),key=quadrant+'|'+m.material.uuid;let b=buckets.get(key);if(!b){b={quadrant,mat:m.material,p:[],n:[],uv:[]};buckets.set(key,b)}
   for(let j of ids){b.p.push(pos.getX(j),pos.getY(j),pos.getZ(j));b.n.push(nor.getX(j),nor.getY(j),nor.getZ(j));b.uv.push(uv?uv.getX(j):0,uv?uv.getY(j):0)}
  }g.dispose();
 }
 let wheels=new Map();
 for(const b of buckets.values()){let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));g.computeBoundingBox();let a=wheels.get(b.quadrant);if(!a){a={bounds:new T.Box3(),parts:[]};wheels.set(b.quadrant,a)}a.bounds.union(g.boundingBox);a.parts.push({mesh:new T.Mesh(g,b.mat),g});}
 if(wheels.size!==4)return [];
 for(const a of wheels.values()){let size=a.bounds.getSize(new T.Vector3()),c=a.bounds.getCenter(new T.Vector3());if(size.y>1.0||c.y>.60||Math.abs(c.x)<.45||Math.abs(c.z)<.65){console.warn('Rejected unsafe wheel cluster',c.toArray(),size.toArray());return [];}}
 for(const m of source)m.removeFromParent();
 const out=[];for(let [name,a] of wheels){const pivot=a.bounds.getCenter(new T.Vector3()),size=a.bounds.getSize(new T.Vector3()),g=new T.Group();g.position.copy(pivot);g.rotation.order='YXZ';
  for(const part of a.parts){part.g.translate(-pivot.x,-pivot.y,-pivot.z);g.add(part.mesh)}hero.add(g);out.push({wheel:g,front:name.endsWith('F'),radius:Math.max(.2,size.y/2),name})}
 return out;
}
