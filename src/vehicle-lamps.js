import * as T from 'three';
// The source Porsche combines the front and rear lens surfaces in one red
// material. Partition the actual triangles by their position in vehicle space.
export function splitHeroLamps(mesh, rearMaterial, frontMaterial, brakeOnlyMaterial=null){
 const geometry=mesh.geometry,position=geometry.getAttribute('position');
 if(!position)return null;
 const index=geometry.index,front=[],rear=[],brakeOnly=[],v=new T.Vector3();let length=index?index.count:position.count;
 for(let i=0;i+2<length;i+=3){
  let ids=[0,1,2].map(k=>index?index.getX(i+k):i+k);
  let center=new T.Vector3();for(let id of ids)center.add(v.fromBufferAttribute(position,id).applyMatrix4(mesh.matrixWorld));center.multiplyScalar(1/3);
  // The source 992 has a vertical high-mounted third brake light in the
  // center engine grille. Porsche's own brochure confirms it is brake-only.
  (center.z<0?front:brakeOnlyMaterial&&Math.abs(center.x)<.070&&center.y>.89&&center.z>1.53&&center.z<1.94?brakeOnly:rear).push(...ids);
 }
 if(!front.length||!rear.length)return null;
 const g=geometry.clone();g.setIndex(front.concat(rear,brakeOnly));g.clearGroups();g.addGroup(0,front.length,0);g.addGroup(front.length,rear.length,1);if(brakeOnly.length)g.addGroup(front.length+rear.length,brakeOnly.length,2);
 mesh.geometry=g;mesh.material=brakeOnly.length?[frontMaterial,rearMaterial,brakeOnlyMaterial]:[frontMaterial,rearMaterial];return {front:front.length/3,rear:rear.length/3,...(brakeOnlyMaterial?{brakeOnly:brakeOnly.length/3}:{})};
}
