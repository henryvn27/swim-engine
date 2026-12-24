// Separate display shader variants from the identical scene's RGB sensor
// variants. Both use the same geometry, textures, lighting and original
// material values; only the WebGL material identity changes during display.
const excluded=new Set(['id','uuid','version','_listeners']);
export class DisplayMaterialCache{
 constructor(){this.records=new WeakMap();this.arrays=new WeakMap();this.frame=0;}
 variant(original){
  let rec=this.records.get(original);
  if(!rec){
   const material=original.clone();
   rec={material,version:-1,frame:-1,keys:Object.keys(original).filter(k=>!excluded.has(k))};this.records.set(original,rec);
   original.addEventListener('dispose',()=>{material.dispose();this.records.delete(original);});
  }
  if(rec.frame!==this.frame){
   if(rec.version!==original.version)rec.keys=Object.keys(original).filter(k=>!excluded.has(k));
   for(const k of rec.keys)if(rec.material[k]!==original[k])rec.material[k]=original[k];
   if(rec.version!==original.version){rec.material.needsUpdate=true;rec.version=original.version;}
   rec.frame=this.frame;
  }
  return rec.material;
 }
 swap(scene,draw){
  this.frame++;const changed=[];
  try{scene.traverseVisible(object=>{
   const material=object.material;if(!material)return;
   let next;
   if(Array.isArray(material)){
    next=this.arrays.get(material);
    if(!next||next.length!==material.length){next=material.map(m=>this.variant(m));this.arrays.set(material,next);}
    else for(let i=0;i<material.length;i++)next[i]=this.variant(material[i]);
   }else next=this.variant(material);
   changed.push([object,material]);object.material=next;
  });
  return draw();}finally{for(const [object,material] of changed)object.material=material;}
 }
}
