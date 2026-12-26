// Clone only the exact normalized player's double-sided exterior paint when
// its source-facing backfaces are visible from an approved cockpit. Front
// fragments keep the original material/paint; NPC/garage/sensor meshes never
// receive this material. The shader variant is never active in other views.
export function makeCockpitBackfacePaint(T,source){
 if(!source?.isMeshStandardMaterial||source.side!==T.DoubleSide)return null;
 const variant=source.clone(),baseCompile=source.onBeforeCompile.bind(source);
 variant.onBeforeCompile=(shader,renderer)=>{
  baseCompile(shader,renderer);
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <color_fragment>','#include <color_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = vec3(0.045, 0.048, 0.052);')
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nif (!gl_FrontFacing) roughnessFactor = 0.86;')
   .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nif (!gl_FrontFacing) metalnessFactor = 0.0;');
 };
 variant.customProgramCacheKey=()=>source.customProgramCacheKey()+'|driver-cockpit-backface-charcoal-v1';
 return variant;
}
