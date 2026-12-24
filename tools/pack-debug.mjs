import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions';
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,basename} from 'node:path';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
for(const name of process.argv.slice(2)){
 const source=resolve('src/assets',name),out=resolve('src/assets','packed-'+basename(name)),doc=await io.read(source);
 const from=doc.getRoot();
 const meshPayload=root=>root.listMeshes().map(m=>m.listPrimitives().map(p=>[p.getMode(),p.getIndices()?.getArray(),p.listSemantics().map(n=>[n,p.getAttribute(n).getArray()])]));
 const nodePayload=root=>root.listNodes().map(n=>[n.getName(),n.getMatrix(),n.getChildren().map(c=>c.getName())]);
 // Mark buffers for lossless encoding only: no quantization, reorder, simplification or texture change.
 doc.createExtension(EXTMeshoptCompression).setRequired(true);
 const bin=await io.writeBinary(doc);
 const baseSize=(await readFile(source)).byteLength;
 console.log('ratio',bin.byteLength,baseSize);
 const verify=(await io.readBinary(bin)).getRoot();
 assert.deepEqual(meshPayload(verify),meshPayload(from));
 assert.deepEqual(nodePayload(verify),nodePayload(from));
 assert.deepEqual(verify.listTextures().map(t=>t.getImage()),from.listTextures().map(t=>t.getImage()));
 await writeFile(out,bin);
 console.log(name,baseSize,bin.byteLength);
}
