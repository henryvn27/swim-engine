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

// Translated centimetre-grid footprint of an ordinary public mapped retail
// exterior; six source vertices, explicit mapped gable and across orientation.
// The location/name are irrelevant. Maximum redundant point offset 7.8mm.
const publicRetail={id:'source-collinear-retail-fixture',ring:[[0,0],[19.15,-.3],[19.44,18.25],[10.31,18.39],[.29,18.56],[.14,8.74],[0,0]],tags:{building:'retail','building:levels':'2','roof:shape':'gabled','roof:orientation':'across'}};
const polygonArea=ring=>Math.abs(ring.slice(1).reduce((n,b,i)=>n+ring[i][0]*b[1]-b[0]*ring[i][1],0))/2;
function exactProjectedRoof(profile,ring,height){
 const triangles=[];let area=0;
 for(let i=0;i<profile.vertices.length;i+=9){
  const [a,b,c]=[0,3,6].map(j=>profile.vertices.slice(i+j,i+j+3)),delta=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
  assert.ok(delta<0,'all exposed roof faces have upward winding');
  for(const p of [a,b,c])assert.ok(p[1]>=profile.eave-1e-8&&p[1]<=height+1e-8);
  area-=delta/2;triangles.push([a,b,c]);
 }
 assert.ok(Math.abs(area-polygonArea(ring))<1e-7,'exact projected roof area covers original source ring');
 const edges=new Map(),k=p=>p.map(x=>x.toFixed(7)).join(',');
 for(const t of triangles)for(let i=0;i<3;i++){const a=t[i],b=t[(i+1)%3],key=[k(a),k(b)].sort().join('|'),row=edges.get(key)??{a,b,count:0};row.count++;edges.set(key,row);}
 const boundary=[...edges.values()].filter(e=>e.count===1);
 assert.ok([...edges.values()].every(e=>e.count===1||e.count===2),'no overlaid face edge');
 for(let i=1;i<ring.length;i++)for(let j=0;j<=20;j++){
  const t=j/20,a=ring[i-1],b=ring[i],x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
  assert.ok(boundary.some(({a,b})=>{const dx=b[0]-a[0],dz=b[2]-a[2],l=dx*dx+dz*dz;if(l<1e-12)return false;const t=((x-a[0])*dx+(z-a[2])*dz)/l;return t>=-1e-8&&t<=1+1e-8&&Math.hypot(x-a[0]-t*dx,z-a[2]-t*dz)<1e-7;}),'source perimeter has no shifted or omitted edge section');
 }
}
test('actual tagged six-vertex public retail roof preserves original perimeter and height at both detail levels',()=>{
 const s=buildingStyle(publicRetail),near=roofProfile(publicRetail,s),far=roofProfile(publicRetail,s,{detail:'far'});
 assert.equal(near.roofForm,'source-collinear-rectangle');assert.deepEqual(near,far);
 assert.equal(s.heightSource,'estimated from osm levels');assert.equal(near.eave,s.height-Math.min(s.height*.35,19.15*.26));
 assert.ok(near.gableWalls.length>0);
 exactProjectedRoof(near,publicRetail.ring,s.height);
 exactProjectedRoof(roofProfile({...publicRetail,tags:{...publicRetail.tags,'roof:shape':'hipped'}},{...s,roofShape:'hipped'}),publicRetail.ring,s.height);
});
test('strict final-side tolerance abstains for notch, degenerate and unsupported source shapes',()=>{
 const make=(offset,tags={})=>({...publicRetail,ring:[[0,0],[5,offset],[10,0],[10,8],[0,8],[0,0]],tags:{...publicRetail.tags,...tags}});
 for(const offset of [-.009,.009,-.01,.01]){
  const b=make(offset),s=buildingStyle(b),r=roofProfile(b,s);assert.equal(r.roofForm,'source-collinear-rectangle');exactProjectedRoof(r,b.ring,s.height);
 }
 for(const offset of [-.011,.011,.7,-1]){const b=make(offset);assert.equal(roofProfile(b,buildingStyle(b)).vertices.length,0);}
 const duplicated={...publicRetail,ring:[[0,0],[0,0],[10,0],[10,8],[0,8],[0,0]]};assert.equal(roofProfile(duplicated,buildingStyle(duplicated)).vertices.length,0);
 const crossing={...publicRetail,ring:[[0,0],[10,8],[10,4],[10,0],[0,8],[0,0]]};assert.equal(roofProfile(crossing,buildingStyle(crossing)).vertices.length,0);
 const cumulative={...publicRetail,ring:[[0,0],[3,.009],[6,.018],[10,0],[10,8],[0,8],[0,0]]};assert.equal(roofProfile(cumulative,buildingStyle(cumulative)).vertices.length,0,'each omitted point must fit the final side');
 const courtyard={...make(0),holes:[[[1,1],[2,1],[2,2],[1,2],[1,1]]]};assert.equal(roofProfile(courtyard,buildingStyle(courtyard)).vertices.length,0);
 const explicitUnsupported=make(0,{'roof:shape':'pyramidal'});assert.equal(roofProfile(explicitUnsupported,buildingStyle(explicitUnsupported)).vertices.length,0);
});
test('untagged rectangular style fallback does not acquire new source-tagged roof interpretation',()=>{
 const b={...publicRetail,tags:{building:'retail','building:levels':'2'}};assert.equal(roofProfile(b,buildingStyle(b)).vertices.length,0);
});

test('flat cap reuse exactly partitions original nonindexed shell, including a real courtyard',async()=>{
 const THREE=await import('three'),{splitFlatRoofCap}=await import('../src/atlanta-building-roof.js'),{facadeUV}=await import('../src/atlanta-facade-material.js');
 const shape=new THREE.Shape([[0,0],[12,0],[12,-8],[0,-8]].map(q=>new THREE.Vector2(...q)));
 shape.holes.push(new THREE.Path([[2,-2],[4,-2],[4,-4],[2,-4]].map(q=>new THREE.Vector2(...q))));
 const geo=new THREE.ExtrudeGeometry(shape,{depth:6,bevelEnabled:false,steps:1});geo.rotateX(-Math.PI/2);geo.translate(12,3.5,17);
 const cap=splitFlatRoofCap(geo);assert.ok(cap);
 const n=geo.attributes.normal,split=(name,want)=>{const a=geo.attributes[name],rows=[];for(let i=0;i<a.count;i+=3){const top=n.getY(i)>.99&&n.getY(i+1)>.99&&n.getY(i+2)>.99;if(top===want)rows.push(...a.array.slice(i*a.itemSize,(i+3)*a.itemSize));}return rows;};
 for(const name of ['position','normal','uv']){
  assert.deepEqual(Array.from(cap.wall.attributes[name].array),split(name,false));
  assert.deepEqual(Array.from(cap.roof.attributes[name].array),split(name,true));
 }
 assert.equal(cap.wall.attributes.position.count+cap.roof.attributes.position.count,geo.attributes.position.count);
 assert.equal(Math.min(...Array.from({length:cap.roof.attributes.position.count},(_,i)=>cap.roof.attributes.position.getY(i))),9.5);
 let area=0;const p=cap.roof.attributes.position;
 for(let i=0;i<p.count;i+=3){const [a,b,c]=[0,1,2].map(j=>[p.getX(i+j),p.getZ(i+j)]),cross=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);assert.ok(cross<0);area-=cross/2;}
 assert.ok(Math.abs(area-92)<1e-8,'exact courtyard hole remains open');
 // After renderer's meter UV transform the retained body still has the same
 // values, and top UVs are unchanged from the original planar roof mapping.
 facadeUV(geo,'brick');facadeUV(cap.wall,'brick');facadeUV(cap.roof,'roof');
 assert.deepEqual(Array.from(cap.wall.attributes.uv.array),split('uv',false));
 const expected=[];for(let i=0;i<p.count;i++)expected.push(p.getX(i)/2,p.getZ(i)/2);
 assert.deepEqual(Array.from(cap.roof.attributes.uv.array),Array.from(Float32Array.from(expected)));
 assert.equal(splitFlatRoofCap(new THREE.PlaneGeometry(3,4)),null,'indexed nonextrusion is not reinterpreted');
 geo.dispose();cap.wall.dispose();cap.roof.dispose();
});
