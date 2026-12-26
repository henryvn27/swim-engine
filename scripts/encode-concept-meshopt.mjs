// One specific approved CC-BY concept asset, no general quantization/optimization.
// Run only in an isolated authorized candidate stage. Never overwrites an asset.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import assert from 'node:assert/strict';import {MeshoptEncoder} from 'meshoptimizer';
const [input,output]=process.argv.slice(2),EXT='EXT_meshopt_compression',MAX=6250000;
assert(input&&output&&path.resolve(input)!==path.resolve(output));assert.equal(path.basename(output),'swim-concept-meshopt.glb');assert(!fs.existsSync(output));
const source=fs.readFileSync(input);assert.equal(source.length,8947092);assert.equal(crypto.createHash('sha256').update(source).digest('hex'),'d4e879066b84d289bd15c6eb87b1cacfc706ffb78ec4fc580a3ebc75354a5dd1');
assert.equal(source.readUInt32LE(0),0x46546c67);assert.equal(source.readUInt32LE(4),2);assert.equal(source.readUInt32LE(8),source.length);
const jn=source.readUInt32LE(12);assert.equal(jn,30904);assert.equal(source.readUInt32LE(16),0x4e4f534a);
const original=JSON.parse(source.subarray(20,20+jn));const at=20+jn;assert.equal(source.readUInt32LE(at+4),0x004e4942);
const binary=source.subarray(at+8);assert.equal(source.readUInt32LE(at),binary.length);assert.equal(binary.length,8916160);
assert.deepEqual(original.buffers,[{byteLength:binary.length}]);assert.equal(original.bufferViews.length,41);assert.equal(original.accessors.length,139);
assert.equal(original.nodes.length,9);assert.equal(original.meshes.length,9);assert.equal(original.images.length,7);assert.equal(original.materials.length,15);
assert(!original.extensionsUsed?.includes(EXT)&&!original.extensionsRequired?.includes(EXT));assert(!original.animations?.length&&!original.skins?.length);assert(original.accessors.every(a=>!a.sparse));
const views=original.bufferViews,role=Array.from({length:views.length},()=>new Set());
for(const m of original.meshes)for(const p of m.primitives){assert.equal(p.mode??4,4);assert(Number.isInteger(p.indices));const a=original.accessors[p.indices];assert.equal(a.componentType,5125);assert.equal(a.type,'SCALAR');role[a.bufferView].add('index');for(const i of Object.values(p.attributes)){const a=original.accessors[i];assert.equal(a.componentType,5126);assert(['VEC2','VEC3'].includes(a.type));role[a.bufferView].add('attribute');}}
for(const image of original.images){assert.equal(image.mimeType,'image/png');assert(Number.isInteger(image.bufferView));role[image.bufferView].add('image');}
assert(role.every(r=>r.size===1));assert.equal(role.filter(r=>r.has('index')).length,1);assert.equal(role.filter(r=>r.has('attribute')).length,33);assert.equal(role.filter(r=>r.has('image')).length,7);
const ranges=views.map((v,i)=>({off:v.byteOffset??0,end:(v.byteOffset??0)+v.byteLength,i})).sort((a,b)=>a.off-b.off);
let prior=0,padding=0;
for(const r of ranges){assert(r.off>=prior&&r.end<=binary.length);assert(binary.subarray(prior,r.off).every(x=>x===0));padding+=r.off-prior;prior=r.end;}
assert(binary.subarray(prior).every(x=>x===0));padding+=binary.length-prior;assert.equal(padding,31);
const doc=structuredClone(original),chunks=[];let current=0;
function append(bytes){const off=current;chunks.push(Buffer.from(bytes));current+=bytes.byteLength;const extra=(4-current%4)%4;if(extra){chunks.push(Buffer.alloc(extra));current+=extra;}return off;}
await MeshoptEncoder.ready;
const rows=[];
for(const [i,v] of views.entries()){
 assert.equal(v.buffer,0);assert(!v.extensions);const off=v.byteOffset??0,raw=binary.subarray(off,off+v.byteLength),kind=[...role[i]][0];
 if(kind==='image'){doc.bufferViews[i]={...v,byteOffset:append(raw)};rows.push({i,kind,raw:raw.length,packed:raw.length});continue;}
 const stride=kind==='index'?4:v.byteStride;assert(kind==='index'?v.target===34963:v.target===34962&&[24,32,40].includes(stride));assert.equal(raw.length%stride,0);
 const count=raw.length/stride,mode=kind==='index'?'INDICES':'ATTRIBUTES';
 // v0 attribute codec (no filter, quantization, or remap); index sequence
 // codec preserves every original index/order, including triangle start.
 const encoded=kind==='index'?MeshoptEncoder.encodeIndexSequence(raw,count,stride):MeshoptEncoder.encodeVertexBuffer(raw,count,stride);
 const packedOff=append(encoded);doc.bufferViews[i]={...v,buffer:1,extensions:{[EXT]:{buffer:0,byteOffset:packedOff,byteLength:encoded.byteLength,byteStride:stride,count,mode,filter:'NONE'}}};
 rows.push({i,kind,raw:raw.length,packed:encoded.byteLength});
}
const bin=Buffer.concat(chunks,current);doc.buffers=[{byteLength:bin.length},{byteLength:binary.length,extensions:{[EXT]:{fallback:true}}}];
doc.extensionsUsed=[...(original.extensionsUsed??[]),EXT];doc.extensionsRequired=[...(original.extensionsRequired??[]),EXT];
let json=Buffer.from(JSON.stringify(doc));const jpad=(4-json.length%4)%4;if(jpad)json=Buffer.concat([json,Buffer.alloc(jpad,0x20)]);
const size=12+8+json.length+8+bin.length;assert(size<=MAX,'measured candidate exceeds 6.25MB gate; no output');
const header=Buffer.alloc(20);header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);header.writeUInt32LE(size,8);header.writeUInt32LE(json.length,12);header.writeUInt32LE(0x4e4f534a,16);
const bh=Buffer.alloc(8);bh.writeUInt32LE(bin.length,0);bh.writeUInt32LE(0x004e4942,4);
const result=Buffer.concat([header,json,bh,bin]);assert.equal(result.length,size);
fs.writeFileSync(output,result,{flag:'wx'});console.log(JSON.stringify({sourceBytes:source.length,candidateBytes:size,sourcePadding:padding,sha256:crypto.createHash('sha256').update(result).digest('hex'),rows},null,2));
