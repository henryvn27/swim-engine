// Atlanta's authored Model 3 rear lamp lens is already a separate material.
// This desktop opt-in display uses the actual chassis braking flag only. No
// added geometry, lighting pass, sensor signal, or mutation of shared materials.
export function makeAtlantaEgoBrakeLenses(root,{enabled=false}={}){
 if(!enabled)return null;
 const lenses=new Map();
 function own(material){
  if(material?.name!=='TeslaRedLampLens'||!material.isMeshStandardMaterial||!material.emissive?.isColor)return material;
  if(!lenses.has(material)){
   const clone=material.clone();
   lenses.set(material,{clone,idleColor:clone.emissive.clone(),idleIntensity:clone.emissiveIntensity});
  }
  return lenses.get(material).clone;
 }
 root.traverse(mesh=>{
  if(!mesh.isMesh)return;
  if(Array.isArray(mesh.material)){
   const materials=mesh.material.map(own);
   if(materials.some((m,i)=>m!==mesh.material[i]))mesh.material=materials;
  }else mesh.material=own(mesh.material);
 });
 if(!lenses.size)return null;
 let braking=false;
 return {
  update(value){
   const next=value===true;if(next===braking)return;
   braking=next;
   for(const {clone,idleColor,idleIntensity} of lenses.values()){
    if(braking){clone.emissive.setHex(0xd0150e);clone.emissiveIntensity=1.25;}
    else{clone.emissive.copy(idleColor);clone.emissiveIntensity=idleIntensity;}
   }
  }
 };
}
