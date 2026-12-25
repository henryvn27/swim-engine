import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {createAtlantaLandmark,landmarkFrame,ATLANTA_LANDMARKS} from '../src/atlanta-landmarks.js';
import {EDGEWOOD_537_ID,EDGEWOOD_537_PUBLIC_FRONTAGE_DATUM,EDGEWOOD_537_ROOF_MEMBRANE,EDGEWOOD_537_MASONRY_TOP,EDGEWOOD_537_RAIL_TOP,EDGEWOOD_537_PALETTE} from '../src/atlanta-edgewood-537-exterior.js';
const record={id:EDGEWOOD_537_ID,ring:[[1631.65,-607.02],[1653.6,-607.68],[1654.34,-583.04],[1632.38,-582.39],[1631.65,-607.02]],tags:{building:'yes'}};
const inspect=(m)=>{const byColor=new Map();let triangles=0;m.traverse(o=>{if(!o.isMesh)return;const a=o.geometry.attributes.position,hex=o.material.color.getHex(),rows=byColor.get(hex)??[];for(let i=0;i<a.count;i++)rows.push([a.getX(i),a.getY(i),a.getZ(i)]);byColor.set(hex,rows);triangles+=a.count/3;});return {byColor,triangles};};
const max=(a,k)=>Math.max(...a.map(p=>p[k])),min=(a,k)=>Math.min(...a.map(p=>p[k]));
test('537 public industrial shell keeps its exact external mass and measured roof/estimated public rail',()=>{
 const f=landmarkFrame(record.ring),near=createAtlantaLandmark(record,()=>EDGEWOOD_537_PUBLIC_FRONTAGE_DATUM,{detail:'near'}),far=createAtlantaLandmark(record,()=>EDGEWOOD_537_PUBLIC_FRONTAGE_DATUM,{detail:'far'});
 assert.ok(Math.abs(f.w-21.97)<.02&&Math.abs(f.d-24.65)<.02);assert.equal(near.position.y,EDGEWOOD_537_PUBLIC_FRONTAGE_DATUM);assert.deepEqual(near.userData.footprint,record.ring);
 assert.equal(ATLANTA_LANDMARKS[record.id].height,EDGEWOOD_537_RAIL_TOP);assert.match(near.userData.name,/public commercial exterior/);assert.doesNotMatch(near.userData.name,/Biggerstaff|Roux/);
 const colors=EDGEWOOD_537_PALETTE,n=inspect(near),g=inspect(far);for(const q of [n,g]){
  const roof=q.byColor.get(colors.roof),rail=q.byColor.get(colors.rail),brick=q.byColor.get(colors.brick),cap=q.byColor.get(colors.cap);assert.ok(roof&&rail&&brick&&cap);
  assert.ok(Math.abs(max(roof,1)-EDGEWOOD_537_ROOF_MEMBRANE)<.001);assert.ok(Math.abs(max(cap,1)-EDGEWOOD_537_MASONRY_TOP)<.001);assert.ok(Math.abs(max(rail,1)-EDGEWOOD_537_RAIL_TOP)<.001);
  assert.ok(Math.abs(min(brick,0)+f.w*.5)<.10&&Math.abs(max(brick,0)-f.w*.5)<.10);
  assert.ok(Math.abs(min(brick,2)+f.d*.5)<.13&&Math.abs(max(brick,2)-f.d*.5)<.13);
  const glazing=q.byColor.get(colors.glass),transom=q.byColor.get(colors.transom);assert.ok(glazing&&transom);
  assert.ok(max(glazing,2)<-f.d/2+.02&&max(transom,2)<-f.d/2+.02,'glazing only outward-facing north facade');
  assert.ok(min(glazing,1)>.15&&max(glazing,1)<3.1);assert.ok(min(transom,1)>3.04&&max(transom,1)<4.65);
  const ranges=[];assert.equal(glazing.length,108,'three separate glazing boxes');for(let i=0;i<glazing.length;i+=36){const rows=glazing.slice(i,i+36);ranges.push([min(rows,0),max(rows,0)]);}ranges.sort((a,b)=>a[0]-b[0]);assert.ok(ranges[1][0]-ranges[0][1]>.8&&ranges[2][0]-ranges[1][1]>.8,'three distinct industrial bays divided by brick piers');
 }
 assert.ok(n.triangles<11000&&g.triangles<1000&&n.triangles>g.triangles*3,{n:n.triangles,g:g.triangles});console.log({near:n.triangles,far:g.triangles});
});
