import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createMappedRailScenery}from '../src/atlanta-rail-scenery.js';
const feature=(points,railway='rail')=>({id:'fixture',geometryType:'line',points,tags:{railway}});
const opts={cx:0,cz:0,radius:100,groundAt:()=>0,isVisualGroundClear:()=>true};
const meshes=r=>['rail-bed','rail-lines'].map(name=>r.group.getObjectByName(name));
const uv=(mesh,i)=>[mesh.geometry.attributes.uv.getX(i),mesh.geometry.attributes.uv.getY(i)];
const point=(m,i)=>Array.from(m.geometry.attributes.position.array.slice(i*3,i*3+3));
const assertNear=(x,y)=>assert(Math.abs(x-y)<1e-6);
test('decorative surface keeps original two opaque Lambert batches and exact original straight ribbon geometry',()=>{
 const r=createMappedRailScenery([feature([[0,0],[0,5]])],opts),[bed,rails]=meshes(r);assert.equal(r.stats.segments,1);assert.equal(r.group.children.length,2);assert.equal(bed.geometry.attributes.position.count,6);assert.equal(rails.geometry.attributes.position.count,12);
 const points=[[-1.8,.045,0],[-1.8,.045,5],[1.8,.045,5],[-1.8,.045,0],[1.8,.045,5],[1.8,.045,0]];
 for(let i=0;i<6;i++)for(let j=0;j<3;j++)assertNear(point(bed,i)[j],points[i][j]);
 for(const m of [bed,rails]){assert(m.material.isMeshLambertMaterial);assert(!m.material.transparent);assert(m.material.map?.isDataTexture);assert.equal(m.geometry.attributes.uv.count,m.geometry.attributes.position.count);}
});
test('both rail stripes and bed weld exact UV phase at mapped bends and keep source station over skipped pieces',()=>{
 const r=createMappedRailScenery([feature([[0,0],[0,5],[1,9.9]])],opts),[bed,rails]=meshes(r);
 for(const [m,n] of [[bed,1],[rails,2]])for(let k=0;k<n;k++){const a=k*6,b=n*6+a;
  assert.deepEqual(uv(m,a+1),uv(m,b));assert.deepEqual(uv(m,a+2),uv(m,b+5));assertNear(uv(m,a+1)[1],5/2.4);assertNear(uv(m,b+1)[1],(5+Math.hypot(1,4.9))/2.4);assert.equal(uv(m,a)[0],0);assert.equal(uv(m,a+5)[0],1);
 }
 const skipped=createMappedRailScenery([feature([[0,0],[0,5],[0,10],[0,15]])],{...opts,isVisualGroundClear:(x,z)=>Math.abs(z-7.5)>1});
 assert.equal(skipped.stats.segments,2);const [b]=meshes(skipped);assertNear(uv(b,6)[1],10/2.4);assertNear(uv(b,7)[1],15/2.4);
});
test('original repeated material uses bounded opaque pixel maps, mipmaps and one reused cache across district reloads',()=>{
 const a=meshes(createMappedRailScenery([feature([[0,0],[0,5]])],opts)),b=meshes(createMappedRailScenery([feature([[0,0],[0,5]],'subway')],opts));let bytes=0;
 for(let k=0;k<2;k++){const map=a[k].material.map;assert(map?.image?.data);assert.equal(map,b[k].material.map);assert.notEqual(a[k].material,b[k].material);assert.equal(map.colorSpace,THREE.SRGBColorSpace);assert(map.generateMipmaps);assert.equal(map.minFilter,THREE.LinearMipmapLinearFilter);assert.equal(map.magFilter,THREE.LinearFilter);assert.equal(map.wrapS,THREE.ClampToEdgeWrapping);assert.equal(map.wrapT,THREE.RepeatWrapping);assert(map.anisotropy<=4);assert(map.image.data.every((v,i)=>i%4!==3||v===255));bytes+=map.image.data.byteLength;
  let disposed=0;const mark=()=>disposed++;map.addEventListener('dispose',mark);a[k].material.dispose();assert.equal(disposed,0,'transient material cannot dispose shared map still in other scene');map.removeEventListener('dispose',mark);
 }
 assert(bytes<=512*256*4+32*4);
});
test('bed is coarse neutral aggregate with short transverse dark tie silhouettes, not full-width stripes',()=>{
 const [bed,rail]=meshes(createMappedRailScenery([feature([[0,0],[0,5]])],opts));const {data,width,height}=bed.material.map.image;
 const lum=(x,z)=>{const i=(Math.min(width-1,Math.floor(x/3.6*width))+Math.min(height-1,Math.floor(z/2.4*height))*width)*4;return(data[i]+data[i+1]+data[i+2])/3;};
 let tie=0,stone=0,shoulder=0,n=0;
 for(let j=0;j<4;j++)for(let x=.75;x<2.85;x+=.07){tie+=lum(x,j*.6+.3);stone+=lum(x,j*.6+.05);shoulder+=lum(.15,j*.6+.3);n++;}
 assert(stone/n-tie/n>12);assert(shoulder/n-tie/n>10);assert(new Set(data.filter((x,i)=>i%4===0)).size>25);
 let edgeMean=0;for(let x=0;x<3.6;x+=.035)edgeMean+=Math.abs(lum(x,.001)-lum(x,2.399));assert(edgeMean/Math.ceil(3.6/.035)<25,'longitudinal wrapping seam should look like adjacent aggregate pixels');
 const steel=rail.material.map.image.data;assert(steel[Math.floor(steel.length/8)*4]>steel[0]+20);
});
