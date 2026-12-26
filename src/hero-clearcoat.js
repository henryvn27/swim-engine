import {Material, MeshPhysicalMaterial, MeshStandardMaterial} from 'three';

// Only the stock player-body materials known to lack a glTF clearcoat layer.
// The Concept already ships KHR_materials_clearcoat; leave original paint,
// traffic models, lamps, glass and sensor materials alone.
const bodyMaterial = {
 porsche:'nightline-body_Carpaint Simple Ruby_0',
 mustang:'SWIMCarPaint'
};

export function enhanceHeroClearcoat(root, paintMaterials, carId, enabled=false){
 if(!enabled || !Object.hasOwn(bodyMaterial,carId))return 0;
 const replacements=new Map();
 for(const original of paintMaterials){
  if(original.name!==bodyMaterial[carId] || !original.isMeshStandardMaterial ||
     original.isMeshPhysicalMaterial || original.transparent ||
     original.onBeforeCompile!==Material.prototype.onBeforeCompile ||
     original.customProgramCacheKey!==Material.prototype.customProgramCacheKey)continue;
  if(replacements.has(original))continue;
  const coat=new MeshPhysicalMaterial();
  // Copy all base PBR fields using the standard material implementation,
  // since MeshPhysicalMaterial.copy expects physical-only source properties.
  MeshStandardMaterial.prototype.copy.call(coat,original);
  coat.defines={STANDARD:'',PHYSICAL:''};
  coat.clearcoat=.82;
  coat.clearcoatRoughness=.17;
  replacements.set(original,coat);
 }
 if(!replacements.size)return 0;
 let replaced=0;const applied=new Set();
 root.traverse(object=>{
  if(!object.isMesh)return;
  const old=object.material;
  const replace=material=>{
   const next=replacements.get(material);
   if(!next)return material;
   applied.add(material);replaced++;return next;
  };
  if(Array.isArray(old)){
   if(old.some(m=>replacements.has(m)))object.material=old.map(replace);
  }else object.material=replace(old);
 });
 for(let i=0;i<paintMaterials.length;i++){
  const old=paintMaterials[i];
  if(applied.has(old))paintMaterials[i]=replacements.get(old);
 }
 return replaced;
}
