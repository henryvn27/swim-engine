import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import * as THREE from 'three';
import {elevationSampler} from '../src/atlanta-terrain.js';
import {ATLANTA_LANDMARKS,EDGEWOOD_485_PUBLIC_FRONTAGE_DATUM,EDGEWOOD_487_PUBLIC_FRONTAGE_DATUM,EDGEWOOD_489_PUBLIC_FRONTAGE_DATUM,landmarkFrame,createAtlantaLandmark} from '../src/atlanta-landmarks.js';
const records=JSON.parse(fs.readFileSync(new URL('../public/atlanta-data/buildings.json',import.meta.url)));
const outside=JSON.parse(fs.readFileSync(new URL('./fixtures/atlanta-public-landmark-footprints.json',import.meta.url)));
const cafe=JSON.parse(fs.readFileSync(new URL('./fixtures/atlanta-501-edgewood-footprint.json',import.meta.url)));
const buildings=new Map([...records,...outside,...cafe].map(b=>[b.id,b]));
function measure(model){let triangles=0,meshes=0;model.traverse(o=>{if(o.isMesh){meshes++;const p=o.geometry.attributes.position;assert(p.count>0&&p.count%3===0);for(let i=0;i<p.array.length;i++)assert(Number.isFinite(p.array[i]));triangles+=p.count/3;const chapinBrick=model.userData.model==='chapin'&&[0x98604d,0xa47057].includes(o.material.color.getHex());if(chapinBrick){assert(o.material.map?.isDataTexture);assert.equal(o.geometry.attributes.uv.count,p.count);assert(!o.material.normalMap);}else assert(!o.material.map&&!o.material.normalMap);}});return{meshes,triangles,box:new THREE.Box3().setFromObject(model,true)};}

test('named landmark sign meshes and full geometry are independent of streaming order',()=>{
 // Actual source-backed landmarks share original stroke glyphs. Constructing
 // courthouse/EY must not alter the next Bill Moore, PCM or Carnegie mesh.
 const ids=['42706711','184803195','42706710','25559294','1300600861','1355836113','234938418','38977297','42706709'];
 const signature=(id,detail)=>{
  const m=createAtlantaLandmark(buildings.get(id),()=>0,{detail}),hash=createHash('sha256');
  m.traverse(o=>{
   if(!o.isMesh)return;
   hash.update(JSON.stringify([o.material.color.getHex(),o.material.emissive?.getHex(),o.position.toArray(),o.quaternion.toArray(),o.scale.toArray()]));
   for(const name of Object.keys(o.geometry.attributes).sort()){
    const a=o.geometry.attributes[name].array;
    hash.update(name);hash.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));
   }
   if(o.geometry.index){const a=o.geometry.index.array;hash.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));}
  });
  m.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
  return hash.digest('hex');
 };
 const orders=[ids,[...ids].reverse(),[ids[3],ids[4],ids[0],ids[2],ids[1],...ids.slice(5)]];
 const baseline=new Map();
 for(const order of orders)for(const id of order)for(const detail of ['near','far']){
  const key=id+':'+detail,h=signature(id,detail);
  if(baseline.has(key))assert.equal(h,baseline.get(key),ATLANTA_LANDMARKS[id].name+' '+detail+' changed with stream order');
  else baseline.set(key,h);
 }
});

test('every named model is keyed to the actual public OSM footprint',()=>{
 for(const [id,profile] of Object.entries(ATLANTA_LANDMARKS)){const record=buildings.get(id);assert(record,'missing OSM '+id);const frame=landmarkFrame(record.ring),s=Math.sin(frame.angle),c=Math.cos(frame.angle);
  for(const [i,[x,z]] of frame.ring.entries()){const worldX=frame.x+c*x-s*z,worldZ=frame.z+s*x+c*z;assert(Math.hypot(worldX-record.ring[i][0],worldZ-record.ring[i][1])<1e-6);}
  assert(profile.name&&profile.heightSource);
 }
 assert.equal(buildings.get('1300600861').tags.name,'Ten Twenty Spring');assert(ATLANTA_LANDMARKS['1300600861'].name.includes('EY'));
 assert.equal(createAtlantaLandmark(records.find(b=>!ATLANTA_LANDMARKS[b.id])),null);
});
test('original mesh near/far silhouettes retain geographic anchoring and bounded GPU cost',()=>{
 let totalNear=0,totalFar=0;
 for(const [id,profile] of Object.entries(ATLANTA_LANDMARKS)){const b=buildings.get(id),height=18.75;const near=createAtlantaLandmark(b,()=>height,{detail:'near'}),far=createAtlantaLandmark(b,()=>height,{detail:'far'});assert(near&&far);assert.equal(near.position.y,profile.visualDatum??height);assert.deepEqual(near.userData.footprint,b.ring);
  const n=measure(near),f=measure(far);const xs=b.ring.map(p=>p[0]),zs=b.ring.map(p=>p[1]);
  assert(n.triangles<=12000&&n.meshes<=18,profile.name+' near budget');assert(f.triangles<=5500&&f.meshes<=18,profile.name+' far budget');
  assert(f.triangles<n.triangles,profile.name+' lower detail');assert(Math.abs(n.box.max.y-(profile.visualDatum??height)-profile.height)<1.5,profile.name+' height');
  assert(Math.abs(n.box.max.y-f.box.max.y)<.5,profile.name+' far roof silhouette');
  const e=profile.siteEnvelope??{west:1.2,east:1.2,north:1.2,south:1.2};for(const {box} of [n,f]){assert(box.min.x>=Math.min(...xs)-e.west&&box.max.x<=Math.max(...xs)+e.east&&box.min.z>=Math.min(...zs)-e.north&&box.max.z<=Math.max(...zs)+e.south,profile.name+' outside mapped footprint bounds');}
  totalNear+=n.triangles;totalFar+=f.triangles;
 }
 console.log({landmarks:Object.keys(ATLANTA_LANDMARKS).length,totalNear,totalFar});
});
test('LOD selects the authored near/far groups rather than duplicate visible masses',()=>{
 const m=createAtlantaLandmark(buildings.get('38977297'));assert(m.isLOD);assert.equal(m.levels.length,2);assert(m.levels[1].distance>=420);
 const camera=new THREE.PerspectiveCamera();camera.position.copy(m.position);camera.position.y+=100;m.updateMatrixWorld(true);camera.updateMatrixWorld(true);m.update(camera);assert(m.levels[0].object.visible&&!m.levels[1].object.visible);
 camera.position.y+=m.levels[1].distance+100;camera.updateMatrixWorld(true);m.update(camera);assert(!m.levels[0].object.visible&&m.levels[1].object.visible);
});

test('source-backed Midtown landmark corrections preserve distinct roof and sign features',()=>{
 const profiles=ATLANTA_LANDMARKS;
 assert.equal(profiles['1001565075'].height,133.2);
 assert.equal(profiles['714119667'].height,118.9);
 assert.equal(profiles['1300600861'].height,389*.3048);
 const create=id=>createAtlantaLandmark(buildings.get(id),()=>0,{detail:'near'});
 const ys=(model,palette)=>{const selected=[];model.traverse(o=>{if(o.isMesh&&palette.includes(o.material.color.getHex())){const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++)selected.push(p.getY(i));}});assert(selected.length);return[Math.min(...selected),Math.max(...selected)];};
 // Actual installer specifies 4ft TECH letters, in four faces at the eaves.
 const letter=ys(create('42706709'),[0xf0e8cb]);assert(Math.abs(letter[1]-letter[0]-4*.3048)<.005);
 // Steel exoskeleton continues above enclosed crown, not an opaque cube.
 const google=create('1001565075'),steel=ys(google,[0xbec7c8]),crownGlass=ys(google,[0x263d4e]);assert(steel[1]-crownGlass[1]>3.9);
 // Public aerial confirms substantial porch overhang west of the OSM
 // enclosed building; both detail levels retain the real site silhouette.
 const k=buildings.get('977377065'),west=Math.min(...k.ring.map(p=>p[0]));
 const nk=measure(create('977377065')).box;
 assert(nk.min.x<west-10&&nk.min.x>=west-16);
});

test('Tech Tower reads TECH, not mirrored HCET, on all four outward-facing sign planes',()=>{
 const model=createAtlantaLandmark(buildings.get('42706709'),()=>0,{detail:'near'});let vertices;
 model.traverse(o=>{if(o.isMesh&&o.material.color.getHex()===0xf0e8cb)vertices=o.geometry.attributes.position;});assert(vertices);
 const all=Array.from({length:vertices.count},(_,i)=>[vertices.getX(i),vertices.getY(i),vertices.getZ(i)]);
 const ys=all.map(v=>v[1]);assert(Math.abs(Math.max(...ys)-Math.min(...ys)-4*.3048)<.005,'four-foot vendor-specified height');
 const inside=(p,a,b,c)=>{const cross=(u,v,w)=>(v[0]-u[0])*(w[1]-u[1])-(v[1]-u[1])*(w[0]-u[0]);const aa=cross(a,b,p),bb=cross(b,c,p),cc=cross(c,a,p);return (aa>=-1e-7&&bb>=-1e-7&&cc>=-1e-7)||(aa<=1e-7&&bb<=1e-7&&cc<=1e-7);};
 for(const [nx,nz] of [[0,1],[0,-1],[1,0],[-1,0]]){
  const depth=v=>v[0]*nx+v[2]*nz,u=v=>v[0]*nz-v[2]*nx,max=Math.max(...all.map(depth)),tri=[];
  for(let i=0;i<all.length;i+=3){const p=all.slice(i,i+3);if(p.every(v=>Math.abs(depth(v)-max)<.01))tri.push(p.map(v=>[u(v),v[1]]));}
  assert(tri.length>12,'all four faces have original lettering geometry');
  const xs=tri.flat().map(v=>v[0]),mid=(Math.min(...xs)+Math.max(...xs))/2;
  const sample=(char,pos,height)=>{const x=mid+(char-1.5)*1.50+pos*.91,y=Math.min(...ys)+height*1.2192;return tri.some(([a,b,c])=>inside([x,y],a,b,c));};
  // T vertical center only; E stem on left; C stem on left; H both stems.
  assert(sample(0,0,.3)&&!sample(0,-.33,.3)&&!sample(0,.33,.3),'T is the leftmost glyph');
  assert(sample(1,-.33,.3)&&!sample(1,.33,.3),'E stem is left facing, not reversed');
  assert(sample(2,-.33,.5)&&!sample(2,.33,.5),'C opening faces right');
  assert(sample(3,-.33,.3)&&sample(3,.33,.3),'H is the rightmost glyph');
 }
});

test('Historic Hill audit accounts for every mapped building in the first block',()=>{
 const ledger=fs.readFileSync(new URL('../docs/atlanta-building-audit.md',import.meta.url),'utf8');
 const ids=records.filter(b=>{const r=b.ring,pts=r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]?r.slice(0,-1):r;
 const x=pts.reduce((s,p)=>s+p[0],0)/pts.length,z=pts.reduce((s,p)=>s+p[1],0)/pts.length;return Math.hypot(x+684,z+2591)<170;}).map(b=>b.id);
 assert.equal(ids.length,21);for(const id of ids)assert(ledger.includes('| '+id+' |'),'queued or modeled '+id);
 for(const id of ['42706705','42706710','42706702','42706703'])assert(ATLANTA_LANDMARKS[id]);
 assert(ATLANTA_LANDMARKS['269885907'].name.includes('identity uncertain'),'unnamed structure must not be falsely identified');assert(ATLANTA_LANDMARKS['269885907'].height<.3,'no invented raised building where lidar indicates ground');
});

test('historic public entrance and portico are exposed, not occluded by the footprint mass',()=>{
 // CPU raycasts select the first actual rendered surface in the south-facing
 // exterior; this catches the visually discovered hidden-door/column defect.
 const visible=(id,x,y)=>{
  const m=createAtlantaLandmark(buildings.get(id),()=>0,{detail:'near'});
  m.position.set(0,0,0);m.rotation.y=0;m.updateMatrixWorld(true);
  return new THREE.Raycaster(new THREE.Vector3(x,y,100),new THREE.Vector3(0,0,-1)).intersectObject(m,true)[0]?.object.material.color.getHex();
 };
 assert.equal(visible('42706710',.35,3.2),0x506364,'Carnegie entrance glass');
 for(const x of [-2.85,2.85])assert.equal(visible('42706710',x,5),0xe5dbc4,'Carnegie limestone columns');
 assert.equal(visible('42706703',.20,2.2),0x506364,'Lyman entrance glass');
 for(const x of [-.55,.55])assert.equal(visible('42706703',x,7),0x506364,'Lyman central upper windows');
});

test('second Historic Hill cohort has individually visible public entrance and facade geometry',()=>{
 const visible=(id,axis,sign,u,y)=>{
  const m=createAtlantaLandmark(buildings.get(id),()=>0,{detail:'near'});assert(m);
  m.position.set(0,0,0);m.rotation.y=0;m.updateMatrixWorld(true);
  const origin=axis==='x'?[sign*100,y,u]:[u,y,sign*100],direction=axis==='x'?[-sign,0,0]:[0,0,-sign];
  return new THREE.Raycaster(new THREE.Vector3(...origin),new THREE.Vector3(...direction)).intersectObject(m,true)[0]?.object.material.color.getHex();
 };
 assert.equal(visible('42830543','x',-1,3,5.5),0x506364,'Savant west-facing window');
 assert.equal(visible('42830610','x',1,1.6,2),0x506364,'Swann courtyard entrance');
 for(const z of [-1.875,5.475])assert.equal(visible('42830610','x',1,z,5),0xd2c5ae,'Swann portico outer columns');
 assert.equal(visible('42830641','x',-1,.2,2.15),0x506364,'Chapin west entrance');
 assert.equal(visible('42706690','z',1,17.8,4.4),0x9ba59b,'Holland glass-block opening');
});

test('third cohort photographed west/north main entry and historic/modern facade surfaces are exposed',()=>{
 const ray=(id,p,d)=>{
  const m=createAtlantaLandmark(buildings.get(id),()=>0,{detail:'near'});
  m.position.set(0,0,0);m.rotation.y=0;m.updateMatrixWorld(true);
  return new THREE.Raycaster(new THREE.Vector3(...p),new THREE.Vector3(...d)).intersectObject(m,true)[0]?.object.material.color.getHex();
 };
 assert.equal(ray('42706711',[-100,2.2,.3],[1,0,0]),0x506364);
 assert.equal(ray('42706711',[-100,5,1.2],[1,0,0]),0x506364);
 assert.equal(ray('177021936',[6.3,5.8,-100],[0,0,1]),0x506364);
 assert.equal(ray('177021936',[-8.3,5,-100],[0,0,1]),0x889095);
 assert.equal(ray('177021936',[-6.4,3.0,-100],[0,0,1]),0x4d6066,'modern gray-blue cladding is exposed between louver bands');
});

test('north and Cherry Street photos produce exposed entry/facade surfaces and separate measured roof masses',()=>{
 const ray=(id,p,d,answer='color')=>{
  const m=createAtlantaLandmark(buildings.get(id),()=>0,{detail:'near'});
  m.position.set(0,0,0);m.rotation.y=0;m.updateMatrixWorld(true);
  const h=new THREE.Raycaster(new THREE.Vector3(...p),new THREE.Vector3(...d)).intersectObject(m,true)[0];
  return answer==='y'?h?.point.y:h?.object.material.color.getHex();
 };
 assert.equal(ray('42830677',[-100,2.1,.35],[1,0,0]),0x506364);
 assert.equal(ray('42830677',[-100,6.8,10.7],[1,0,0]),0x506364);
 assert.equal(ray('179212361',[4.9,1.9,100],[0,0,-1]),0x4e666b);
 assert.equal(ray('179212361',[8,6,100],[0,0,-1]),0x506364);
 assert.equal(ray('179212361',[-8,5.1,100],[0,0,-1]),0x4e666b);
 assert.equal(ray('42831047',[100,3.2,32.9],[-1,0,0]),0x506364);
 assert.equal(ray('42831047',[100,5.1,-27.65],[-1,0,0]),0x506364);
 assert.equal(ray('42831050',[100,2.1,17.5],[-1,0,0]),0x506364);
 for(const [x,z,h] of [[-13.82,0,8.14],[9.79,0,16.3],[0,32.82,19.8]])assert(Math.abs(ray('42831047',[x,100,z],[0,-1,0],'y')-h)<.03);
 for(const [x,z,h] of [[-6.6,-.95,11.74],[10.45,-1,15.82]])assert(Math.abs(ray('179212361',[x,100,z],[0,-1,0],'y')-h)<.03);
});

test('all initial Historic Hill footprint IDs have explicit authored or unresolved semantics',()=>{
 const ledger=fs.readFileSync(new URL('../docs/atlanta-building-audit.md',import.meta.url),'utf8');
 const keys=[...ledger.matchAll(/^\| (\d+) \| \d+ m \|/gm)].map(m=>m[1]);
 assert.equal(keys.length,21);for(const id of keys)assert(ATLANTA_LANDMARKS[id],id+' must not remain generic');
 assert(ATLANTA_LANDMARKS['42706712'].openStructure);
});

test('remaining public Bobby Dodd stands have distinct measured decks and unoccluded field at real scale',()=>{
 const id='245699027',b=buildings.get(id),base=279.419279965;
 assert.equal(ATLANTA_LANDMARKS[id].openStructure,true);
 for(const detail of ['near','far']){
  const m=createAtlantaLandmark(b,()=>base-300,{detail});m.updateMatrixWorld(true);
  const hit=(x,z)=>new THREE.Raycaster(new THREE.Vector3(x,100,z).applyMatrix4(m.matrixWorld),new THREE.Vector3(0,-1,0)).intersectObject(m,true)[0].point.y+300;
  for(const [x,z,e] of [[5.278,23.619,279.323],[0,0,279.312],[5.278,-30,279.312],[5.278,76,279.312],[45,20,281.81],[73,20,299.6],[0,-60,289.07],[0,-90,310.1],[0,90,282.0]])assert(Math.abs(hit(x,z)-e)<.8,`${detail}: ${x},${z}`);
  // No accidental full-height block at the actual measured pitch center.
  const world=new THREE.Raycaster(new THREE.Vector3(-515.915,100,-2595.165),new THREE.Vector3(0,-1,0)).intersectObject(m,true)[0];
  assert(Math.abs(world.point.y+300-279.323)<.04);
 }
});

test('stadium corners and northwest fan are continuous, while the aerial-confirmed north deck extension is exposed',()=>{
 const base=279.419279965,b=buildings.get('245699027');
 for(const detail of ['near','far']){
  const m=createAtlantaLandmark(b,()=>base-300,{detail});m.position.set(0,base-300,0);m.rotation.y=0;m.updateMatrixWorld(true);
  const hit=(x,z)=>new THREE.Raycaster(new THREE.Vector3(x,75,z),new THREE.Vector3(0,-1,0)).intersectObject(m,true)[0]?.point.y+300;
  for(const [x,z,min,max] of [[40,-42,282,285],[43,-40,282,285],[46,-39,283,286],[48,-34,282,285],[52,-33,283,286],[44,82,281,284],[43,85,281,284],[39,88,280,284],[35,90,281,284],[-41,-54,285,289],[-52,-79,302,306],[-60,-82,305,308],[39,-90,308,311]]){
   const y=hit(x,z);assert(y>min&&y<max,`${detail} deck surface at ${x},${z} = ${y}`);
  }
 }
 // Ongoing replacement has an open board frame above the Wardlaw roof,
 // rather than the former giant opaque screen seen from North Avenue.
 const m=createAtlantaLandmark(buildings.get('42706714'),()=>0,{detail:'near'});m.position.set(0,0,0);m.rotation.y=0;m.updateMatrixWorld(true);
 const ray=new THREE.Raycaster(new THREE.Vector3(.85,20.4,100),new THREE.Vector3(0,0,-1)).intersectObject(m,true);
 assert.equal(ray.length,0,'open structural screen frame, not solid wall');
});

test('both stadium end zones have upright original lettering rather than reflected glyphs',()=>{
 const b=buildings.get('245699027'),m=createAtlantaLandmark(b,()=>0,{detail:'near'});
 m.position.set(0,0,0);m.rotation.y=0;m.updateMatrixWorld(true);
 const angle=.00898636,c=Math.cos(angle),s=Math.sin(angle),fx=5.278237736,fz=23.619398351;
 const sample=(dir,index,u,v)=>{
  const x=dir*(index*(2.65+.52)-(('GEORGIA TECH'.length*(2.65+.52)-.52)/2)+u*2.65);
  // Top of a glyph must be farther north on the north end zone, and
  // farther south on the south end zone: a true half-turn, never reflection.
  const z=-dir*(109.728/2-4.5+(v-.5)*4.8);
  const p=[fx+c*x-s*z,fz+s*x+c*z];
  return new THREE.Raycaster(new THREE.Vector3(p[0],20,p[1]),new THREE.Vector3(0,-1,0)).intersectObject(m,true)[0]?.object.material.color.getHex();
 };
 const gold=0xb6a874;
 for(const dir of [1,-1]){
  // E has left stem, open right side, top/middle/bottom bars in the
  // actual appropriate viewing orientation; R and G have differentiated
  // top/bottom bars. A mirrored or upside-down glyph fails these rays.
  assert.equal(sample(dir,1,0,.25),gold);
  assert.notEqual(sample(dir,1,1,.25),gold);
  assert.equal(sample(dir,1,.75,1),gold);
  assert.equal(sample(dir,1,.70,.5),gold);
  assert.equal(sample(dir,1,.75,0),gold);
  assert.equal(sample(dir,0,1,.20),gold);
  assert.notEqual(sample(dir,0,1,.72),gold);
  assert.equal(sample(dir,0,.72,.43),gold);
 }
});

test('public Druid Hills exterior roof ranges preserve measured scale, notches and distinct roof colors',()=>{
 const g=buildings.get('51305117'),joint=buildings.get('r7192095:0');
 for(const detail of ['near','far']){
  const ray=(b,x,z)=>{const m=createAtlantaLandmark(b,()=>0,{detail});m.position.set(0,0,0);m.rotation.y=0;m.updateMatrixWorld(true);return new THREE.Raycaster(new THREE.Vector3(x,60,z),new THREE.Vector3(0,-1,0)).intersectObject(m,true)[0];};
  const ridge=ray(g,0,-3.955),eave=ray(g,0,-7),annex=ray(g,0,2);
  assert(Math.abs(ridge.point.y+293.845313-309.75)<.25);assert(Math.abs(eave.point.y+293.845313-306.95)<.25);
  assert(Math.abs(annex.point.y+293.845313-308.22)<.1);assert.equal(ray(g,8,5),undefined,'small mapped notch stays unfilled');
  for(const [x,z,min,max,col] of [[-52.1,0,306.55,306.75,0x82847a],[-46,9.8,306.55,306.75,0x82847a],[-35,-10,303.2,303.3,0x9a9c92],[-14,6.8,306.7,306.9,0x88897e],[-22,-1.5,305.9,306.1,0x88897e],[17.6,5,307.45,307.65,0x74766e],[45,8.2,306.2,306.4,0x85867a],[60,11.4,303.75,303.95,0x85867a]]){
   const h=ray(joint,x,z);assert(h.point.y+293.518933>=min&&h.point.y+293.518933<=max);assert.equal(h.object.material.color.getHex(),col);
  }
  assert.equal(ray(joint,5,-15),undefined,'composite notch stays empty');
  assert(Math.abs(ray(joint,-3.65,4.7).point.y+293.518933-307.9)<.05);
 }
});

test('source-oriented campus roof planes cover exact composite without holes, overlaps or LOD slope jitter',()=>{
 const b=buildings.get('r7192095:0'),f=landmarkFrame(b.ring);
 const expected=Math.abs(f.ring.reduce((sum,a,i)=>{const q=f.ring[(i+1)%f.ring.length];return sum+a[0]*q[1]-a[1]*q[0]},0))/2;
 const roofColors=new Set([0x82847a,0x9a9c92,0x88897e,0x74766e,0x85867a]),proofs=[];
 for(const detail of ['near','far']){
  const m=createAtlantaLandmark(b,()=>0,{detail});let area=0,surfaces=[],slopes=new Set();
  m.traverse(o=>{if(!o.isMesh||!roofColors.has(o.material.color.getHex()))return;const p=o.geometry.attributes.position;
   for(let i=0;i<p.count;i+=3){
    const xyz=j=>[p.getX(j),p.getY(j),p.getZ(j)],a=xyz(i),b=xyz(i+1),c=xyz(i+2),det=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
    area+=Math.abs(det)/2;surfaces.push(...a,...b,...c);
    if(Math.abs(det)<.002)continue;
    const dx=((b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]))/det;
    const dz=((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))/det;
    assert.ok(Math.min(Math.abs(dx),Math.abs(dz))<.005,'each exact facet tilts on its selected ridge axis');
    slopes.add([Math.round(dx*1000),Math.round(dz*1000)].join(','));
   }
  });
  assert.ok(Math.abs(area-expected)<.01,'exact projected roof coverage');
  assert.ok(slopes.size<36,'only deliberate planar ridge slopes, not a dense fan of jagged triangle normals');
  proofs.push(surfaces);
 }
 assert.deepEqual(proofs[0],proofs[1],'roof planes are identical at both LODs');
});

test('Ponce City Market rooftop name reads from the evidenced outside face in both LODs',()=>{
 const word='PONCE CITY MARKET',h=4.8768/1.12,w=h*.62,step=w*1.23,start=-(word.length-1)*step*.5-w*.5,y0=312.65-274.990777+1.45;
 for(const detail of ['near','far']){
  const m=createAtlantaLandmark(buildings.get('184803195'),()=>0,{detail});
  m.position.set(0,0,0);m.rotation.y=0;m.updateMatrixWorld(true);
  const signs=[];m.traverse(o=>{if(o.isMesh&&o.material.color.getHex()===0xa83332)signs.push(o);});
  // Public courtyard photograph: observer on +Z sees increasing X to
  // their right, irrespective of the negative local Z of the sign itself.
  const sample=(i,u,v)=>new THREE.Raycaster(new THREE.Vector3(-27+start+i*step+u*w,y0+v*h,100),new THREE.Vector3(0,0,-1)).intersectObjects(signs).length>0;
  assert(sample(0,0,.25)&&!sample(0,1,.25),detail+' first letter P has left stem only below its bowl');
  assert(sample(word.length-1,.5,.25)&&!sample(word.length-1,0,.25),detail+' final letter T has central stem');
 }
});

test('Ponce City Market uses measured historic roof plates, actual tower and separate outdoor structures',()=>{
 const base=274.990777,main=buildings.get('184803195'),court=buildings.get('619595557'),canopy=buildings.get('1365544414'),shed=buildings.get('223977988');
 assert.equal(ATLANTA_LANDMARKS['184803195'].authoredFoundation,true);assert.equal(ATLANTA_LANDMARKS['1365544414'].openStructure,true);assert.equal(ATLANTA_LANDMARKS['223977988'].openStructure,true);
 const ray=(m,x,z)=>new THREE.Raycaster(new THREE.Vector3(x,100,z),new THREE.Vector3(0,-1,0)).intersectObject(m,true)[0];
 const local=(b,detail)=>{const m=createAtlantaLandmark(b,()=>0,{detail});m.position.set(0,0,0);m.rotation.y=0;m.updateMatrixWorld(true);return m};
 for(const detail of ['near','far']){
  const m=local(main,detail);
  for(const [x,z,mAbs] of [[-10.5,-63.2,312.98],[-60,0,310.01],[60,25,309.91]])assert.ok(Math.abs(ray(m,x,z).point.y+base-mAbs)<.10);
  // Courtyard was previously a false 69×46m duplicated lawn block.
  assert.equal(ray(m,-19,2),undefined);
  const ys=[],roof=[];m.traverse(o=>{if(!o.isMesh)return;const hex=o.material.color.getHex(),p=o.geometry.attributes.position;for(let i=0;i<p.count;i++){if(hex===0xa83332)ys.push(p.getY(i));if(hex===0xb9c3bd)roof.push(p.getY(i));}});
  assert.ok(Math.abs(Math.max(...roof)+base-341.08)<.01,'measured tower apex');
  assert.ok(Math.abs(Math.max(...ys)-Math.min(...ys)-4.8768)<.06,'manufacturer-confirmed overall letter height');
  const min=new THREE.Box3().setFromObject(m,true).min.y+base;assert.ok(min<270.0,'brick extends to measured street foundation');
  assert.ok(Math.abs(ray(local(court,detail),0,0).point.y+274.993225-282.40)<.06);
  const open=local(canopy,detail);assert.ok(Math.abs(ray(open,0,0).point.y+274.611717-284.90)<.02);
  assert.equal(new THREE.Raycaster(new THREE.Vector3(3,4,20),new THREE.Vector3(0,0,-1)).intersectObject(open,true).length,0,'open canopy below roof');
  const train=local(shed,detail);assert.ok(Math.abs(ray(train,0,0).point.y+277.120639-290.1)<.02);
  assert.equal(new THREE.Raycaster(new THREE.Vector3(10,9.0,1.5),new THREE.Vector3(-1,0,0)).intersectObject(train,true).length,0,'raised public shelter is open-sided');
 }
});

import {resolveBuildingVolumes} from '../src/atlanta-building-volumes.js';
import {isSolidBuilding} from '../src/atlanta-building-colliders.js';
test('Ponce landmarks do not create a second floating tower or block the public open structures',()=>{
 const main=buildings.get('184803195'),part=buildings.get('335151383');
 const keep=resolveBuildingVolumes([main,part],new Set(Object.keys(ATLANTA_LANDMARKS))).buildings;
 assert.deepEqual(keep.map(b=>b.id),['184803195']);
 assert.equal(isSolidBuilding(buildings.get('1365544414')),false);
 assert.equal(isSolidBuilding(buildings.get('223977988')),false);
});

import {cocaColaFacadeRing} from '../src/atlanta-landmarks.js';
test('Coca-Cola tower preserves measured crown spine and actual deep granite facade relief',()=>{
 const b=buildings.get('536717630'),f=landmarkFrame(b.ring),r=f.ring;
 const signedArea=r.reduce((s,a,i)=>s+a[0]*r[(i+1)%r.length][1]-a[1]*r[(i+1)%r.length][0],0);
 const exterior=cocaColaFacadeRing(r),facades=exterior.map((a,i)=>[a,exterior[(i+1)%exterior.length]]).filter(([a,c])=>Math.hypot(c[0]-a[0],c[1]-a[1])>29),y=3.3+((114.6-3.3)/26)*.55;assert.equal(facades.length,4);
 const bary=(q)=>q.reduce((p,v)=>[p[0]+v[0]/q.length,p[1]+v[1]/q.length],[0,0]);
 for(const detail of ['near','far']){
  const m=createAtlantaLandmark(b,()=>0,{detail}),ray=new THREE.Raycaster();m.updateMatrixWorld(true);
  for(const [a,c] of facades){const len=Math.hypot(c[0]-a[0],c[1]-a[1]),dx=(c[0]-a[0])/len,dz=(c[1]-a[1])/len,n=[dz*Math.sign(signedArea),-dx*Math.sign(signedArea)],bay=(len-1.16)/Math.round(len/3.05);
   function facade(t){const from=m.localToWorld(new THREE.Vector3(a[0]+dx*t+n[0]*8,y,a[1]+dz*t+n[1]*8)),to=m.localToWorld(new THREE.Vector3(a[0]+dx*t,y,a[1]+dz*t));ray.set(from,to.sub(from).normalize());return ray.intersectObject(m,true)[0];}
   const pier=facade(.58+4*bay),window=facade(.58+4.5*bay);assert.equal(pier.object.material.color.getHex(),0xb4aca0);assert.ok(window.distance-pier.distance>.7,'window recess on every long facade');}
  for(const [p,h] of [[[0,0],118.13],[bary(r.slice(5,8)),122.8],[bary(r.slice(17,20)),122.8]]){ray.set(m.localToWorld(new THREE.Vector3(p[0],130,p[1])),new THREE.Vector3(0,-1,0));assert.ok(Math.abs(ray.intersectObject(m,true)[0].point.y-h)<.01);}
 }
});

test('Hampton Inn public exterior retains the measured hipped ridge, higher crown and visible canopy',()=>{
 const b=buildings.get('103769592'),f=landmarkFrame(b.ring);
 for(const detail of ['near','far']){
  const m=createAtlantaLandmark(b,()=>0,{detail}),ray=new THREE.Raycaster();m.updateMatrixWorld(true);
  const top=(x,z)=>{ray.set(m.localToWorld(new THREE.Vector3(x,40,z)),new THREE.Vector3(0,-1,0));return ray.intersectObject(m,true)[0]?.point.y;};
  assert.ok(Math.abs(top(0,0)-19.32)<.03,'main hipped roof');
  assert.ok(Math.abs(top(-f.w/2+2.8,0)-21.75)<.03,'western crown');
  assert.ok(Math.abs(top(0,f.d/2+3)-4.95)<.03,'visible rounded canopy');
  assert.ok(top(0,f.d*.45)<18,'roof slopes toward north/south eaves');
  const signMeshes=[];m.traverse(o=>{if(o.isMesh&&o.material.color.getHex()===0x962c37)signMeshes.push(o);});
  assert.equal(signMeshes.length,1,'one batched public facade inscription');
  signMeshes[0].geometry.computeBoundingBox();const sign=signMeshes[0].geometry.boundingBox;
  assert.ok(sign.max.x<-f.w*.47,'sign only on evidenced short end');
  assert.ok(sign.max.y<16.5,'inscription clears the roof cornice');
  assert.ok(sign.min.z>-f.d*.5&&sign.max.z<f.d*.5,'inscription fits on face');
  // Each independent original letter stroke has to be visible from the
  // short facade, not buried behind its projecting pilasters.
  const vertices=signMeshes[0].geometry.getAttribute('position');assert.equal(vertices.count%36,0);
  for(let i=0;i<vertices.count;i+=36){
   const center=new THREE.Vector3();for(let j=0;j<36;j++)center.add(new THREE.Vector3().fromBufferAttribute(vertices,i+j));center.multiplyScalar(1/36);
   const from=m.localToWorld(center.clone().add(new THREE.Vector3(-10,0,0))),to=m.localToWorld(center.clone());
   ray.set(from,to.sub(from).normalize());assert.equal(ray.intersectObject(m,true)[0]?.object.material.color.getHex(),0x962c37,'every inscription stroke is unobstructed');
  }
  // The public canopy does not become a solid additional building block.
  ray.set(m.localToWorld(new THREE.Vector3(0,1,f.d/2+6.2)),new THREE.Vector3(Math.sin(-f.angle),0,-Math.cos(-f.angle)).normalize());
  const hit=ray.intersectObject(m,true)[0];assert.ok(!hit||hit.distance>5.0);
 }
});

test('unresolved North Avenue office has the classified roof silhouette and continuous street-facing ribbons',()=>{
 const b=buildings.get('536718216'),f=landmarkFrame(b.ring),r=f.ring;
 assert.ok(ATLANTA_LANDMARKS[b.id].name.includes('unresolved'));
 const area=r.reduce((s,a,i)=>s+a[0]*r[(i+1)%r.length][1]-a[1]*r[(i+1)%r.length][0],0);
 const [a,c]=[r[3],r[4]],len=Math.hypot(c[0]-a[0],c[1]-a[1]),dx=(c[0]-a[0])/len,dz=(c[1]-a[1])/len,n=[dz*Math.sign(area),-dx*Math.sign(area)];
 for(const detail of ['near','far']){
  const m=createAtlantaLandmark(b,()=>0,{detail}),ray=new THREE.Raycaster();m.updateMatrixWorld(true);
  ray.set(m.localToWorld(new THREE.Vector3(0,60,0)),new THREE.Vector3(0,-1,0));assert.ok(Math.abs(ray.intersectObject(m,true)[0].point.y-47.57)<.02);
  const top=new THREE.Box3().setFromObject(m,true).max.y;assert.ok(Math.abs(top-48.72)<.03);
  const view=(t,y)=>{const p=m.localToWorld(new THREE.Vector3(a[0]+dx*t+n[0]*8,y,a[1]+dz*t+n[1]*8)),q=m.localToWorld(new THREE.Vector3(a[0]+dx*t,y,a[1]+dz*t));ray.set(p,q.sub(p).normalize());return ray.intersectObject(m,true)[0];};
  const floor=(40.8-4.2)/9;
  for(let i=0;i<9;i++){const y=4.2+i*floor;for(const t of [len*.25,len*.55,len*.75]){
   const band=view(t,y+.5),glass=view(t,y+2.0);assert.equal(band.object.material.color.getHex(),0xc1beb7);assert.ok([0x46565b,0x64757a].includes(glass.object.material.color.getHex()));assert.ok(glass.distance>band.distance+.05);
  }}
 }
});

test('Weber SST3 retains measured flat roof, high brick crown and asymmetric street facade',()=>{
 const b=buildings.get('r3178625:0'),f=landmarkFrame(b.ring);
 for(const detail of ['near','far']){
  const m=createAtlantaLandmark(b,()=>0,{detail}),ray=new THREE.Raycaster();m.updateMatrixWorld(true);
  for(const [x,z,height] of [[0,0,10.96],[f.w*.27,-f.d*.39,12.60]]){ray.set(m.localToWorld(new THREE.Vector3(x,18,z)),new THREE.Vector3(0,-1,0));assert.ok(Math.abs(ray.intersectObject(m,true)[0].point.y-height)<.015);}
  for(const [x,colors] of [[-15,[0x3c4b4d,0xd2d0c6]],[-9,[0x3c4b4d,0xd2d0c6]],[0,[0xa06b47,0xb27f56]],[10,[0xa06b47,0xb27f56]]]){
   const p=m.localToWorld(new THREE.Vector3(x,3.5,25)),q=m.localToWorld(new THREE.Vector3(x,3.5,15));ray.set(p,q.sub(p).normalize());assert.ok(colors.includes(ray.intersectObject(m,true)[0].object.material.color.getHex()));
  }
 }
});

test('Corey Tower preserves true 300-foot height and operator-sized north-facing swappable UV screen',async()=>{
 const {COREY_BILLBOARD_SPEC:spec,setCoreyBillboardTexture}=await import('../src/atlanta-landmarks.js');
 const b=buildings.get('88727583'),f=landmarkFrame(b.ring),m=createAtlantaLandmark(b,()=>0);
 assert.equal(m.levels.length,2);m.updateMatrixWorld(true);
 const surfaces=[];m.traverse(o=>{if(o.name===spec.surfaceName)surfaces.push(o);});assert.equal(surfaces.length,2);
 assert.ok(Math.abs(new THREE.Box3().setFromObject(m,true).max.y-91.44)<.005);
 for(const s of surfaces){
  const pos=s.geometry.attributes.position,uv=s.geometry.attributes.uv;assert.equal(pos.count,6);assert.equal(uv.count,6);
  s.geometry.computeBoundingBox();const span=s.geometry.boundingBox.getSize(new THREE.Vector3());assert.ok(Math.abs(span.x-7.62)<1e-5&&Math.abs(span.y-24.384)<1e-5);
  const world=s.getWorldPosition(new THREE.Vector3()),normal=new THREE.Vector3(0,0,1).transformDirection(s.matrixWorld);
  assert.ok(normal.dot(new THREE.Vector3(...[spec.outwardXZ[0],0,spec.outwardXZ[1]]).normalize())>.9999);
  assert.ok(Math.abs(world.y-spec.bottom-spec.height/2)<1e-8);
  const ray=new THREE.Raycaster(world.clone().addScaledVector(normal,30),normal.clone().negate());
  const hits=ray.intersectObject(s.parent,true);assert.equal(hits[0]?.object,s,'display physically in front of housing');
 }
 const t=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1);assert.equal(setCoreyBillboardTexture(m,t),2);
 for(const s of surfaces)assert.equal(s.material.map,t);
 assert.equal(setCoreyBillboardTexture(m,null),2);for(const s of surfaces)assert.equal(s.material.map,null);
 t.dispose();
});

test('public Paideia sign is compact, ground-supported, two-peaked blue name panel independent of buildings or access',async()=>{
 const {createPaideiaPublicSign,PAIDEIA_PUBLIC_SIGN:p}=await import('../src/atlanta-landmarks.js');
 assert.equal(createPaideiaPublicSign(),null,'do not render an unverified geographic placement');
 const m=createPaideiaPublicSign({assetReview:true});
 assert.equal(m.position.y,0);assert.equal(m.userData.visualOnly,true);assert.equal(m.userData.placementVerified,false);
 m.updateMatrixWorld(true);let ray=new THREE.Raycaster();const front=(x,y)=>{const a=m.localToWorld(new THREE.Vector3(x,y,3)),b=m.localToWorld(new THREE.Vector3(x,y,0));ray.set(a,b.sub(a).normalize());return ray.intersectObject(m,true)[0];};
 for(const x of [-1.86,-.91])assert.equal(front(x,1.60)?.object.material.color.getHex(),0x214d9a);
 assert.equal(front(1.2,1.60),undefined,'flat right edge');
 assert.equal(front(0,.80)?.object.material.color.getHex(),0x214d9a);
 assert.ok(Math.abs(new THREE.Box3().setFromObject(m,true).max.y-1.86)<.02);
 assert.ok(new THREE.Box3().setFromObject(m,true).min.y<0);
});

test('North Avenue public exterior roof masses preserve measured different heights and approximate facade rhythm',()=>{
 const data=JSON.parse(fs.readFileSync(new URL('./fixtures/atlanta-north-ave-exterior-metrics.json',import.meta.url)));
 assert.equal(data.classCounts['6'],29168);
 const hit=(object,x,z)=>{object.updateMatrixWorld(true);const p=object.localToWorld(new THREE.Vector3(x,100,z));return new THREE.Raycaster(p,new THREE.Vector3(0,-1,0)).intersectObject(object,true)[0]?.point.y;};
 for(const detail of ['near','far']){
  const north=createAtlantaLandmark(buildings.get('r4041025:0'),()=>0,{detail});
  const east=createAtlantaLandmark(buildings.get('43891014'),()=>0,{detail});
  assert.ok(Math.abs(hit(north,23,-4)-39.56)<.05);
  assert.ok(Math.abs(hit(east,0,0)-48.28)<.05);
  assert.ok(hit(north,23,28)>35&&hit(north,-20,-43)<24&&hit(north,0,14)<24);
  assert.ok(hit(east,0,30)>45&&hit(east,0,-30)>45);
 }
});

test('Fox Theatre street marquee is on the east Peachtree edge, not the rear service facade',()=>{
 const b=buildings.get('208355446'),profile=ATLANTA_LANDMARKS[b.id];
 assert.equal(profile.height,35.8,'high exterior roof survey return');
 for(const detail of ['near','far']){
  const model=createAtlantaLandmark(b,()=>0,{detail}),byColor=(hex)=>{const out=[];model.traverse(o=>{if(o.isMesh&&o.material.color.getHex()===hex){const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++)out.push([p.getX(i),p.getY(i),p.getZ(i)]);}});return out;};
  const red=byColor(0xa92831),letter=byColor(0xf6e8af),copper=byColor(0x7a8e81);
  assert(red.length&&letter.length&&copper.length);
  assert(red.every(p=>p[0]>50),'main sign and entrance project east');
  assert(letter.every(p=>p[0]>54&&p[0]<56.3),'both sign faces are at Peachtree');
  assert(letter.some(p=>p[2]<-6.2)&&letter.some(p=>p[2]>-5.6),'north and south sign face letter relief');
  assert(Math.min(...letter.map(p=>p[0]))>53.4,'face clears the east masonry cornice');
  assert(Math.max(...letter.map(p=>p[1]))<18.5 && Math.min(...letter.map(p=>p[1]))>9.8,'top and bottom letters clear the decorative sign surround');
  assert(copper.every(p=>p[1]>19&&p[2]>19),'copper onion dome sits at south Ponce frontage');
  const box=measure(model).box;assert(Math.abs(box.max.y-35.8)<.02);
 }
});

test('Georgian Terrace separates the historic curved body and high glazed 1991 addition',()=>{
 const b=buildings.get('886041064'),profile=ATLANTA_LANDMARKS[b.id];
 assert.equal(profile.height,78.9);
 for(const detail of ['near','far']){
  const m=createAtlantaLandmark(b,()=>0,{detail});const box=measure(m).box;assert(Math.abs(box.max.y-78.9)<.02);
  const materials=new Map();m.traverse(o=>{if(o.isMesh){const hex=o.material.color.getHex(),p=o.geometry.attributes.position,ys=materials.get(hex)??[];for(let i=0;i<p.count;i++)ys.push(p.getY(i));materials.set(hex,ys)}});
  assert(Math.max(...materials.get(0x49667a))>68,'distinct high glazed connector');
  const brick=materials.get(0xa79a81);assert(brick.some(y=>Math.abs(y-37.31)<.03)&&brick.some(y=>Math.abs(y-68.20)<.03),'lower historic and higher modern roof masses');
 }
});

test('Hotel Indigo has a stone base, brick upper facade and open Peachtree canopy',()=>{
 const b=buildings.get('208355682'),profile=ATLANTA_LANDMARKS[b.id];assert.equal(profile.height,45.67);
 for(const detail of ['near','far']){
  const model=createAtlantaLandmark(b,()=>0,{detail});
  const box=measure(model).box;assert(Math.abs(box.max.y-45.67)<.02);
  const stone=[],blue=[],brick=[];
  model.traverse(o=>{if(o.isMesh){const p=o.geometry.attributes.position,hex=o.material.color.getHex(),arr=hex===0xc4bdb0?stone:hex===0x345d9d?blue:hex===0x866357?brick:null;if(arr)for(let i=0;i<p.count;i++)arr.push([p.getX(i),p.getY(i),p.getZ(i)]);}});
  assert(stone.length&&blue.length&&brick.length);
  assert(!stone.some(([x,y])=>x<-9.3&&y>.25),'open street canopy is not filled with masonry');
  assert(blue.every(([x,y])=>x<-9&&y>=3.7&&y<4.6),'awning remains above the public entrance');
  assert(brick.every(([,y])=>y>=7.3),'stone base remains distinct from brick stories');
 }
});

test('lilli Midtown retains source-height roof setback and projecting white facade frames in both LODs',()=>{
 const id='886041059',b=buildings.get(id);assert.equal(ATLANTA_LANDMARKS[id].height,90.5);
 for(const detail of ['near','far']){
  const model=createAtlantaLandmark(b,()=>0,{detail}),box=measure(model).box;
  assert.ok(Math.abs(box.max.y-90.5)<.02);
  const surfaces=new Map();model.traverse(o=>{if(o.isMesh){const p=o.geometry.attributes.position,hex=o.material.color.getHex(),arr=surfaces.get(hex)??[];for(let i=0;i<p.count;i++)arr.push([p.getX(i),p.getY(i),p.getZ(i)]);surfaces.set(hex,arr);assert.equal(o.material.transparent,false);}});
  const white=surfaces.get(0xf1eee5),dark=surfaces.get(0x304b5d),glass=surfaces.get(0x7897a8);
  assert(white.length&&dark.length&&glass.length);
  assert(white.some(p=>Math.abs(p[1]-5.55)<.05)&&white.some(p=>Math.abs(p[1]-89.86)<.05));
  assert(dark.some(p=>p[1]>60)&&glass.some(p=>p[1]>84));
  assert(Math.max(...white.map(p=>p[2]))>Math.max(...glass.filter(p=>p[1]>84).map(p=>p[2]))+1,'upper mass has real roof setback');
 }
});

test('715 Peachtree concrete fins stand in front of glass and its roof is not clipped by a co-planar dark core',()=>{
 const b=buildings.get('234938708');assert.equal(ATLANTA_LANDMARKS[b.id].height,44.85);
 for(const detail of ['near','far']){
  const m=createAtlantaLandmark(b,()=>0,{detail});m.updateMatrixWorld(true);
  const hit=(x,y,z,d)=>{const p=m.localToWorld(new THREE.Vector3(x,y,z)),q=m.localToWorld(new THREE.Vector3(x+d[0],y+d[1],z+d[2]));return new THREE.Raycaster(p,q.sub(p).normalize()).intersectObject(m,true)[0];};
  const fin=hit(-43,13.3,0,[1,0,0]),glass=hit(-43,13.3,2,[1,0,0]);
  assert.equal(fin?.object.material.color.getHex(),0xd9d7d0);assert.equal(glass?.object.material.color.getHex(),0x506b78);
  assert.ok(glass.distance-fin.distance>.75,'deep physical exterior reveal');
  const roof=hit(-25,60,12,[0,-1,0]);assert.equal(roof?.object.material.color.getHex(),0x918b7c);
  assert.ok(Math.abs(roof.point.y-39.79)<.015);
  assert.ok(Math.abs(measure(m).box.max.y-44.85)<.02);
 }
});

test('Crest public exterior preserves separate surveyed podium, cross wings and high central volume',()=>{
 const b=buildings.get('234938416');assert.equal(ATLANTA_LANDMARKS[b.id].height,63.94);
 for(const detail of ['near','far']){
  const m=createAtlantaLandmark(b,()=>0,{detail});m.updateMatrixWorld(true);
  const roof=(x,z)=>new THREE.Raycaster(m.localToWorld(new THREE.Vector3(x,100,z)),new THREE.Vector3(0,-1,0)).intersectObject(m,true)[0]?.point.y;
  for(const [x,z,expected] of [[40,-20,9.3],[-38,0,50],[8,-23,44.36],[8,22,44.36],[25,0,54.12],[4,1,63.94]])assert.ok(Math.abs(roof(x,z)-expected)<.03,JSON.stringify({x,z,expected,actual:roof(x,z)}));
  assert.ok(Math.abs(measure(m).box.max.y-63.94)<.02);
 }
});

test('Circa 730 combines an exposed light roof, measured high volume and actual distinct facade frame',()=>{
 const b=buildings.get('234938413');assert.equal(ATLANTA_LANDMARKS[b.id].height,46.38);
 for(const detail of ['near','far']){
  const m=createAtlantaLandmark(b,()=>0,{detail});m.updateMatrixWorld(true);
  const hit=(x,y,z,dir)=>{const p=m.localToWorld(new THREE.Vector3(x,y,z)),q=m.localToWorld(new THREE.Vector3(x+dir[0],y+dir[1],z+dir[2]));return new THREE.Raycaster(p,q.sub(p).normalize()).intersectObject(m,true)[0];};
  const roof=hit(-25,70,-2,[0,-1,0]);assert.equal(roof?.object.material.color.getHex(),0x9f9a8e);assert.ok(Math.abs(roof.point.y-40.61)<.03);
  assert.ok(Math.abs(measure(m).box.max.y-46.38)<.02);
  const frame=hit(60,20,-10.7,[-1,0,0]);assert.equal(frame?.object.material.color.getHex(),0x4f545d);
  const front=hit(60,2,3,[-1,0,0]);assert.equal(front?.object.material.color.getHex(),0x668b90);
 }
});

test('Rambler public exterior has recessed visible glass and supported top parapet in both LODs',()=>{
 const b=buildings.get('1300601309');assert.equal(ATLANTA_LANDMARKS[b.id].height,63.1);
 for(const detail of ['near','far']){
  const m=createAtlantaLandmark(b,()=>0,{detail});m.updateMatrixWorld(true);
  const hit=(x,y,z,d)=>{const p=m.localToWorld(new THREE.Vector3(x,y,z)),q=m.localToWorld(new THREE.Vector3(x+d[0],y+d[1],z+d[2]));return new THREE.Raycaster(p,q.sub(p).normalize()).intersectObject(m,true)[0];};
  const glass=hit(80,2.5,2,[-1,0,0]);assert.equal(glass?.object.material.color.getHex(),0x667b83);
  const base=hit(80,10.7,2,[-1,0,0]);assert.ok(base);
  const rail=hit(0,80,-12.97,[0,-1,0]);assert.ok(rail&&rail.point.y>62.7);
  assert.ok(Math.abs(measure(m).box.max.y-63.1)<.4);
 }
});

test('Tech Corner separates measured main roof, high volume and low street podium with exposed glass',()=>{
 const b=buildings.get('234938418');assert.equal(ATLANTA_LANDMARKS[b.id].height,74.04);
 for(const detail of ['near','far']){
  const m=createAtlantaLandmark(b,()=>0,{detail});m.updateMatrixWorld(true);
  const hit=(x,y,z,d)=>{const p=m.localToWorld(new THREE.Vector3(x,y,z)),q=m.localToWorld(new THREE.Vector3(x+d[0],y+d[1],z+d[2]));return new THREE.Raycaster(p,q.sub(p).normalize()).intersectObject(m,true)[0];};
  for(const [x,z,h] of [[40,0,10.8],[10,13,67.4],[-18.5,0,74.04]]){const r=hit(x,100,z,[0,-1,0]);assert.equal(r?.object.material.color.getHex(),0xada79b);assert.ok(Math.abs(r.point.y-h)<.02,JSON.stringify({x,z,h,actual:r?.point.y}));}
  const glass=hit(70,14,-2,[-1,0,0]);assert.equal(glass?.object.material.color.getHex(),0x4f8492);
  assert.ok(Math.abs(measure(m).box.max.y-74.04)<.02);
 }
});

test('Tech Corner public name is unobstructed by projecting crown columns',()=>{
 const b=buildings.get('234938418'),m=createAtlantaLandmark(b,()=>0,{detail:'near'});m.updateMatrixWorld(true);
 const word='TECH CORNER',h=1.48,w=h*.63,step=(22-w)/(word.length-1);
 const points={T:[.5,1],E:[0,.5],C:[.5,1],H:[0,.5],O:[0,.5],R:[0,.5],N:[0,.5]};
 for(let i=0;i<word.length;i++){const a=points[word[i]];if(!a)continue;
  const z=-((i-(word.length-1)/2)*step+(a[0]-.5)*w),y=68+a[1]*h;
  const p=m.localToWorld(new THREE.Vector3(50,y,z)),q=m.localToWorld(new THREE.Vector3(0,y,z));
  const h0=new THREE.Raycaster(p,q.sub(p).normalize()).intersectObject(m,true)[0];
  assert.equal(h0?.object.material.color.getHex(),0x333b40,'visible '+word[i]+' at '+i);
 }
});

test('Redeemer public exterior retains measured tower and lower separate roof silhouette',()=>{
 const b=buildings.get('r18436011:0'),m=createAtlantaLandmark(b,()=>10.7,{detail:'near'});
 const box=measure(m).box;
 assert(Math.abs(box.max.y-(10.7+17.43))<.12);
 // Source-supported tall tower and two shorter ridges, measured in local coordinates.
 const ys=[];m.traverse(o=>{if(o.isMesh){const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++)ys.push(a.getY(i));}});
 assert(ys.some(y=>Math.abs(y-15.33)<.015));
 assert(ys.some(y=>Math.abs(y-13.52)<.015));
 assert(ys.some(y=>Math.abs(y-7.95)<.015));
 assert(m.userData.heightSource.includes('USGS'));
});

test('Fox Marquee Club is the adjoining northeast wing, not a second overlap volume',async()=>{
 const {resolveBuildingVolumes}=await import('../src/atlanta-building-volumes.js');
 const {removeCoveredLandmarkParts}=await import('../src/atlanta-scenery.js');
 const {elevationSampler}=await import('../src/atlanta-terrain.js');
 const wing=buildings.get('208355679'),fox=buildings.get('208355446');
 // Actual 2026 public-tile 2-level part of the wing, not independent geometry.
 const part={id:'1341948182',ring:[[200.83,-2636.25],[201.3,-2645.71],[206.81,-2645.44],[207.29,-2655.0],[192.62,-2655.75],[192.55,-2654.43],[191.7,-2636.69],[200.83,-2636.25]],tags:{'building:levels':'2','building:part':'yes'}};
 const ids=new Set(Object.keys(ATLANTA_LANDMARKS));
 const resolved=resolveBuildingVolumes(removeCoveredLandmarkParts([wing,fox,part],ids),ids).buildings;
 assert.deepEqual(new Set(resolved.map(b=>b.id)),new Set([wing.id,fox.id]));
 // Exact shared frontage junction, no invented extension onto Peachtree.
 for(const point of [[200.83,-2636.25],[191.7,-2636.69],[213.05,-2635.65],[192.55,-2654.43]])assert(wing.ring.some(p=>Math.hypot(p[0]-point[0],p[1]-point[1])<.001)&&fox.ring.some(p=>Math.hypot(p[0]-point[0],p[1]-point[1])<.001));
 const terrain=JSON.parse(fs.readFileSync(new URL('../public/atlanta-data/terrain.json',import.meta.url))),e=elevationSampler(terrain,300);
 const model=createAtlantaLandmark(wing,e,{detail:'near'}),bounds=measure(model).box;
 assert(Math.abs(bounds.max.y+300-325.76)<.1);
 const f=landmarkFrame(wing.ring),world=(x,z,y)=>new THREE.Vector3(f.x+Math.cos(f.angle)*x-Math.sin(f.angle)*z,y,f.z+Math.sin(f.angle)*x+Math.cos(f.angle)*z);
 model.updateMatrixWorld(true);
 const ray=new THREE.Raycaster(world(16,0,100),new THREE.Vector3(0,-1,0));assert.equal(ray.intersectObject(model,true).length,0);
 function elevationAt(x,z){const hit=new THREE.Raycaster(world(x,z,100),new THREE.Vector3(0,-1,0)).intersectObject(model,true)[0];assert(hit);return hit.point.y+300;}
 assert(Math.abs(elevationAt(8,0)-318.83)<.12);assert(Math.abs(elevationAt(0,0)-321.64)<.12);assert(Math.abs(elevationAt(-6,-3)-325.76)<.12);
});

test('small Midtown roof has measured elevation, genuinely open sides and no solid wall collision',async()=>{
 const {isSolidBuilding}=await import('../src/atlanta-building-colliders.js');
 const {elevationSampler}=await import('../src/atlanta-terrain.js');
 const roof=buildings.get('1342535100'),terrain=JSON.parse(fs.readFileSync(new URL('../public/atlanta-data/terrain.json',import.meta.url))),e=elevationSampler(terrain,300);
 const model=createAtlantaLandmark(roof,e,{detail:'near'});model.updateMatrixWorld(true);
 assert(model.userData.openStructure);assert(!isSolidBuilding(roof));assert(Math.abs(measure(model).box.max.y+300-315.51)<.12);
 const f=landmarkFrame(roof.ring),eye=new THREE.Vector3(f.x+Math.cos(f.angle)*4,model.position.y+2,f.z+Math.sin(f.angle)*4),direction=new THREE.Vector3(-Math.cos(f.angle),0,-Math.sin(f.angle));
 assert.equal(new THREE.Raycaster(eye,direction).intersectObject(model,true).length,0);
 const top=new THREE.Raycaster(new THREE.Vector3(f.x,100,f.z),new THREE.Vector3(0,-1,0)).intersectObject(model,true)[0];assert(top&&Math.abs(top.point.y+300-315.51)<.12);
});

test('both new exterior footprints avoid the actual nearby roadway mesh',async()=>{
 const {buildRoadSurfaces,mergeSurfaceTriangles}=await import('../src/atlanta-road-network.js');
 const {prepareGroundIndex,meshHeightNear}=await import('../src/atlanta-physical-region.js');
 const {pointInRing}=await import('../src/atlanta-scenery.js');
 const {elevationSampler}=await import('../src/atlanta-terrain.js');
 const load=id=>JSON.parse(fs.readFileSync(new URL('../public/atlanta-data/'+id+'.json',import.meta.url))),e=elevationSampler(load('terrain'),300),roads=load('roads').filter(r=>r.points.some(([x,z])=>Math.hypot(x-240,z+2650)<160));
 const mesh=prepareGroundIndex(mergeSurfaceTriangles(buildRoadSurfaces(roads,e).nearby(240,-2650,160)));
 for(const id of ['208355679','1342535100']){
  const b=buildings.get(id),xs=b.ring.map(p=>p[0]),zs=b.ring.map(p=>p[1]);let samples=0;
  for(let x=Math.min(...xs)+.25;x<Math.max(...xs);x+=.5)for(let z=Math.min(...zs)+.25;z<Math.max(...zs);z+=.5){if(!pointInRing(x,z,b.ring))continue;samples++;assert.equal(meshHeightNear([mesh],x,z,e(x,z),3),null,id+' intrudes roadway at '+x+','+z);}
  assert(samples>30);
 }
});

test('historic fire station museum, not an active emergency site, retains measured roof height and west ornament',()=>{
 const id='173532783',record=buildings.get(id),profile=ATLANTA_LANDMARKS[id];
 assert.equal(record.tags.building,'museum');assert.equal(profile.height,37.5*.3048);
 let near=createAtlantaLandmark(record,()=>18.5,{detail:'near'}),far=createAtlantaLandmark(record,()=>18.5,{detail:'far'});
 const n=measure(near),f=measure(far);
 assert(Math.abs(n.box.max.y-18.5-profile.height)<.001);
 assert(Math.abs(f.box.max.y-n.box.max.y)<.001);
 assert(n.triangles<9000&&f.triangles<n.triangles);
 assert.equal(near.userData.osmId,id);
 for(const o of near.children[0].children)assert(o.isMesh&&o.material.side===THREE.DoubleSide);
 const plaques=near.children[0].children.find(o=>o.material.color.getHex()===0x8a7861);
 assert(plaques);const a=plaques.geometry.attributes.position;
 for(let i=0;i<a.count;i++)assert(a.getX(i)<-10.9);
});

test('historic museum uses public west frontage grade instead of raised center terrain',()=>{
 const b=buildings.get('173532783'),frame=landmarkFrame(b.ring),elev=(x)=>18.5+(x-frame.x)*.05;
 const mesh=createAtlantaLandmark(b,elev,{detail:'near'});
 assert(Math.abs(mesh.position.y-elev(frame.x-frame.w*.5))<1e-8);
 assert(mesh.position.y<elev(frame.x));
});

test('Edgewood corner public retail uses its actual footprint and measured roof, not neighbor volume',()=>{
 const id='108693219',record=buildings.get(id),frame=landmarkFrame(record.ring),elev=(x,z)=>12.00+(z-frame.z-frame.d*.5)*.04;
 const near=createAtlantaLandmark(record,elev,{detail:'near'}),far=createAtlantaLandmark(record,elev,{detail:'far'});assert(Math.abs(near.position.y-12.00)<1e-8);
 const n=measure(near),f=measure(far),next=buildings.get('108693220');
 assert(Math.abs(n.box.max.y-near.position.y-8.86)<.001);
 assert(Math.abs(f.box.max.y-n.box.max.y)<.001&&n.triangles<f.triangles*3);
 assert(n.box.max.x<Math.min(...next.ring.map(p=>p[0]))+.25);
 assert(near.userData.name.includes('retail')&&near.userData.footprint===record.ring);
});

test('Edgewood one-storey public exterior uses robust roof core and both neighboring bounds',()=>{
 const id='108693220',b=buildings.get(id),frame=landmarkFrame(b.ring),elev=(x,z)=>12.50+(z-frame.z-frame.d*.5)*.04;
 const near=createAtlantaLandmark(b,elev,{detail:'near'}),far=createAtlantaLandmark(b,elev,{detail:'far'}),n=measure(near),f=measure(far);
 assert(Math.abs(near.position.y-12.50)<1e-8);assert(Math.abs(n.box.max.y-17.52)<.001);assert(Math.abs(f.box.max.y-n.box.max.y)<.001);
 assert(n.triangles>f.triangles&&n.triangles<3000);
 const west=measure(createAtlantaLandmark(buildings.get('108693219'),()=>12.00,{detail:'near'})).box;
 assert(west.max.y-n.box.max.y>3.3);
 assert(n.box.min.x>=west.max.x-.25);
 assert(n.box.max.x<=Math.min(...buildings.get('108693212').ring.map(p=>p[0]))+.25);
});

test('488 Edgewood narrow commercial block has measured two-storey silhouette and no adjacent overlap',()=>{
 const id='108693212',b=buildings.get(id),frame=landmarkFrame(b.ring),elev=(x,z)=>12.87+(z-frame.z-frame.d*.5)*.05;
 const near=createAtlantaLandmark(b,elev,{detail:'near'}),far=createAtlantaLandmark(b,elev,{detail:'far'}),n=measure(near),f=measure(far);
 assert(Math.abs(near.position.y-12.87)<1e-8);assert(Math.abs(n.box.max.y-21.55)<.001);
 assert(Math.abs(f.box.max.y-n.box.max.y)<.001&&n.triangles>f.triangles&&n.triangles<4000);
 const neighbor=measure(createAtlantaLandmark(buildings.get('108693220'),()=>12.50,{detail:'near'})).box;
 assert(n.box.min.x>=neighbor.max.x-.25&&n.box.max.y-neighbor.max.y>4);
 assert(near.children[0].children.some(o=>o.material.color.getHex()===0x3696a2));
});

test('corrected public Edgewood frontage lattices keep absolute source roof elevation, near and far',()=>{
 // Bridge owner measured actual public frontage terrain output at both
 // supported lattice sizes (class2-derived, not surveyed thresholds).
 const references=[
  ['108693219',[11.99557,12.00143],320.86],
  ['108693220',[12.49910,12.50519],317.52],
  ['108693212',[12.86821,12.87321],321.547]
 ];
 for(const [id,bases,roof] of references)for(const base of bases)for(const detail of ['near','far']){
  const model=createAtlantaLandmark(buildings.get(id),()=>base,{detail});
  assert(Math.abs(measure(model).box.max.y+300-roof)<.012,id+' '+detail+' absolute roof');
 }
});

test('485 Edgewood holds measured public frontage datum and roof independently, with clear glazing and neighbor bounds',()=>{
 const id='665458583',b=buildings.get(id),frame=landmarkFrame(b.ring),source=JSON.parse(fs.readFileSync(new URL('../docs/atlanta-485-edgewood-frontage-ground.json',import.meta.url)));
 const measured=source.elevations[4][4];assert.equal(measured,312.76);assert.equal(source.sampleCounts[4][4],5);assert.equal(source.p10p90SpreadMetres[4][4],.05);
 assert.ok(Math.abs(EDGEWOOD_485_PUBLIC_FRONTAGE_DATUM-(measured-300))<1e-8);
 const near=createAtlantaLandmark(b,()=>EDGEWOOD_485_PUBLIC_FRONTAGE_DATUM,{detail:'near'}),far=createAtlantaLandmark(b,()=>EDGEWOOD_485_PUBLIC_FRONTAGE_DATUM,{detail:'far'}),n=measure(near),f=measure(far);
 assert(Math.abs(near.position.y-12.76)<1e-8);assert(Math.abs(n.box.max.y-21.37)<.001);
 assert(Math.abs(f.box.max.y-n.box.max.y)<.001&&n.triangles>f.triangles&&n.triangles<2000);
 const west=buildings.get('108693218'),east=buildings.get('665458584');
 assert(n.box.min.x>=Math.max(...west.ring.map(p=>p[0]))-.35);
 assert(n.box.max.x<=Math.min(...east.ring.map(p=>p[0]))+.35);
 assert.equal(near.userData.publicFrontage,'north');
 for(const m of [near,far]){
  m.updateMatrixWorld(true);
  // Actual geometry of the lower glazed bays, not merely predicted style.
  const xx=frame.x-frame.w*.85/3,zz=frame.z-frame.d*.5-.35;
  const r=new THREE.Raycaster(new THREE.Vector3(xx,13.9,zz-10),new THREE.Vector3(0,0,1)).intersectObject(m,true)[0];
  assert.equal(r?.object.material.color.getHex(),0x546974,'ground-floor glass remains readable');
  const glass=[];m.traverse(o=>{if(o.isMesh&&o.material.color.getHex()===0x546974){const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++)glass.push(a.getY(i)+m.position.y);}});
  assert.ok(Math.min(...glass)>=12.76+.42,'lower glazing sits above documented grade, not clipped by the curb');
 }
});

test('487 Edgewood source-backed dark brick storefront retains flat measured roof, six upper sash and grounded broad front',()=>{
 const id='665458584',b=buildings.get(id),f=landmarkFrame(b.ring),source=JSON.parse(fs.readFileSync(new URL('../docs/atlanta-487-edgewood-frontage-ground.json',import.meta.url)));
 assert.equal(source.elevations[4][3],313.06);assert.equal(source.sampleCounts[4][3],7);
 assert.ok(Math.abs(EDGEWOOD_487_PUBLIC_FRONTAGE_DATUM-(313.06-300))<1e-8);
 const neighboringWest=buildings.get('665458583'),neighboringEast=buildings.get('665458585');
 for(const detail of ['near','far']){
  const m=createAtlantaLandmark(b,()=>EDGEWOOD_487_PUBLIC_FRONTAGE_DATUM,{detail}),n=measure(m);
  assert.ok(Math.abs(n.box.max.y-21.36)<.001);assert.ok(n.triangles<2000);
  assert.ok(n.box.min.x>=Math.max(...neighboringWest.ring.map(p=>p[0]))-.32);
  assert.ok(n.box.max.x<=Math.min(...neighboringEast.ring.map(p=>p[0]))+.32);
  m.updateMatrixWorld(true);
  const ray=(x,y)=>{const a=m.localToWorld(new THREE.Vector3(x,y,-f.d*.5-5)),b=m.localToWorld(new THREE.Vector3(x,y,0));return new THREE.Raycaster(a,b.sub(a).normalize()).intersectObject(m,true)[0]?.object.material.color.getHex();};
  for(const x of [-f.w*.241,f.w*.241])for(const offset of [-1/3,0,1/3])assert.equal(ray(x+offset*f.w*.345,5.1),0x4b6472,'upper sash glass exposed');
  assert.equal(ray(0,5.1),0x785349,'solid center brick pier preserved');
  for(const x of [-f.w*.227,f.w*.227])assert.equal(ray(x,1.3),0x4b6472,'ground storefront glass exposed');
  assert.equal(ray(0,1.3),0x333936,'closed noninteractive center facade');
 }
});

test('489 Edgewood measured public row keeps its corbeled two-storey silhouette and clear glazing',()=>{
 const id='665458585',b=buildings.get(id),f=landmarkFrame(b.ring),source=JSON.parse(fs.readFileSync(new URL('../docs/atlanta-489-edgewood-frontage-ground.json',import.meta.url)));
 assert.equal(source.elevations[4][5],313.44);assert.equal(source.sampleCounts[4][5],10);
 assert.ok(Math.abs(EDGEWOOD_489_PUBLIC_FRONTAGE_DATUM-(313.44-300))<1e-8);
 const west=buildings.get('665458584'),east=Math.max(...b.ring.map(p=>p[0]));
 for(const detail of ['near','far']){
  const m=createAtlantaLandmark(b,()=>EDGEWOOD_489_PUBLIC_FRONTAGE_DATUM,{detail}),n=measure(m);
  assert.ok(Math.abs(n.box.max.y-21.48)<.001);assert.ok(n.triangles<2000);
  assert.ok(n.box.min.x>=Math.max(...west.ring.map(p=>p[0]))-.32);
  assert.ok(n.box.max.x<=east+.32,'end of row does not extend into adjacent plain lot');
  const mn=createAtlantaLandmark(west,()=>EDGEWOOD_487_PUBLIC_FRONTAGE_DATUM,{detail});
  assert.ok(Math.abs(n.box.max.y-measure(mn).box.max.y-.12)<.01,'source row roof relation maintained');
  m.updateMatrixWorld(true);
  const ray=(x,y)=>{const a=m.localToWorld(new THREE.Vector3(x,y,-f.d*.5-5)),b=m.localToWorld(new THREE.Vector3(x,y,0));return new THREE.Raycaster(a,b.sub(a).normalize()).intersectObject(m,true)[0]?.object.material.color.getHex();};
  for(const x of [-f.w*.24,f.w*.24])for(const off of [-1/3,0,1/3])assert.equal(ray(x+off*f.w*.35,5.1),0x4b616d,'actual upper glazing exposed');
  for(const x of [-f.w*.226,f.w*.226])assert.equal(ray(x,1.3),0x4b616d,'actual street-level glazing exposed');
  assert.equal(ray(0,5.1),0x8a5d47,'central brick pier preserved');
  assert.equal(ray(0,7.69),0x66483a,'continuous layered corbel band visible');
 }
});

test('original Tech Square public exteriors preserve measured unequal roof masses and open footprint recesses',()=>{
 const terrain=JSON.parse(fs.readFileSync(new URL('../public/atlanta-data/terrain.json',import.meta.url)));
 // Match the existing center datum; the near-ground lidar median is a
 // cross-check, not a speculative citywide grade replacement.
 const sample=elevationSampler(terrain);
 const configs=[
  {id:'r3321072:0',max:326.97,roof:[[-20,-30,321.3],[22,-5,321.3],[0,20,309.55]],recess:[-15,-10]},
  {id:'r3321073:0',max:318.07,roof:[[-10,-30,314.1],[15,12,314.1],[10,35,306.3]],recess:[-25,15]},
 ];
 for(const {id,max,roof,recess} of configs)for(const detail of ['near','far']){
  const model=createAtlantaLandmark(buildings.get(id),sample,{detail});model.updateMatrixWorld(true);
  const hit=(x,z)=>{
   const p=model.localToWorld(new THREE.Vector3(x,100,z));
   return new THREE.Raycaster(p,new THREE.Vector3(0,-1,0)).intersectObject(model,true)[0]?.point.y;
  };
  assert.ok(Math.abs(new THREE.Box3().setFromObject(model,true).max.y-max)<.16);
  for(const [x,z,y] of roof) assert.ok(Math.abs(hit(x,z)-y)<.17,id+' measured roof plateau');
  assert.equal(hit(...recess),undefined,id+' actual footprint recess remains unobstructed');
  assert.ok(model.children[0].children.some(o=>o.isMesh&&o.material.color.getHex()===0x56727e),'original glass facade');
  model.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
 }
});

test('Tech Square glass lanterns do not contain competing masonry-window frame triangles',()=>{
 for(const id of ['r3321072:0','r3321073:0'])for(const detail of ['near','far']){
  const b=buildings.get(id),f=landmarkFrame(b.ring),r=f.ring,m=createAtlantaLandmark(b,()=>0,{detail});
  const excluded=id==='r3321072:0'?(x,z)=>x>=r[10][0]+.12+.2&&z<=r[11][1]-.08+9.3-.2:(x,z)=>x<=r[26][0]+(r[27][0]-r[26][0])*.26-.2&&z<=Math.max(r[25][1],r[26][1]+(r[27][1]-r[26][1])*.26)-.2;
  let frames=0;
  m.traverse(o=>{if(o.isMesh&&[0xd0d3cc,0x98a6ab].includes(o.material.color.getHex())){
   const p=o.geometry.attributes.position;frames+=p.count/3;
   for(let i=0;i<p.count;i++)assert(!excluded(p.getX(i),p.getZ(i)),id+' frame appears in lantern span');
  }});
  assert.ok(frames>0,'ordinary facade frames remain');
  m.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
 }
});

test('Tech Square upper pale strips partition masonry without coplanar wall overlap',()=>{
 for(const id of ['r3321072:0','r3321073:0'])for(const detail of ['near','far']){
  const building=buildings.get(id),m=createAtlantaLandmark(building,()=>0,{detail});m.updateMatrixWorld(true);
  const y=id==='r3321072:0'?24:19;
  const cast=(x,h)=>new THREE.Raycaster(m.localToWorld(new THREE.Vector3(x,h,-60)),new THREE.Vector3(0,0,1).applyQuaternion(m.quaternion)).intersectObject(m,true);
  for(const x of [-15,-13,-10,0,10]){
   const hits=cast(x,y),front=hits.filter(h=>h.distance<hits[0].distance+.45).map(h=>h.object.material.color.getHex());
   assert.ok(front.includes(0xd2d4cd),id+' outer pale top-storey wall');
   assert.ok(!front.includes(0x97664c),id+' overlapping masonry causes z-fighting');
  }
  const x=id==='r3321072:0'?28.5:-23.4,base=cast(x,1.4)[0];
  assert.equal(base?.object.material.color.getHex(),0x354d59,id+' public exterior plinth glazing');
  m.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
 }
});

test('760 Spring retains measured flat roof, inset high screen and separated facade heights',()=>{
 const b=buildings.get('42706863'),terrain=JSON.parse(fs.readFileSync(new URL('../public/atlanta-data/terrain.json',import.meta.url)));
 for(const detail of ['near','far']){
  const m=createAtlantaLandmark(b,elevationSampler(terrain),{detail});m.updateMatrixWorld(true);
  const cast=(p,d)=>new THREE.Raycaster(m.localToWorld(new THREE.Vector3(...p)),new THREE.Vector3(...d).applyQuaternion(m.quaternion)).intersectObject(m,true);
  for(const [x,z] of [[0,-20],[-5,20],[0,20],[5,0]])assert.ok(Math.abs(cast([x,70,z],[0,-1,0])[0]?.point.y-312.86)<.02);
  assert.ok(Math.abs(cast([-8.8,70,5],[0,-1,0])[0]?.point.y-320.47)<.02);
  assert.ok(cast([-5,70,5],[0,-1,0])[0]?.point.y<313.0,'source-visible open-top screen is not a solid cube');
  for(const z of [-25,-18,16,22]){
   const hits=cast([30,15.4,z],[-1,0,0]),colors=hits.filter(h=>h.distance<hits[0].distance+.40).map(h=>h.object.material.color.getHex());
   assert.ok(colors.includes(0xd7d9d1),'upper pale wall');
   assert.ok(!colors.includes(0xaf7659),'brick and pale walls are not coplanar');
  }
  const recess=cast([30,6.2,1.25],[-1,0,0])[0];
  assert.equal(recess?.object.material.color.getHex(),0x354752,'central public-facing glazed relief');
  assert.equal(cast([30,15.4,1],[-1,0,0])[0]?.object.material.color.getHex(),0x47616a,'upper glass strip continues over central recess');
  if(detail==='near'){let framing=0;m.traverse(o=>{if(o.isMesh&&o.material.color.getHex()===0xb4bbba){const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++)if(p.getX(i)>8.5&&Math.abs(p.getZ(i))<5.7&&p.getY(i)>.28&&p.getY(i)<8.53)framing++;}});assert.ok(framing>36,'central glazing contains original mullion geometry');}
  m.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
 }
});

test('original Scheller and bookstore share measured roof datum without covering the courtyard',()=>{
 const ids=['42706834','179047236'];
 for(const detail of ['near','far']){
  const models=ids.map(id=>createAtlantaLandmark(buildings.get(id),()=>0,{detail}));
  for(const m of models)m.updateMatrixWorld(true);
  const ray=new THREE.Raycaster();
  const heights=(x,z)=>{ray.set(new THREE.Vector3(x,80,z),new THREE.Vector3(0,-1,0));return ray.intersectObjects(models,true).map(h=>h.point.y);};
  for(const [x,z] of [[-129,-3050],[-105,-3002],[-44,-3005],[-80,-3053]]){const h=heights(x,z);assert(h.length);assert(Math.abs(h[0]-17.56)<.013);}
  assert(Math.abs(heights(-116.1,-3001.7)[0]-23.45)<.013);
  assert(Math.abs(heights(-64.9,-3034)[0]-19.10)<.013);
  assert.equal(heights(-90,-3029).length,0);
  assert.equal(heights(-85,-3032).length,0);
  for(const id of ids)assert.match(ATLANTA_LANDMARKS[id].heightSource,/USGS/);
 }
});

test('Scheller street-facing panels point outward and confirmed shared roof seam stays closed',()=>{
 const ids=['42706834','179047236'];
 for(const detail of ['near','far']){
  const models=ids.map(id=>createAtlantaLandmark(buildings.get(id),()=>0,{detail}));for(const m of models)m.updateMatrixWorld(true);
  const ray=new THREE.Raycaster();
  for(const [x,z] of [[-103.3,-3066],[-102.3,-3057],[-102.5,-3049]]){
   ray.set(new THREE.Vector3(x,80,z),new THREE.Vector3(0,-1,0));
   const h=ray.intersectObjects(models,true);assert(h.length&&Math.abs(h[0].point.y-17.56)<.015,'confirmed gap roof');
  }
  ray.set(new THREE.Vector3(-160,5.2,-3030),new THREE.Vector3(1,0,0));
  const h=ray.intersectObject(models[1],true);assert(h.length);const n=h[0].normal.clone().transformDirection(h[0].object.matrixWorld);
  assert(n.x<-.85,'west facade outward normal for shadow bias');
 }
});

test('Scheller recess has one outward face and genuine adjoining-wall shade, not duplicate panels',()=>{
 const models=['42706834','179047236'].map(id=>createAtlantaLandmark(buildings.get(id),()=>0,{detail:'near'}));
 for(const m of models)m.updateMatrixWorld(true);
 const ray=new THREE.Raycaster(),sun=new THREE.Vector3(-440,640,-310).normalize();
 let count=0,occluded=0;
 // Actual public-facing short OSM recess visible in the close camera.
 // Probe across the actual rendered face, not by constructing a mock.
 for(const z of [-2997.88,-2997.75,-2997.5,-2997.25,-2997,-2996.75,-2996.55])for(const y of [-5.55,-4.75,-3,-1,2,5]){
  ray.set(new THREE.Vector3(-140,y,z),new THREE.Vector3(1,0,0));
  const hits=ray.intersectObjects(models,true),h=hits.find(h=>h.point.x>-133.1&&h.point.x<-132.9&&h.object.material.color.getHex()===0xa6755e);
  assert(h);count++;
  const n=h.face.normal.clone().transformDirection(h.object.matrixWorld);assert(n.x<-.999);
  assert(!hits.some(k=>k!==h&&Math.abs(k.distance-h.distance)<.005&&k.point.distanceTo(h.point)<.005),'no duplicate near-coplanar hit');
  // Actual neighborhood day sun and shadow normal offsets.
  for(const off of [.006,.12,.35]){
   ray.set(h.point.clone().addScaledVector(n,off),sun);
   const o=ray.intersectObjects(models,true).find(k=>k.distance>.005);
   assert(o&&o.distance<4);const normal=o.face.normal.clone().transformDirection(o.object.matrixWorld);
   assert(normal.z>.97,'occluder is perpendicular neighboring return, not the same face');
   occluded++;
  }
 }
 assert.equal(count,42);assert.equal(occluded,126);
});
