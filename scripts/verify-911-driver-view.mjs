import fs from 'node:fs';
import assert from 'node:assert/strict';
import * as T from 'three';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {create911Cockpit} from '../src/cockpit-911.mjs';
const src=new URL('../src/assets/',import.meta.url);
await MeshoptDecoder.ready;
function glb(path){let b=fs.readFileSync(path),n=b.readUInt32LE(12);return {d:JSON.parse(b.subarray(20,20+n)),bin:b.subarray(28+n)}}
const a=glb(new URL('porsche.glb',src)),b=glb(new URL('packed-porsche.glb',src));let count=0,max=0;
function view(bin,v){const ext=v.extensions?.EXT_meshopt_compression;if(!ext)return bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength);const target=new Uint8Array(ext.count*ext.byteStride);MeshoptDecoder.decodeGltfBuffer(target,ext.count,ext.byteStride,bin.subarray(ext.byteOffset,ext.byteOffset+ext.byteLength),ext.mode,ext.filter??'NONE');return target;}
function positions({d,bin},node){const p=d.accessors[d.meshes[node.mesh].primitives[0].attributes.POSITION],bv=d.bufferViews[p.bufferView],bytes=view(bin,bv),dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),res=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++)for(let j=0;j<3;j++)res[i*3+j]=dv.getFloat32((p.byteOffset??0)+i*(bv.byteStride??12)+j*4,true);return res;}
const entries=[];
let overall=new T.Box3();
for(const node of b.d.nodes){if(node.mesh==null)continue;
 const source=a.d.nodes.find(n=>n.name===node.name);const x=positions(a,source),y=positions(b,node);if(x.length!==y.length)throw Error('count');for(let i=0;i<x.length;i++){max=Math.max(max,Math.abs(x[i]-y[i]));count++}
 const q=new T.Quaternion(...(node.rotation??[0,0,0,1])),p=new T.Vector3(...(node.translation??[0,0,0])),s=new T.Vector3(...(node.scale??[1,1,1])),matrix=new T.Matrix4().compose(p,q,s).premultiply(new T.Matrix4().makeRotationY(-Math.PI/2));
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(y,3));const ia=b.d.accessors[b.d.meshes[node.mesh].primitives[0].indices],bv=b.d.bufferViews[ia.bufferView],bytes=view(b.bin,bv),dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),ix=new Uint32Array(ia.count);
 for(let j=0;j<ix.length;j++){const f=(ia.byteOffset??0)+j*(ia.componentType===5123?2:4);ix[j]=ia.componentType===5123?dv.getUint16(f,true):dv.getUint32(f,true)}
 geo.setIndex(new T.BufferAttribute(ix,1));geo.applyMatrix4(matrix);geo.computeBoundingBox();overall.union(geo.boundingBox);entries.push([node.name,geo]);
}
const scale=new T.Vector3(1.93,1.3,4.4).divide(overall.getSize(new T.Vector3())),center=overall.getCenter(new T.Vector3());center.y=overall.min.y;const root=new T.Group(),glass=new T.Group();
for(const [name,g] of entries){g.translate(-center.x,-center.y,-center.z);g.scale(...scale.toArray());g.computeBoundingBox();const o=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));o.name=name;(name.includes('glass_window')?glass:root).add(o);}
root.updateMatrixWorld(true);glass.updateMatrixWorld(true);
const cabin=create911Cockpit(T);cabin.group.visible=true;cabin.group.updateMatrixWorld(true);
const ray=new T.Raycaster(),cam=new T.PerspectiveCamera(68,16/9,.035,460);cam.position.set(...cabin.eyeMount.position);cam.lookAt(cam.position.clone().add(new T.Vector3(...cabin.eyeMount.direction)));cam.updateMatrixWorld(true);
assert.equal(max,0);assert.equal(count,494910);
console.log('packed/source positional values',count,max,'normalized glass bounds',new T.Box3().setFromObject(glass).min.toArray(),new T.Box3().setFromObject(glass).max.toArray());
for(const [x,y] of [[0,0],[0,.2],[0,.4],[0,.6],[-.1,0],[.25,0],[0,-.2]]){
 ray.setFromCamera({x,y},cam);const v=ray.intersectObject(root,true)[0],g=ray.intersectObject(glass,true)[0],c=ray.intersectObject(cabin.group,true)[0];if(y===0||y===.2){assert(!v&&g&&!c,'expected central windshield aperture');}if(x===0&&y===.6){assert(v?.object.name==='body_Carpaint Simple Ruby_0'&&v.face.normal.dot(ray.ray.direction)>0,'roof red surface is the actual exterior paint backface');}console.log('ray NDC',x,y,'body',v?.object.name??'clear','glass distance',g?g.distance.toFixed(3):'none','cabin',c?.object.material.color.getHexString()??'clear', c?.point.toArray()??null);
}
cam.fov=65;cam.updateProjectionMatrix();cam.position.set(0,1.08,-.99);cam.lookAt(cam.position.clone().add(new T.Vector3(0,-.075,-1)));cam.updateMatrixWorld(true);
for(const [x,y] of [[0,.5],[0,0],[0,-.2],[0,-.4],[0,-.6],[0,-.8],[0,-1],[-.5,-.8],[.5,-.8]]){
 ray.setFromCamera({x,y},cam);const v=ray.intersectObject(root,true)[0],g=ray.intersectObject(glass,true)[0];assert(!g,'hood view cannot hit windshield');if(y>=-.6)assert(!v,'hood obstruction above expected lower band');else assert(v?.object.name.includes('Carpaint'),'hood visible lower band');console.log('hood NDC',x,y,'body',v?.object.name??'clear',v?.point.toArray().map(x=>+x.toFixed(3))??null,'glass',g?.distance??'none');
}

// Full steering rim actual authored vertices stay in frame, not just center.
function wheelBounds(camera){let lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];cabin.wheelPivot.updateMatrixWorld(true);cabin.wheelPivot.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++){const v=new T.Vector3(p.getX(i),p.getY(i),p.getZ(i)).applyMatrix4(o.matrixWorld).project(camera);lo=[Math.min(lo[0],v.x),Math.min(lo[1],v.y)];hi=[Math.max(hi[0],v.x),Math.max(hi[1],v.y)];}});return {lo,hi};}
for(const aspect of [16/9,390/844,320/740]){
 const eyeCamera=new T.PerspectiveCamera(aspect<.7?70:68,aspect,.035,460);eyeCamera.position.set(...cabin.eyeMount.position);eyeCamera.lookAt(eyeCamera.position.clone().add(new T.Vector3(...cabin.eyeMount.direction)));eyeCamera.updateMatrixWorld(true);
 for(const angle of [0,-1.5,1.5]){cabin.update({wheelAngle:angle});cabin.group.updateMatrixWorld(true);const {lo,hi}=wheelBounds(eyeCamera);assert(lo.every(x=>x>-.99)&&hi.every(x=>x<.99),'full wheel visible at each aspect/steer');console.log('wheel projected bounds',aspect,angle,lo,hi);}
 ray.setFromCamera({x:0,y:.15},eyeCamera);assert(!ray.intersectObject(root,true)[0]&&ray.intersectObject(glass,true)[0]&&!ray.intersectObject(cabin.group,true)[0],'central roadway aperture');
}
