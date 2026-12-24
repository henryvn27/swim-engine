import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {dedup,flatten,join,meshopt,prune,simplify,weld} from '@gltf-transform/functions';
import {MeshoptDecoder,MeshoptEncoder,MeshoptSimplifier} from 'meshoptimizer';
// Derivative of SWIM's existing credited 911 model, not a new third-party asset.
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready,MeshoptSimplifier.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const doc=await io.read('src/assets/low-porsche-992-traffic.glb');
const classes=new Map(['Body','Glass','Rubber','Trim','Lamps'].map((label,i)=>[label,doc.createMaterial(label).setBaseColorFactor([1,1,.95+i*.01,1])]));
for(const mesh of doc.getRoot().listMeshes())for(const part of mesh.listPrimitives()){
 const name=part.getMaterial()?.getName()||'';
 const label=/rubber/i.test(name)?'Rubber':/glass_window/i.test(name)?'Glass':/lamp|light/i.test(name)?'Lamps':/carpaint/i.test(name)?'Body':'Trim';
 part.setMaterial(classes.get(label));
 for(const attr of part.listSemantics())if(attr!=='POSITION')part.setAttribute(attr,null);
}
await doc.transform(flatten(),join({keepNamed:false}),weld(),simplify({simplifier:MeshoptSimplifier,ratio:.18,error:.018}),dedup(),prune(),meshopt({encoder:MeshoptEncoder,level:'high',quantizePosition:14}));
await io.write('src/assets/daily-ghost-porsche.glb',doc);
