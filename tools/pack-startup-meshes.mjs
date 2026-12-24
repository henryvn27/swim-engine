import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions';
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,basename} from 'node:path';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
for(const name of process.argv.slice(2)){
 const source=resolve('src/assets',name),out=resolve('src/assets','packed-'+basename(name)),doc=await io.read(source);
 const from=doc.getRoot();
 const digest=a=>a&&[a.constructor.name,a.length,createHash('sha256').update(Buffer.from(a.buffer,a.byteOffset,a.byteLength)).digest('hex')];
 // Index encoding may rotate a triangle's starting vertex, preserving winding.
 const canonical=(a,mode)=>{
  if(!a||mode!==4)return digest(a);
  const r=new Uint32Array(a.length);
  for(let i=0;i<a.length;i+=3){
   const x=a[i],y=a[i+1],z=a[i+2];
   if(x<=y&&x<=z){r[i]=x;r[i+1]=y;r[i+2]=z;}
   else if(y<=x&&y<=z){r[i]=y;r[i+1]=z;r[i+2]=x;}
   else{r[i]=z;r[i+1]=x;r[i+2]=y;}
  }
  return digest(r);
 };
 const meshPayload=root=>root.listMeshes().map(m=>m.listPrimitives().map(p=>[p.getMode(),canonical(p.getIndices()?.getArray(),p.getMode()),p.listSemantics().map(n=>[n,digest(p.getAttribute(n).getArray())])]));
 const nodePayload=root=>root.listNodes().map(n=>[n.getName(),n.getMatrix(),n.listChildren().map(c=>c.getName())]);
 // Mark buffers for lossless encoding only: no quantization, reorder, simplification or texture change.
 doc.createExtension(EXTMeshoptCompression).setRequired(true);
 const bin=await io.writeBinary(doc);
 const baseSize=(await readFile(source)).byteLength;
 if(bin.byteLength>=baseSize*.90)continue;
 const verify=(await io.readBinary(bin)).getRoot();
 assert.deepEqual(meshPayload(verify),meshPayload(from));
 assert.deepEqual(nodePayload(verify),nodePayload(from));
 assert.deepEqual(verify.listTextures().map(t=>digest(t.getImage())),from.listTextures().map(t=>digest(t.getImage())));
 await writeFile(out,bin);
 console.log(name,baseSize,bin.byteLength);
}
