import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spring760MeasuredGround,spring760FacadeX,buildSpring760Apron,SPRING760_SITE_GROUND} from '../src/atlanta-spring760-site.js';
import {buildAtlantaPavements,createSpring760TerrainClipper} from '../src/atlanta-pavement.js';
import {groundPatchMesh} from '../src/atlanta-site-ground.js';
import {prepareGroundIndex,meshHeightNear} from '../src/atlanta-physical-region.js';
const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/atlanta-spring760-public-road.json',import.meta.url)));
const mesh=v=>prepareGroundIndex({vertices:Float32Array.from(v),indices:Uint32Array.from({length:v.length/3},(_,i)=>i)});
const road=mesh(fixture.pieces.flatMap(p=>p.vertices));
const coarse=()=>-5.4;
const ground=(x,z)=>{
 const y=SPRING760_SITE_GROUND.fineGroundAt(coarse,x,z),r=meshHeightNear([road],x,z,y,2);
 return r==null?y:Math.min(y,r-.20);
};
test('760 Spring class-2 sampler is supported, geographically bounded and does not alter road profiles',()=>{
 const q=spring760MeasuredGround(-164,-2939);
 assert.ok(q&&Math.abs(q.height+4.39)<.001&&q.nearest===0);
 assert.equal(spring760MeasuredGround(-170,-2939),null);
 assert.equal(spring760MeasuredGround(-164,-2800),null);
 assert.equal(SPRING760_SITE_GROUND.fineGroundAt(coarse,1456,-632),-5.4);
 assert.equal(buildSpring760Apron([],ground).triangles.length,0);
});
test('actual mapped Spring road: measured apron has no unsupported rows and exact shared road edge',()=>{
 const before=JSON.stringify(fixture.pieces),r=buildSpring760Apron(fixture.pieces,ground),rows=new Map();
 assert.ok(r.rows>150);assert.equal(r.unsupported,0);assert.equal(JSON.stringify(fixture.pieces),before);
 for(const t of r.triangles)for(const p of t){const k=p[2].toFixed(5),a=rows.get(k);if(!a||p[0]>a[0])rows.set(k,p);}
 for(const [x,y,z] of rows.values()){
  const h=meshHeightNear([road],x+.0005,z,y,1);
  assert.ok(h!=null&&Math.abs(h-y)<.002,'exact modeled road edge grade');
 }
});
test('actual 760 public frontage: exact concrete partitions generic path and ground; no projected support hole',()=>{
 const pavement=buildAtlantaPavements(fixture.pieces,fixture.paths,()=>-4.55,{groundAt:ground});
 assert.ok(pavement.stats.spring760ApronTriangles>4000);assert.equal(pavement.stats.spring760UnsupportedRows,0);
 const a=mesh(pavement.spring760Apron),curb=mesh(pavement.curb),other=mesh([...pavement.sidewalk,...pavement.walkway,...pavement.brickWalkway,...pavement.verge,...pavement.concreteWalkway.slice(0,-pavement.spring760Apron.length)]);
 const original=groundPatchMesh({x0:-170,z0:-2978,width:11,height:40,spacing:2},ground),land=prepareGroundIndex(createSpring760TerrainClipper(pavement)(original));
 let count=0,missing=0,overlap=0,under=0,noSupport=0;
 for(let z=-2975.45;z<-2903;z+=.4)for(let x=-169.43;x<-150;x+=.4){
  const r=meshHeightNear([road],x,z,-4.6,5),g=meshHeightNear([land],x,z,-4.6,5),p=meshHeightNear([a],x,z,-4.6,5),w=meshHeightNear([other],x,z,-4.6,5),c=meshHeightNear([curb],x,z,-4.6,5);
  if(r==null&&g==null&&p==null&&w==null&&c==null)noSupport++;
  if(z>-2973.2&&z<-2908.0&&x>spring760FacadeX(z)+.1&&r==null&&c==null&&x<-157.0){
   count++;if(p==null)missing++;
   if(p!=null&&w!=null)overlap++;
   if(p!=null&&g!=null&&g>p+.005)under++;
  }
 }
 assert.ok(count>2500);assert.equal(noSupport,0);assert.equal(missing,0);assert.equal(overlap,0);assert.equal(under,0);
 assert.ok(meshHeightNear([land],-169,-2950,-5.4,5)!=null);
});
