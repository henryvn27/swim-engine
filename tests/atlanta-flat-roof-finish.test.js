import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {facadeFinish,facadeUV,facadePixels,createFacadeMaterialCache,flatRoofDetailEnabled} from '../src/atlanta-facade-material.js';
import {createAtlantaSceneBuilder} from '../src/atlanta-world-renderer.js';

test('flat roof pilot only explicit desktop materials opt-in; default/mobile unchanged',()=>{
 assert.equal(flatRoofDetailEnabled('materials','1',false),true);
 assert.equal(flatRoofDetailEnabled('materials','1',true),false);
 assert.equal(flatRoofDetailEnabled('materials',null,false),false);
 assert.equal(flatRoofDetailEnabled(null,'1',false),false);
 assert.equal(facadeFinish({roofShape:'flat'},'roof'),'roof');
 assert.equal(facadeFinish({roofShape:'flat'},'roof',{flatRoofDetail:true}),'flat-roof');
 for(const shape of ['gabled','hipped','pyramidal',undefined])assert.equal(facadeFinish({roofShape:shape},'roof',{flatRoofDetail:true}),'roof');
 assert.equal(facadeFinish({material:'brick',roofShape:'flat'},'wall',{flatRoofDetail:true}),'brick');
});
test('flat membrane print is deterministic, restrained and metre-scale without moving geometry',()=>{
 const p=facadePixels('flat-roof'),old=facadePixels('roof');
 assert.equal(p.size,128);assert.deepEqual(p,facadePixels('flat-roof'));assert.notDeepEqual(p.color,old.color);
 const gray=Array.from(p.color).filter((v,i)=>i%4===0),mean=gray.reduce((a,b)=>a+b,0)/gray.length;
 const oldGray=Array.from(old.color).filter((v,i)=>i%4===0),oldMean=oldGray.reduce((a,b)=>a+b,0)/oldGray.length;
 assert.ok(Math.max(...gray)-Math.min(...gray)<38);assert.ok(Math.abs(mean-oldMean)<5,'retain broadly equivalent roof albedo');
 assert.ok(p.color.every((n,i)=>i%4!==3||n===255));
 const g=new THREE.PlaneGeometry(8,8).toNonIndexed();g.rotateX(-Math.PI/2);const before=[...g.attributes.position.array];
 facadeUV(g,'flat-roof');assert.deepEqual([...g.attributes.position.array],before);
 const uv=g.attributes.uv.array;assert.equal(Math.max(...uv)-Math.min(...uv),1);
});
test('ordinary generic flat and pitched building roof geometry, normals and colors invariant; only flat UV/finish changes',()=>{
 const box=(id,x,shape)=>({id,ring:[[x,0],[x+10,0],[x+10,8],[x,8],[x,0]],holes:[],tags:{building:'commercial','roof:shape':shape,height:'12'}});
 const volumes={buildings:[box('fixture-flat-a',0,'flat'),box('fixture-flat-b',14,'flat'),box('fixture-pitched',28,'gabled')],outlines:0,overlapParts:0};
 const groups=[];
 function make(detail){
  const cache=createFacadeMaterialCache(),byMaterial=new Map(),f=(color,finish)=>{const m=cache(color,finish);byMaterial.set(m,finish);return m;};
  const mat=c=>new THREE.MeshLambertMaterial({color:c}),builder=createAtlantaSceneBuilder(()=>0,mat,()=>0,{facadeMaterial:f,flatRoofDetail:detail});
  const g=new THREE.Group();groups.push(g);builder.buildings({buildings:[]},g,20,10,volumes);
  let all=[],nonflat=[],flat=0,materials=new Set(),maps=new Set(),genericMeshes=0;
  g.traverse(o=>{
   if(!o.userData.atlantaBuilding)return;genericMeshes++;const finish=byMaterial.get(o.material);materials.add(o.material);maps.add(o.material.map);
   const {position:p,normal:n,uv}=o.geometry.attributes;
   for(let i=0;i<p.count;i+=3){
    let xyz=[],norm=[],tex=[];for(let k=i;k<i+3;k++){xyz.push(p.getX(k),p.getY(k),p.getZ(k));norm.push(n.getX(k),n.getY(k),n.getZ(k));tex.push(uv.getX(k),uv.getY(k));}
    const record=JSON.stringify([xyz,norm,o.material.color.getHex()]);all.push(record);
    const isFlatCap=xyz[0]<25&&norm.every((v,i)=>i%3===1?v>.99:Math.abs(v)<.01)&&xyz[1]>1;
    if(isFlatCap){if(finish==='flat-roof')flat++;}else nonflat.push(JSON.stringify([record,finish,tex]));
   }
  });
  return {all:all.sort(),nonflat:nonflat.sort(),flat,genericMeshes,materials:materials.size,maps:maps.size};
 }
 const a=make(false),b=make(true);assert.equal(a.flat,0);assert.ok(b.flat>0);assert.deepEqual(b.all,a.all);assert.deepEqual(b.nonflat,a.nonflat);
 assert.ok(b.genericMeshes<=a.genericMeshes+2);assert.ok(b.maps<=a.maps+1);assert.ok(b.materials<=a.materials+2);
 for(const g of groups)g.traverse(o=>o.geometry?.dispose());
});
test('explicit metal roof, parking deck, roof-only canopy and nonflat fallback retain prior finish',()=>{
 const specs=[
  {building:'commercial','roof:shape':'flat','roof:material':'metal',height:'12'},
  {building:'parking','roof:shape':'flat',height:'12'},
  {'building:part':'roof','roof:shape':'flat',height:'3.8'},
  {building:'commercial','roof:shape':'pyramidal',height:'12'}
 ];
 const volumes={buildings:specs.map((tags,i)=>{const x=i*14;return{id:'exclude-'+i,ring:[[x,0],[x+10,0],[x+10,8],[x,8],[x,0]],holes:[],tags}}),outlines:0,overlapParts:0};
 const cache=createFacadeMaterialCache(),finishes=[];
 const f=(color,finish)=>{finishes.push(finish);return cache(color,finish);};
 const builder=createAtlantaSceneBuilder(()=>0,c=>new THREE.MeshLambertMaterial({color:c}),()=>0,{facadeMaterial:f,flatRoofDetail:true});
 const g=new THREE.Group();builder.buildings({buildings:[]},g,20,10,volumes);
 assert.ok(finishes.includes('roof'));assert.ok(!finishes.includes('flat-roof'));
 g.traverse(o=>o.geometry?.dispose());
});
