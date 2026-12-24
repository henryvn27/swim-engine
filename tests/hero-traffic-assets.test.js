import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';

const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const inventory=JSON.parse(await readFile('docs/HERO-TRAFFIC-ASSET-MANIFEST.json','utf8'));
const corners=['FL','FR','RL','RR'];
const materials=node=>node.getMesh().listPrimitives().map(p=>p.getMaterial().getName());
const triangles=p=>(p.getIndices()?.getCount()??p.getAttribute('POSITION').getCount())/3;
const lamps={
 i3:['BMWi3_HeadlightLens','BMWi3_HeadLightLED','BMWi3_AmberIndicator','BMWi3_RedLampTailLens','BMWi3_RedLampBrakeLens','BMWi3_RedLampCenterBrakeOnly'],
 porsche:['PorscheHeadlightLens','PorscheHeadlightLensSecondary','PorscheRedLampTailLens','PorscheRedLampCenterBrakeOnly'],
};
for(const [model,data] of Object.entries(inventory)) test(model+' traffic derivatives retain authored hub pivots, lamps and signed-off budgets',async()=>{
 const source=await readFile(data.source);
 assert.equal(source.length,data.bytes);
 assert.equal(createHash('sha256').update(source).digest('hex'),data.sha256);
 const record={};
 for(const [tier,expected] of Object.entries(data.variants)){
  const binary=await readFile(expected.file);
  assert.equal(binary.length,expected.bytes);
  const root=(await io.readBinary(binary)).getRoot(),nodes=root.listNodes();
  const chassis=nodes.find(n=>/BMW_i3_2021_120Ah|Porsche_992_Traffic/.test(n.getName()));
  assert.equal(chassis.getExtras().nose,'-Z');
  for(const name of lamps[model])assert.ok(materials(chassis).includes(name),name);
  const center=chassis.getMesh().listPrimitives().find(p=>/CenterBrakeOnly/.test(p.getMaterial().getName()));
  assert.ok(center.getAttribute('POSITION').getMin([])[2]>1.50,'isolated center brake lens is at rear');
  assert.deepEqual(center.getMaterial().getEmissiveFactor(),[0,0,0]);
  for(const k of corners){
   const wheel=nodes.find(n=>n.getName()==='Wheel_'+k),brake=nodes.find(n=>n.getName()==='Brake_'+k);
   assert.deepEqual(wheel.getTranslation(),brake.getTranslation());
   assert.deepEqual(wheel.getTranslation(),expected.nodes['Wheel_'+k].pivot);
   assert.deepEqual(wheel.getExtras().axis,[1,0,0]);
   assert.equal(wheel.getExtras().rolling,true);
   assert.equal(brake.getExtras().rolling,false);
   assert.equal(wheel.getExtras().steer,k.startsWith('F'));
   assert.equal(brake.getExtras().steer,k.startsWith('F'));
   assert.ok(wheel.getTranslation()[2]*(k.startsWith('F')?-1:1)>1);
   assert.ok(wheel.getTranslation()[0]*(k.endsWith('L')?-1:1)>.65);
   if(record[k]) assert.deepEqual(wheel.getTranslation(),record[k]);
   else record[k]=wheel.getTranslation();
   const wheelMats=materials(wheel),brakeMats=materials(brake);
   assert.ok(wheelMats.some(m=>/TireRubber|Rubber Rough/.test(m)));
   assert.ok(!wheelMats.some(m=>/BrakeRotor|Rims_red/.test(m)));
   assert.ok(brakeMats.every(m=>/BrakeRotor|Rims_red/.test(m)));
   // Sector-agnostic rolling envelope keeps accidental fender, suspension and
   // opposite-wheel triangles out; centered tire must actually meet the road.
   const ys=[];
   for(const p of wheel.getMesh().listPrimitives()){
    const a=p.getAttribute('POSITION').getArray();
    for(let i=0;i<a.length;i+=3){
     assert.ok(Math.abs(a[i])<.18 && Math.hypot(a[i+1],a[i+2])<.373, 'wheel-only swept footprint');
     ys.push(a[i+1]);
    }
   }
   assert.ok(Math.abs(Math.min(...ys)+wheel.getTranslation()[1])<.001);
  }
  const all=root.listMeshes().flatMap(m=>m.listPrimitives());
  assert.equal(all.reduce((n,p)=>n+triangles(p),0),expected.triangles);
  assert.ok(expected.triangles<(tier==='near'?100000:76000));
  assert.ok(expected.triangles<data.triangles*.55);
  assert.ok(expected.bytes<data.bytes*.77);
  for(const p of all){
   const pos=p.getAttribute('POSITION'),nor=p.getAttribute('NORMAL');
   assert.equal(pos.getCount(),nor.getCount());
   const values=pos.getArray(),normals=nor.getArray();
   for(let i=0;i<values.length;i++)assert.ok(Number.isFinite(values[i])&&Number.isFinite(normals[i]));
   const idx=p.getIndices().getArray();
   for(const id of idx)assert.ok(id<pos.getCount());
  }
 }
 assert.ok(data.variants.low.triangles<data.variants.near.triangles*.86);
});
