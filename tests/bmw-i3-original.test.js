import test from 'node:test';
import assert from 'node:assert/strict';
import {NodeIO} from '@gltf-transform/core';
import {KHRMaterialsClearcoat} from '@gltf-transform/extensions';
const variant=process.env.SWIM_I3_ASSET||'hard-surface';
const asset=new URL('../src/assets/bmw-i3-2021-'+variant+'.glb',import.meta.url).pathname;
const root=(await new NodeIO().registerExtensions([KHRMaterialsClearcoat]).read(asset)).getRoot();
const byName=new Map(root.listNodes().map(n=>[n.getName(),n]));
const body=byName.get('BMW_i3_2021_120Ah');
const materials=new Set(root.listMaterials().map(m=>m.getName()));
test('2021 i3 silhouette and mirror span match the technical drawing',()=>{
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(const primitive of body.getMesh().listPrimitives()){
  const p=primitive.getAttribute('POSITION').getArray();
  for(let i=0;i<p.length;i++){assert(Number.isFinite(p[i]));min[i%3]=Math.min(min[i%3],p[i]);max[i%3]=Math.max(max[i%3],p[i]);}
 }
 assert(Math.abs(max[0]-min[0]-2.039)<.022);
 assert(Math.abs(max[1]-1.599)<.012);
 assert(Math.abs(max[2]-min[2]-4.011)<.045);
 assert(max[2]>1.998&&min[2]<-1.998);
});
test('the wheels rotate independently in the tire envelope with static brake-disc siblings',()=>{
 for(const [name,s,z] of [['FL',-1,-1.2905],['FR',1,-1.2905],['RL',-1,1.2795],['RR',1,1.2795]]){
  const w=byName.get('Wheel_'+name), brake=byName.get('Brake_'+name), pos=w.getTranslation();
  assert(Math.abs(pos[0]-s*(z<0?.7855:.788))<1e-5);assert(Math.abs(pos[1]-.3498)<1e-5&&Math.abs(pos[2]-z)<1e-5);
  assert.deepEqual(w.getExtras().axis,[1,0,0]);assert.equal(w.getExtras().steer,z<0);
  assert(body.listChildren().includes(brake));assert(!w.listChildren().includes(brake));
  let r=0;
  for(const prim of w.getMesh().listPrimitives()){
   const p=prim.getAttribute('POSITION').getArray();
   for(let i=0;i<p.length;i+=3){assert(Math.abs(p[i])<.095);r=Math.max(r,Math.hypot(p[i+1],p[i+2]));}
  }
  assert(Math.abs(r-.3498)<1e-5);
 }
});
test('author-owned mesh includes independent lens and body materials, no bundled photos',()=>{
 assert.equal(root.listTextures().length,0);
 for(const s of ['FluidBlack_C2W_Paint','WindshieldAndDoorGlass','BlackGlassTailgate','HeadLightLED','HeadlightLens','RedLampBrakeLens','RedLampTailLens','AmberIndicator','ReverseLight'])
  assert(materials.has('BMWi3_'+s),s);
 let tris=0;
 for(const mesh of root.listMeshes())for(const p of mesh.listPrimitives()){
  const n=p.getAttribute('NORMAL').getArray(),id=p.getIndices().getArray(),len=p.getAttribute('POSITION').getCount();
  assert(id.length%3===0);tris+=id.length/3;
  for(const i of id)assert(i<len);
  for(let i=0;i<n.length;i+=3)assert(Math.abs(1-Math.hypot(n[i],n[i+1],n[i+2]))<1e-4);
 }
 assert(tris>36000&&tris<145000,tris);
});
