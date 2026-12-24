import * as T from 'three';
// Mesh-space connected component extraction. Cars with a rim welded to body
// or an incomplete wheel set fail closed; body geometry is never reparented.
export function components(g){
 const p=g.getAttribute('position'),n=p.count,parent=new Int32Array(n);for(let i=0;i<n;i++)parent[i]=i;
 const find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i};
 const join=(a,b)=>{a=find(a);b=find(b);if(a!==b)parent[b]=a};
 const map=new Map();for(let i=0;i<n;i++){let k=Math.round(p.getX(i)*10000)+','+Math.round(p.getY(i)*10000)+','+Math.round(p.getZ(i)*10000);if(map.has(k))join(i,map.get(k));else map.set(k,i)}
 const attrs=g.index,count=attrs?attrs.count:n,tri=[];
 for(let i=0;i<count;i+=3){let ids=[0,1,2].map(k=>attrs?attrs.getX(i+k):i+k);join(ids[0],ids[1]);join(ids[0],ids[2]);tri.push(ids)}
 const groups=new Map();
 for(let ids of tri){let key=find(ids[0]),o=groups.get(key);if(!o){o={tri:[],bounds:new T.Box3()};groups.set(key,o)}o.tri.push(ids);for(let i of ids)o.bounds.expandByPoint(new T.Vector3(p.getX(i),p.getY(i),p.getZ(i)))}
 return [...groups.values()]
}
function subset(g,tris){const attrs=Object.entries(g.attributes),output={};for(const [name,a] of attrs)output[name]=[];let map=new Map(),idx=[];for(let ids of tris)for(let i of ids){if(!map.has(i)){map.set(i,map.size);for(const [name,a] of attrs){for(let c=0;c<a.itemSize;c++)output[name].push(a.getComponent(i,c))}}idx.push(map.get(i))}let m=new T.BufferGeometry();for(const [name,a] of attrs)m.setAttribute(name,new T.BufferAttribute(new Float32Array(output[name]),a.itemSize,false));m.setIndex(idx);m.computeBoundingBox();return m}
export function extractTrafficWheels(parts,length,width,height,eligible=()=>true){
 const all=[],centers=new Map();
 for(const part of parts){let cc=components(part.geo);for(let c of cc){let size=c.bounds.getSize(new T.Vector3()),mid=c.bounds.getCenter(new T.Vector3());let q=(mid.x<0?'L':'R')+(mid.z<0?'F':'B');const valid=eligible(part)&&Math.abs(mid.x)>width*.26&&Math.abs(mid.x)<width*.64&&Math.abs(mid.z)>length*.17&&Math.abs(mid.z)<length*.43&&c.bounds.min.y>-.10&&c.bounds.max.y<Math.min(.99,height*.64)&&size.x<width*.44&&size.y<.97&&size.z<1.08;
 const tire=valid&&size.y>.42&&size.z>.42&&size.x>.10;if(tire){let old=centers.get(q);if(!old||size.y*size.z>old.area)centers.set(q,{pivot:mid,radius:size.y/2,area:size.y*size.z})}all.push({part,c,q,valid,tire});}}
 if(centers.size!==4)return {parts,wheels:0};
 const buckets=new Map();
 for(let a of all){let wheel=centers.get(a.q),mid=a.c.bounds.getCenter(new T.Vector3());let moving=a.valid&&wheel&&Math.abs(mid.z-wheel.pivot.z)<.38&&Math.abs(mid.y-wheel.pivot.y)<.35;let k=a.part.id+'|'+(moving?a.q:'body');let out=buckets.get(k);if(!out){out={part:a.part,tri:[],pivot:moving?wheel.pivot:null,front:moving&&a.q.endsWith('F'),radius:moving?wheel.radius:.34};buckets.set(k,out)}out.tri.push(...a.c.tri)}
 return {wheels:centers.size,parts:[...buckets.values()].map(o=>({geo:subset(o.part.geo,o.tri),mat:o.part.mat,pivot:o.pivot,radius:o.radius,front:o.front}))}
}

// The Model 3 source author provides three distinct materials for the wheel
// assembly. These are stronger evidence than proximity-based component guesses.
// Tire and rim spin; the caliper follows front steering but never wheel spin.
export function rigTeslaWheels(parts,length,width){
 const bins=new Map(),body=[],wheelMaterials=/^(TireRubber|Tire_Rims|Breaks)$/i;
 for(const part of parts){
  const name=part.mat?.name||'';
  if(!wheelMaterials.test(name)){body.push(part);continue;}
  let g=part.geo,position=g.getAttribute('position'),index=g.index,n=index?index.count:position.count,quad=new Map();
  for(let i=0;i<n;i+=3){const ids=[0,1,2].map(k=>index?index.getX(i+k):i+k);let x=0,z=0;for(const id of ids){x+=position.getX(id)/3;z+=position.getZ(id)/3;}
   const key=(x<0?'L':'R')+(z<0?'F':'B');if(Math.abs(x)<width*.20||Math.abs(z)<length*.14)return {parts,wheels:0};
   if(!quad.has(key))quad.set(key,[]);quad.get(key).push(ids);}
  for(const [key,tris] of quad){const geo=subset(g,tris);if(!bins.has(key))bins.set(key,[]);bins.get(key).push({geo,mat:part.mat,name});}
 }
 if(bins.size!==4)return {parts,wheels:0};
 const out=[...body];
 for(const [key,items] of bins){const tire=items.find(p=>/^TireRubber$/i.test(p.name));if(!tire)return {parts,wheels:0};
  let bounds=tire.geo.boundingBox,pivot=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3());
  if(size.y<.35||size.y>.9||size.z<.35||size.z>.9||size.x>width*.32)return {parts,wheels:0};
  for(const item of items)out.push({geo:item.geo,mat:item.mat,pivot,front:key.endsWith('F'),radius:size.y*.5,spin:!/^Breaks$/i.test(item.name)});
 }
 return {parts:out,wheels:4};
}
// In the source box-truck, four steel cab steps actually intersect the front
// tires. Reposition those authored steps in front of the tires, preserving all
// other steel/chassis geometry. This is a clearance correction, not a wheel rig.
export function clearTruckCabSteps(geometry,frontWheels){
 let changed=0;const pos=geometry.getAttribute('position'),remove=new Set();
 for(const c of components(geometry)){
  const mid=c.bounds.getCenter(new T.Vector3()),size=c.bounds.getSize(new T.Vector3());
  if(size.y>.10||size.x<.16||size.x>.44||size.z<.14||size.z>.38)continue;
  const wheel=frontWheels.find(w=>Math.sign(w.pivot.x)===Math.sign(mid.x)&&Math.abs(mid.x-w.pivot.x)<.24&&Math.abs(mid.z-w.pivot.z)<.44&&mid.y>.25&&mid.y<.90);
  if(!wheel)continue;
  const safeZ=wheel.pivot.z-wheel.radius-.055;
  if(c.bounds.max.z<=safeZ)continue;
  const shift=safeZ-c.bounds.max.z;
  if(mid.y<.58){for(const t of c.tri)remove.add(t.join(","));}
  else for(const i of new Set(c.tri.flat()))pos.setZ(i,pos.getZ(i)+shift);
  changed++;
 }
 if(remove.size){const idx=geometry.index,keep=[],count=idx?idx.count:pos.count;for(let k=0;k<count;k+=3){const t=[0,1,2].map(j=>idx?idx.getX(k+j):k+j);if(!remove.has(t.join(",")))keep.push(...t)}geometry.setIndex(keep);}
 if(changed){pos.needsUpdate=true;geometry.computeBoundingBox();geometry.computeBoundingSphere();}
 return changed;
}
// The imported plate mesh has a thin bracket sticking forward of the nose.
// Trim its isolated pieces; keep the bumper, bodywork, and rear plate intact.
export function removeTeslaFrontPlate(geo,length){
 const pos=geo.getAttribute('position'),removed=new Set();
 for(const c of components(geo)){const mid=c.bounds.getCenter(new T.Vector3()),size=c.bounds.getSize(new T.Vector3());
  if(mid.z<-length*.483&&Math.abs(mid.x)<.17&&mid.y>.28&&mid.y<.51&&size.x<.31&&size.z<.065)for(const tri of c.tri)removed.add(tri.join(","));}
 if(!removed.size)return 0;let idx=geo.index,n=idx?idx.count:pos.count,keep=[];for(let i=0;i<n;i+=3){const tri=[0,1,2].map(j=>idx?idx.getX(i+j):i+j);if(!removed.has(tri.join(",")))keep.push(...tri)}geo.setIndex(keep);return removed.size;
}

// CR-V source uses body/fender material blue.001 and shares blackDoff.001
// across tires, suspension, guards and other non-wheel geometry. Select the
// actual circular tires first, then attach only source-identified wheel bits
// whose complete vertex envelope fits that tire. Never spin body panels.
function rigSourceWheels(parts,length,width,source){
 const byPart=parts.map(part=>({part,components:components(part.geo)})),centers=new Map();
 const names=source==='crv'?{tire:'blackDoff.001',rim:'chromeRim.Turbo'}:{tire:'ban_Material'};
 const keyFor=p=>(p.x<0?'L':'R')+(p.z<0?'F':'B');
 for(const {part,components:cc} of byPart){if(part.mat?.name!==names.tire)continue;for(const c of cc){const size=c.bounds.getSize(new T.Vector3()),mid=c.bounds.getCenter(new T.Vector3());if(size.y<.60||size.z<.58||size.y>.95||size.z>.95||size.x<.1||size.x>.38||mid.y>.56||Math.abs(mid.x)<width*.27||Math.abs(mid.z)<length*.17)continue;const q=keyFor(mid),old=centers.get(q);if(!old||size.y*size.z>old.area)centers.set(q,{pivot:mid,radius:size.y/2,width:size.x,area:size.y*size.z,tire:c});}}
 if(centers.size!==4)return {parts,wheels:0};
 const output=[];
 for(const {part,components:cc} of byPart){const name=part.mat?.name||'',bins=new Map(),pos=part.geo.getAttribute('position');for(const c of cc){const mid=c.bounds.getCenter(new T.Vector3()),size=c.bounds.getSize(new T.Vector3()),q=keyFor(mid),wheel=centers.get(q);let spin=true,moving=false;
  if(wheel){const p=wheel.pivot,dist=Math.hypot(mid.y-p.y,mid.z-p.z);let eligible=c===wheel.tire;
   if(source==='crv'){
    // Rims and badges live on the outboard face; centered black brake disc
    // spins, offset caliper steers, and wide axle/support stays with chassis.
    if(name===names.rim||name==='Material.005')eligible=Math.abs(mid.x-p.x)<.20&&dist<.27;
    if(name==='paintBlack'&&dist<.24&&size.x<.13){eligible=true;spin=dist<.035;}
   }else if(name===names.tire&&c!==wheel.tire){eligible=dist<.08&&size.x<.07&&Math.abs(mid.x-p.x)<.18;}
   if(eligible){moving=true;for(const i of new Set(c.tri.flat())){const radial=Math.hypot(pos.getY(i)-p.y,pos.getZ(i)-p.z),axial=Math.abs(pos.getX(i)-p.x);if(radial>wheel.radius*1.055||axial>wheel.width/2+.035){moving=false;break;}}}
  }
  const key=moving?q+(spin?'spin':'steer'):'body';if(!bins.has(key))bins.set(key,{tri:[],wheel:moving?wheel:null,front:moving&&q.endsWith('F'),spin});bins.get(key).tri.push(...c.tri);
 }
 for(const bin of bins.values())output.push({...part,geo:subset(part.geo,bin.tri),pivot:bin.wheel?.pivot??null,front:bin.front,radius:bin.wheel?.radius??.34,spin:bin.spin});
 }
 // Every wheel must retain rotating tire geometry; otherwise leave all source
 // mesh stationary rather than silently taking an incomplete wheel assembly.
 const attached=new Set(output.filter(p=>p.pivot&&p.spin&&p.mat?.name===names.tire).map(p=>keyFor(p.pivot)));if(attached.size!==4)return{parts,wheels:0};
 return {parts:output,wheels:4};
}
export const rigCrvWheels=(parts,length,width)=>rigSourceWheels(parts,length,width,'crv');
export const rigOdysseyWheels=(parts,length,width)=>rigSourceWheels(parts,length,width,'odyssey');

// European HGV uses a shared atlas for both chassis and all wheel parts. The
// ten tire components (two front, dual tires on each of two rear axles) are
// recognizable by their isolated circular geometry. Anchor all other rotating
// bits to nearest real tire only if their complete vertices stay inside its
// cylindrical envelope. No door/bumper/step/fender geometry can be attached.
export function rigEuropeanHgvWheels(parts,length,width){
 const cc=parts.map(part=>({part,components:part.mat?.name==='MI_Details02_European_HGV'?components(part.geo):[]})),wheels=[];
 for(const {components:comps} of cc)for(const c of comps){const s=c.bounds.getSize(new T.Vector3()),p=c.bounds.getCenter(new T.Vector3());if(s.y<.9||s.y>1.35||s.z<.9||s.z>1.35||s.x<.20||s.x>.5||p.y<.42||p.y>.72||Math.abs(p.x)<width*.18||Math.abs(p.z)<length*.12)continue;wheels.push({pivot:p,radius:s.y/2,width:s.x,tire:c,front:p.z<0});}
 if(wheels.length!==10||wheels.filter(w=>w.front).length!==2)return {parts,wheels:0};
 const out=[],attached=new Set();for(const {part,components:comps} of cc){if(!comps.length){out.push(part);continue;}const bins=new Map(),pos=part.geo.getAttribute('position');for(const c of comps){const m=c.bounds.getCenter(new T.Vector3());const ids=new Set(c.tri.flat());let index=wheels.findIndex(w=>w.tire===c);if(index===-1){const order=wheels.map((w,i)=>({i,d:m.distanceTo(w.pivot)})).sort((a,b)=>a.d-b.d);for(const {i} of order){const w=wheels[i];if(Math.hypot(m.y-w.pivot.y,m.z-w.pivot.z)>.36||Math.abs(m.x-w.pivot.x)>.27)continue;let safe=true;for(const j of ids)if(Math.hypot(pos.getY(j)-w.pivot.y,pos.getZ(j)-w.pivot.z)>w.radius*1.055||Math.abs(pos.getX(j)-w.pivot.x)>w.width/2+.09){safe=false;break;}if(safe){index=i;break;}}}
 if(index>=0){const w=wheels[index];if([...ids].some(j=>Math.hypot(pos.getY(j)-w.pivot.y,pos.getZ(j)-w.pivot.z)>w.radius*1.055||Math.abs(pos.getX(j)-w.pivot.x)>w.width/2+.09))index=-1;}
 if(index>=0&&wheels[index].tire===c)attached.add(index);if(!bins.has(index))bins.set(index,[]);bins.get(index).push(...c.tri);}
 for(const [index,tri] of bins){const w=wheels[index];out.push({...part,geo:subset(part.geo,tri),pivot:w?.pivot??null,radius:w?.radius??.34,front:w?.front??false,spin:!!w});}}
 return attached.size===10?{parts:out,wheels:10}:{parts,wheels:0};
}

// CARLA Cola source has separate authored tire and polished rim materials;
// unlike the CR-V, no body/fender/axle component shares these materials at a
// wheel center. Validate complete swept envelopes in both LODs before moving.
export function rigCarlaColaWheels(parts,length,width,height){
 const r=extractTrafficWheels(parts,length,width,height,p=>/^(Rubber_Inst|PolishedAluminiumWhite_Inst)$/.test(p.mat?.name||''));if(r.wheels!==4)return{parts,wheels:0};
 for(const p of r.parts.filter(p=>p.pivot)){const v=p.geo.getAttribute('position');for(let j=0;j<v.count;j++)if(Math.hypot(v.getY(j)-p.pivot.y,v.getZ(j)-p.pivot.z)>p.radius*1.055||Math.abs(v.getX(j)-p.pivot.x)>.28)return{parts,wheels:0};}
 return r;
}

// CARLA everyday source wheel materials are independent of bodywork. Reject
// any source whose selected component exceeds the entire cylindrical sweep.
function rigCarlaEveryday(parts,length,width,height,re,axial){const r=extractTrafficWheels(parts,length,width,height,p=>re.test(p.mat?.name||''));if(r.wheels!==4)return{parts,wheels:0};const pivots=new Set();for(const p of r.parts.filter(p=>p.pivot)){pivots.add(p.pivot.toArray().join(','));const v=p.geo.getAttribute('position');for(let j=0;j<v.count;j++)if(Math.hypot(v.getY(j)-p.pivot.y,v.getZ(j)-p.pivot.z)>p.radius*1.055||Math.abs(v.getX(j)-p.pivot.x)>axial)return{parts,wheels:0};}return pivots.size===4?r:{parts,wheels:0};}
export const rigCarlaPriusWheels=(parts,l,w,h)=>rigCarlaEveryday(parts,l,w,h,/^(Rubber_Inst|Vh_Car_toyotaPrius_CoverWheelMat_BaseColor_Mat)$/, .18);
export const rigCarlaImpalaWheels=(parts,l,w,h)=>rigCarlaEveryday(parts,l,w,h,/^MI_Wheels_Chevrolet$/, .16);
export const rigCarlaJeepWheels=(parts,l,w,h)=>rigCarlaEveryday(parts,l,w,h,/^(JeepWranglerRubicon_Wheels_Mat|JeepWranglerRubicon_HubCap_mat)$/, .20);
export function rigCarlaPatrolWheels(parts,l,w,h){const r=rigCarlaEveryday(parts,l,w,h,/^MI_Details1_Patrol2021$/,.20);if(r.wheels!==4)return r;const out=[];for(const p of r.parts){if(!p.pivot){out.push(p);continue;}const moving=[],caliper=[];for(const c of components(p.geo)){const s=c.bounds.getSize(new T.Vector3()),m=c.bounds.getCenter(new T.Vector3()),dist=Math.hypot(m.y-p.pivot.y,m.z-p.pivot.z);const isCaliper=s.y>.18&&s.y<.32&&s.x<.14&&s.z<.14&&dist>.10&&dist<.25;(isCaliper?caliper:moving).push(...c.tri);}if(moving.length)out.push({...p,geo:subset(p.geo,moving),spin:true});if(caliper.length)out.push({...p,geo:subset(p.geo,caliper),spin:false});}return {...r,parts:out};}
export const rigCarlaArmadaWheels=(parts,l,w,h)=>rigCarlaEveryday(parts,l,w,h,/^(Rubber|Vh_Car_NissanPatrolST_CoverWheelMat_BaseColor_Mat)$/,.18);
export const rigCarlaLincolnWheels=(parts,l,w,h)=>rigCarlaEveryday(parts,l,w,h,/^MI_Wheels_Lincoln$/,.17);

// Ford ambulance has dual rear tires in the shared detail atlas. The source
// wheel housings and mudguards must NEVER follow rotation. Use six isolated
// circular tire cores as anchors and only attach complete components inside
// their swept radial/axial cylinders.
export function rigCarlaAmbulanceWheels(parts,length,width,height){const cc=parts.map(part=>({part,comps:part.mat?.name==='MI_Details1_Ambulance'?components(part.geo):[]})),wheels=[];for(const {comps}of cc)for(const c of comps){let s=c.bounds.getSize(new T.Vector3()),p=c.bounds.getCenter(new T.Vector3());if(s.y>.61&&s.y<.83&&s.z>.61&&s.z<.85&&s.x>.20&&s.x<.36&&p.y>.30&&p.y<.48&&Math.abs(p.x)>width*.15&&Math.abs(p.z)>length*.15)wheels.push({tire:c,pivot:p,radius:s.y/2,width:s.x,front:p.z<0});}if(wheels.length!==6||wheels.filter(w=>w.front).length!==2)return{parts,wheels:0};
 for(const w of wheels.filter(w=>!w.front)){const outer=wheels.filter(o=>!o.front&&Math.sign(o.pivot.x)===Math.sign(w.pivot.x)).sort((a,b)=>Math.abs(b.pivot.x)-Math.abs(a.pivot.x))[0];if(w!==outer){w.pivot.y=outer.pivot.y;w.pivot.z=outer.pivot.z;w.radius=outer.radius;}}
 const out=[],attached=new Set();for(const {part,comps}of cc){if(!comps.length){out.push(part);continue;}const bins=new Map(),pos=part.geo.getAttribute('position');for(const c of comps){const m=c.bounds.getCenter(new T.Vector3()),ids=new Set(c.tri.flat());let index=wheels.findIndex(w=>w.tire===c);if(index<0){for(const {i}of wheels.map((w,i)=>({i,d:m.distanceTo(w.pivot)})).sort((a,b)=>a.d-b.d)){let w=wheels[i];if(Math.hypot(m.y-w.pivot.y,m.z-w.pivot.z)>.25||Math.abs(m.x-w.pivot.x)>.19)continue;if([...ids].every(j=>Math.hypot(pos.getY(j)-w.pivot.y,pos.getZ(j)-w.pivot.z)<=w.radius*1.055&&Math.abs(pos.getX(j)-w.pivot.x)<=w.width/2+.055)){index=i;break;}}}if(index>=0){let w=wheels[index];if([...ids].some(j=>Math.hypot(pos.getY(j)-w.pivot.y,pos.getZ(j)-w.pivot.z)>w.radius*1.055||Math.abs(pos.getX(j)-w.pivot.x)>w.width/2+.055))index=-1;}if(index>=0&&wheels[index].tire===c)attached.add(index);if(!bins.has(index))bins.set(index,[]);bins.get(index).push(...c.tri);}
 for(const [i,tri]of bins){const w=wheels[i];out.push({...part,geo:subset(part.geo,tri),pivot:w?.pivot??null,radius:w?.radius??.34,front:w?.front??false,spin:!!w});}}
 return attached.size===6?{parts:out,wheels:6}:{parts,wheels:0};}
export const rigCarlaPoliceWheels=(parts,l,w,h)=>rigCarlaEveryday(parts,l,w,h,/^MI_CarInterior_DodgeCharge$/,.18);
// The newer Charger shares a source atlas with stationary geometry. Its
// packed wheel material contains only whole source tires and rims.
export function rigCarlaPolice20Wheels(parts,l,w,h){
 const candidates=[];for(const p of parts)if(p.mat?.name==='SWIMCharger20Wheel')for(const c of components(p.geo)){const pivot=c.bounds.getCenter(new T.Vector3()),size=c.bounds.getSize(new T.Vector3());if(size.y>.66&&size.y<.76&&size.z>.65&&size.z<.78&&size.x>.18&&size.x<.29)candidates.push({pivot,radius:size.y*.5,front:pivot.z<0});}
 if(candidates.length!==4||candidates.filter(a=>a.front).length!==2)return{parts,wheels:0};const out=[],unique=new Set();
 for(const p of parts){if(p.mat?.name!=='SWIMCharger20Wheel'){out.push(p);continue;}const v=p.geo.getAttribute('position'),bins=new Map();
 for(const c of components(p.geo)){const q=c.bounds.getCenter(new T.Vector3());const k=candidates.findIndex(a=>Math.hypot(q.y-a.pivot.y,q.z-a.pivot.z)<.06&&Math.abs(q.x-a.pivot.x)<.165&&[...new Set(c.tri.flat())].every(i=>Math.hypot(v.getY(i)-a.pivot.y,v.getZ(i)-a.pivot.z)<=a.radius*1.06&&Math.abs(v.getX(i)-a.pivot.x)<.175));if(!bins.has(k))bins.set(k,[]);bins.get(k).push(...c.tri);}
 for(const [k,tri]of bins){const a=candidates[k];if(a)unique.add(k);out.push({...p,geo:subset(p.geo,tri),pivot:a?.pivot??null,front:a?.front??false,radius:a?.radius??.34,spin:!!a});}
 }
 return unique.size===4?{parts:out,wheels:4}:{parts,wheels:0};
}
