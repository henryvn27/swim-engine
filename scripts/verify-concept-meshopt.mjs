// Independent verifier: uses Three's actual shipped MeshoptDecoder, not the
// encoder implementation. Reconstruct original BIN byte-for-byte, including
// every unreferenced zero pad, and verify each accessor's unchanged bits.
import fs from 'node:fs';import crypto from 'node:crypto';import assert from 'node:assert/strict';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
const [oldPath,newPath]=process.argv.slice(2),EXT='EXT_meshopt_compression';assert(oldPath&&newPath);
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function parse(path){const b=fs.readFileSync(path);assert.equal(b.readUInt32LE(0),0x46546c67);assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);
 const j=b.readUInt32LE(12);assert(j%4===0);assert.equal(b.readUInt32LE(16),0x4e4f534a);const doc=JSON.parse(b.subarray(20,20+j));const i=20+j;assert.equal(b.readUInt32LE(i+4),0x004e4942);const bin=b.subarray(i+8);assert.equal(b.readUInt32LE(i),bin.length);assert.equal(bin.length,doc.buffers[0].byteLength);return {b,doc,bin};}
const old=parse(oldPath),candidate=parse(newPath);assert.equal(hash(old.b),'d4e879066b84d289bd15c6eb87b1cacfc706ffb78ec4fc580a3ebc75354a5dd1');assert.equal(old.b.length,8947092);assert(candidate.b.length<=6250000);
const a=old.doc,b=candidate.doc;assert.equal(a.bufferViews.length,41);assert.equal(b.bufferViews.length,41);assert.equal(a.accessors.length,139);
assert.deepEqual(b.buffers,[{byteLength:candidate.bin.length},{byteLength:old.bin.length,extensions:{[EXT]:{fallback:true}}}]);
assert.deepEqual(b.extensionsUsed,[...(a.extensionsUsed??[]),EXT]);assert.deepEqual(b.extensionsRequired,[...(a.extensionsRequired??[]),EXT]);
const normalize=structuredClone(b);normalize.buffers=a.buffers;normalize.bufferViews=a.bufferViews;
for(const k of ['extensionsUsed','extensionsRequired']){if(Object.hasOwn(a,k))normalize[k]=a[k];else delete normalize[k];}
assert.deepEqual(normalize,a,'all original logical JSON except precise transport descriptors');
const imageView=new Set(a.images.map(i=>i.bufferView)),oldRanges=[],newRanges=[],viewRecords=[],decoded=[];
const reconstructed=Buffer.alloc(old.bin.length);let geometry=0,images=0;
await MeshoptDecoder.ready;
for(const [i,ov] of a.bufferViews.entries()){
 const nv=b.bufferViews[i],off=ov.byteOffset??0,end=off+ov.byteLength;assert(end<=old.bin.length);const source=old.bin.subarray(off,end);oldRanges.push([off,end]);
 let value,newOff,newEnd,kind;
 if(imageView.has(i)){
  assert.equal(nv.buffer,0);assert(!nv.extensions);const normalized={...nv};if(Object.hasOwn(ov,'byteOffset'))normalized.byteOffset=ov.byteOffset;else delete normalized.byteOffset;assert.deepEqual(normalized,ov);
  newOff=nv.byteOffset??0;newEnd=newOff+nv.byteLength;assert(newEnd<=candidate.bin.length);value=candidate.bin.subarray(newOff,newEnd);kind='image';images++;
 }else{
  assert.equal(nv.buffer,1);const e=nv.extensions?.[EXT];assert(e);assert.deepEqual(Object.keys(nv.extensions),[EXT]);
  const normalized={...nv,buffer:0};delete normalized.extensions;assert.deepEqual(normalized,ov);
  const mode=ov.target===34963?'INDICES':'ATTRIBUTES',stride=mode==='INDICES'?4:ov.byteStride;
  assert.deepEqual(e,{buffer:0,byteOffset:e.byteOffset,byteLength:e.byteLength,byteStride:stride,count:ov.byteLength/stride,mode,filter:'NONE'});
  newOff=e.byteOffset;newEnd=newOff+e.byteLength;assert(Number.isInteger(newOff)&&newOff>=0&&Number.isInteger(e.byteLength)&&e.byteLength>0&&newEnd<=candidate.bin.length);
  value=Buffer.alloc(ov.byteLength);MeshoptDecoder.decodeGltfBuffer(value,e.count,e.byteStride,candidate.bin.subarray(newOff,newEnd),e.mode,e.filter);kind=mode;geometry++;
 }
 assert.equal(newOff%4,0);assert(value.equals(source),'bufferView '+i+' exact source bits');newRanges.push([newOff,newEnd]);
 value.copy(reconstructed,off);decoded[i]=value;viewRecords.push({i,kind,sha256:hash(value),bytes:value.length});
}
function padding(bin,ranges){let last=0,total=0;for(const [x,y] of ranges.sort((a,b)=>a[0]-b[0])){assert(x>=last&&y<=bin.length);assert(bin.subarray(last,x).every(z=>z===0));total+=x-last;last=y;}assert(bin.subarray(last).every(z=>z===0));return total+bin.length-last;}
assert.equal(padding(old.bin,oldRanges),31);const candidatePadding=padding(candidate.bin,newRanges);assert(reconstructed.equals(old.bin),'entire original BIN plus padding');
assert.equal(images,7);assert.equal(geometry,34);
let count=0,components=0;
for(const [i,ac] of a.accessors.entries()){
 assert(!ac.sparse&&[5125,5126].includes(ac.componentType));const n={SCALAR:1,VEC2:2,VEC3:3}[ac.type];assert(n);const v=a.bufferViews[ac.bufferView],stride=v.byteStride??n*4,base=ac.byteOffset??0,raw=old.bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength),value=decoded[ac.bufferView];
 for(let j=0;j<ac.count;j++){const off=base+j*stride;assert(off+n*4<=v.byteLength);assert(raw.subarray(off,off+n*4).equals(value.subarray(off,off+n*4)),'accessor '+i+' exact value bits');}
 count++;components+=ac.count*n;
}
assert.equal(count,139);console.log(JSON.stringify({sourceSha:hash(old.b),candidateSha:hash(candidate.b),sourceBytes:old.b.length,candidateBytes:candidate.b.length,sourceBinSha:hash(old.bin),reconstructedBinSha:hash(reconstructed),viewRecords,exactAccessors:count,exactComponents:components,rawImages:images,geometryViews:geometry,sourceZeroPadding:31,candidateZeroPadding:candidatePadding},null,2));
