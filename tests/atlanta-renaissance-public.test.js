import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {isRenaissancePublicExterior,createRenaissancePublicExterior,RENAISSANCE_PUBLIC_ROOF,RENAISSANCE_PUBLIC_UPPER} from '../src/atlanta-renaissance-exterior.js';
const ring=[[-33.45,-3247.45],[-33.62,-3264.96],[-80.9,-3264.47],[-86.58,-3264.41],[-89.39,-3264.39],[-89.3,-3254.8],[-89.18,-3246.89],[-81.05,-3246.96],[-76.58,-3247.01],[-33.45,-3247.45]],building={id:'234888045',ring};
test('exact existing public footprint only, mismatched source fails closed',()=>{
 assert.ok(isRenaissancePublicExterior(building));
 assert.equal(createRenaissancePublicExterior({...building,id:'other'}),null);
 assert.equal(createRenaissancePublicExterior({...building,ring:ring.map(([x,z])=>[x+1,z])}),null);
 assert.equal(createRenaissancePublicExterior({...building,holes:[[ring[0],ring[1],ring[2]]]}),null);
});
test('original near and far models resolve the measured broad roof and raised architectural mass',()=>{
 for(const detail of ['near','far']){
  const o=createRenaissancePublicExterior(building,{detail});o.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(),hit=(x,z)=>{ray.set(new THREE.Vector3(x,150,z),new THREE.Vector3(0,-1,0));return ray.intersectObject(o,true)[0]?.point.y};
  assert.ok(Math.abs(hit(-76,-3255)-(RENAISSANCE_PUBLIC_ROOF-300))<.001);
  assert.ok(Math.abs(hit(-45,-3255)-(RENAISSANCE_PUBLIC_UPPER-300))<.001);
  assert.equal(o.userData.visualOnly,true);
 }
});
test('outward facade normals, finite triangles, and bounded LOD budget',()=>{
 for(const detail of ['near','far']){
  const o=createRenaissancePublicExterior(building,{detail});let triangles=0,meshes=0,wallNormals=0;
  o.traverse(m=>{if(!m.isMesh)return;meshes++;const p=m.geometry.attributes.position,n=m.geometry.attributes.normal;triangles+=p.count/3;
   for(let i=0;i<p.count;i+=3){
    assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)+n.getX(i)+n.getY(i)+n.getZ(i)));
    if(Math.abs(n.getY(i))>.01||p.getY(i)>62)continue;
    const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3+o.position.x,z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3+o.position.z;
    // Facade panels are within 13cm of actual boundary. Nearest segment
    // test confirms outward normal in the physical exterior direction.
    let nearest=Infinity,correct=false;
    for(let j=0;j<ring.length-1;j++){const a=ring[j],b=ring[j+1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/L**2)),d=Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);
     if(d<nearest){nearest=d;const sign=Math.sign(ring.reduce((sum,p,i)=>sum+p[0]*ring[(i+1)%ring.length][1]-p[1]*ring[(i+1)%ring.length][0],0));correct=(n.getX(i)*dz/L-n.getZ(i)*dx/L)*sign>.98;}
    }if(nearest<.15){wallNormals++;assert.ok(correct);}
   }
  });assert.ok(wallNormals>80);assert.ok(triangles<(detail==='near'?4000:2000));assert.ok(meshes<=9);
 }
});
test('curtain glazing bottom is one outward surface with no near-coplanar backing layers',()=>{
 const a=ring[0],b=ring[1],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),sign=Math.sign(ring.reduce((s,p,i)=>s+p[0]*ring[(i+1)%ring.length][1]-p[1]*ring[(i+1)%ring.length][0],0)),nx=dz/L*sign,nz=-dx/L*sign;
 for(const detail of ['near','far']){
  const o=createRenaissancePublicExterior(building,{detail});o.updateMatrixWorld(true);const ray=new THREE.Raycaster();
  let n=0;
  for(let t=.27;t<.73;t+=.037)for(let h=9.235;h<15;h+=.137){
   const x=a[0]+dx*t,z=a[1]+dz*t,y=o.position.y+h;
   ray.set(new THREE.Vector3(x+nx*.5,y,z+nz*.5),new THREE.Vector3(-nx,0,-nz));
   const hits=ray.intersectObject(o,true).filter(hit=>hit.distance<.7);
   assert.equal(hits.length,1,'one face at '+t+','+h);assert.ok(Math.abs(hits[0].distance-.5)<.001);n++;
  }assert.ok(n>500);
 }
});
