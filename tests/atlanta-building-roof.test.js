import test from 'node:test';
import assert from 'node:assert/strict';
import {buildingStyle} from '../src/atlanta-building-style.js';
import {roofProfile} from '../src/atlanta-building-roof.js';
const b={id:'house',ring:[[0,0],[20,0],[20,8],[0,8],[0,0]],tags:{building:'house','roof:shape':'gabled',height:'7 m'}};
test('gable stays on source footprint and below measured overall height',()=>{
 const profile=roofProfile(b,buildingStyle(b));assert.ok(profile.eave<7);
 assert.equal(profile.vertices.length,36);assert.equal(profile.gableWalls.length,18);
 for(let i=0;i<profile.vertices.length;i+=3){assert.ok(profile.vertices[i]>=0&&profile.vertices[i]<=20);assert.ok(profile.vertices[i+1]>=profile.eave&&profile.vertices[i+1]<=7);assert.ok(profile.vertices[i+2]>=0&&profile.vertices[i+2]<=8);}
});
test('hipped ends are roof surfaces; irregular shape does not invent geometry',()=>{
 const h={...b,tags:{...b.tags,'roof:shape':'hipped'}};
 assert.equal(roofProfile(h,buildingStyle(h)).vertices.length,54);
 assert.equal(roofProfile(h,buildingStyle(h)).gableWalls.length,0);
 const irregular={...b,ring:[[0,0],[20,0],[20,8],[4,8],[4,4],[0,4],[0,0]]};
 assert.equal(roofProfile(irregular,buildingStyle(irregular)).vertices.length,0);
});
test('estimated irregular small home roof retains the actual notch and closed shared edges',()=>{
 const h={id:'unlabeled-residential',ring:[[0,0],[12,0],[12,5],[7,5],[7,12],[0,12],[0,0]],tags:{building:'house'}};
 const style=buildingStyle(h),p=roofProfile(h,style);
 assert.equal(style.roofSource,'estimated');assert.equal(p.roofForm,'estimated-hipped-footprint');
 assert.ok(p.eave<style.height);assert.ok(p.vertices.length>0);
 let area=0,max=-Infinity;const heights=new Map();
 for(let i=0;i<p.vertices.length;i+=9){const t=[];for(let j=0;j<9;j+=3){const [x,y,z]=p.vertices.slice(i+j,i+j+3);assert.ok(x>=-1e-7&&x<=12+1e-7&&z>=-1e-7&&z<=12+1e-7);assert.ok(x<=7+1e-7||z<=5+1e-7,'roof crosses actual notch');const k=x.toFixed(6)+','+z.toFixed(6);if(heights.has(k))assert.ok(Math.abs(y-heights.get(k))<1e-7,'shared edge heights');heights.set(k,y);max=Math.max(max,y);t.push([x,z]);}
  const [a,b,c]=t;area+=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2;
 }
 assert.ok(Math.abs(area-(12*5+7*7))<1e-6);assert.ok(Math.abs(max-style.height)<1e-7);
 assert.equal(roofProfile({...h,tags:{building:'house','roof:shape':'gabled'}},buildingStyle({...h,tags:{building:'house','roof:shape':'gabled'}})).vertices.length,0,'explicit unsupported gable is not reinterpreted');
 assert.equal(roofProfile({...h,holes:[[[1,1],[2,1],[2,2],[1,2],[1,1]]]},style).vertices.length,0);
});
test('distant estimated irregular roofs use bounded simpler geometry without exceeding the source height',()=>{
 const h={id:'unlabeled',ring:[[0,0],[12,0],[12,5],[7,5],[7,12],[0,12],[0,0]],tags:{building:'house'}};
 const s=buildingStyle(h),near=roofProfile(h,s),far=roofProfile(h,s,{detail:'far'});
 assert.equal(far.roofForm,'estimated-hipped-footprint');assert.ok(far.vertices.length<near.vertices.length*.5);
 assert.ok(Math.abs(Math.max(...far.vertices.filter((_,i)=>i%3===1))-s.height)<1e-7);
});

test('closed pitched cap does not render a coincident wall-color top under eave triangles',async()=>{
 const {ExtrudeGeometry,Shape,Vector2}=await import('three');const {withoutRoofTopCap}=await import('../src/atlanta-building-roof.js');
 const geo=new ExtrudeGeometry(new Shape([new Vector2(0,0),new Vector2(12,0),new Vector2(12,-8),new Vector2(0,-8)]),{depth:4,bevelEnabled:false});geo.rotateX(-Math.PI/2);
 const body=withoutRoofTopCap(geo);assert.ok(body.attributes.position.count<geo.attributes.position.count);
 assert.equal(body.attributes.position.count,30);assert.equal(body.attributes.uv.count,30);
 const ny=body.attributes.normal;assert.ok(Array.from({length:ny.count},(_,i)=>ny.getY(i)).every(y=>y<.99));assert.ok(Array.from({length:ny.count},(_,i)=>ny.getY(i)).some(y=>y<-.99));
 geo.dispose();body.dispose();
});
