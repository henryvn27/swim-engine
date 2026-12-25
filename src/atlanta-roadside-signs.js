// Visual-only street hardware. Public OSM names/controls and explicitly
// tagged MPH values determine content, not invented legal limits. Positions
// and hardware styles are modeled estimates; no controller consumes this.
import * as T from 'three';
import {laneSpec,grade,publicMotorRoad} from './atlanta-world-geometry.js';
import {meshHeightNear} from './atlanta-physical-region.js';

const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const norm=(a,b)=>{const d=dist(a,b);return d>.02?[(b[0]-a[0])/d,(b[1]-a[1])/d]:null};
const streetEligible=r=>publicMotorRoad(r)&&!(/^motorway$|_link$/.test(r.tags.highway??''))&&r.tags.junction!=='roundabout';
const directionAllowed=(spec,forward)=>spec.oneWay===0||(spec.oneWay===1)===forward;
const controlAllowed=(c,forward)=>{const q=c.tags.direction??c.tags['traffic_signals:direction'];return q==null||q==='both'||q===(forward?'forward':'backward')};
export function postedMph(tags,forward=true){
 if(Object.keys(tags).some(k=>k.startsWith('maxspeed')&&k.includes('conditional')))return null;
 const directional=tags[forward?'maxspeed:forward':'maxspeed:backward'];
 const m=/^\s*(\d{1,2})\s*mph\s*$/i.exec(String(directional??tags.maxspeed??''));
 const n=m?Number(m[1]):0;return n>=5&&n<=85?n:null;
}
export const streetLegend=name=>String(name??'').trim().replace(/\b(Northeast|Northwest|Southeast|Southwest)\b/g,m=>({Northeast:'NE',Northwest:'NW',Southeast:'SE',Southwest:'SW'}[m])).replace(/\b(Street|Avenue|Road|Drive|Boulevard|Place|Court|Lane|Parkway|Terrace|Circle|Trail|Highway)\b(?=\s*(?:[NSEW]{1,2})?$)/g,m=>({Street:'St',Avenue:'Ave',Road:'Rd',Drive:'Dr',Boulevard:'Blvd',Place:'Pl',Court:'Ct',Lane:'Ln',Parkway:'Pkwy',Terrace:'Ter',Circle:'Cir',Trail:'Trl',Highway:'Hwy'}[m]));
function clearRoad(district,x,z,roadY,margin=.36){
 return ![[0,0],[-margin,0],[margin,0],[0,-margin],[0,margin]].some(([u,v])=>meshHeightNear([district.roadGround],x+u,z+v,roadY,1.25)!=null);
}
function poleSite(district,p,d,width,{behind=0,extra=0,allowed=()=>true}={}){
 const [dx,dz]=d,side=[-dz,dx],mesh=[district.roadGround];
 for(const back of [behind,behind+2,behind+5,behind+8,behind+12,behind+16]){
  const ax=p[0]-dx*back,az=p[1]-dz*back,ref=district.terrainAt(ax,az),roadY=meshHeightNear(mesh,ax,az,ref,4.5);if(roadY==null)continue;
  for(const gap of [2.2,2.9,3.6,4.5,5.5]){
   const offset=width*.5+gap+extra,x=ax+side[0]*offset,z=az+side[1]*offset;
   if(!clearRoad(district,x,z,roadY,.38)||!allowed(x,z))continue;
   const y=(district.land?meshHeightNear([district.land],x,z,roadY,2):null)??district.terrainAt(x,z);
   if(Number.isFinite(y)&&Math.abs(y-roadY)<1.25)return {x,y,z,roadY,dir:d,yaw:Math.atan2(-dx,-dz)};
  }
 }
 return null;
}
function sampleSegments(points,spacing=230){
 const out=[];let distance=0,next=12;
 for(let j=1;j<points.length;j++){
  const a=points[j-1],b=points[j],len=dist(a,b),d=norm(a,b);if(!d)continue;
  if(j===points.length-1&&next>distance+len&&out.length===0)next=distance+len*.45;
  while(next<=distance+len){out.push({point:mix(a,b,(next-distance)/len),dir:d});next+=spacing;}
  distance+=len;
 }
 return out;
}
function buildingClearance(buildings,cx,cz,radius){
 const bins=new Map(),key=(x,z)=>Math.floor(x/32)+','+Math.floor(z/32);
 for(const b of buildings??[])for(const p of b.polygons??(b.ring?[{outer:b.ring,holes:b.holes??[]}]:[])){
  const r=p.outer;if(!r?.length)continue;const xs=r.map(q=>q[0]),zs=r.map(q=>q[1]),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
  if(x1<cx-radius-3||x0>cx+radius+3||z1<cz-radius-3||z0>cz+radius+3)continue;
  for(let x=Math.floor((x0-.4)/32);x<=Math.floor((x1+.4)/32);x++)for(let z=Math.floor((z0-.4)/32);z<=Math.floor((z1+.4)/32);z++){const k=x+','+z,rows=bins.get(k)??[];rows.push(p);bins.set(k,rows);}
 }
 const inside=(p,x,z)=>{let odd=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])odd=!odd;}return odd;};
 const close=(p,x,z)=>{for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],dx=b[0]-a[0],dz=b[1]-a[1],len=dx*dx+dz*dz,t=len?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/len)):0;if(Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)<.38)return true;}return false;};
 return (x,z)=>!(bins.get(key(x,z))??[]).some(p=>close(p.outer,x,z)||inside(p.outer,x,z)&&!(p.holes??[]).some(h=>inside(h,x,z)&&!close(h,x,z)));
}
export function planAtlantaRoadsideSigns(data,district,cx,cz,{radius=425,maxSigns=135,maxCones=24,reservedPoles=[]}={}){
 const roads=data.roads.filter(r=>publicMotorRoad(r)&&r.points.some(p=>dist(p,[cx,cz])<radius+120)),nodes=new Map(),controls=new Map((data.controls??[]).filter(c=>c.connected!==false).map(c=>[String(c.id),c])),candidates=[];
 const close=p=>dist(p,[cx,cz])<radius,buildingClear=buildingClearance(data.buildings,cx,cz,radius);
 for(const r of roads){const spec=laneSpec(r.tags);for(let i=0;i<r.nodes.length;i++){
  const p=r.points[i];if(!close(p))continue;const node=String(r.nodes[i]),c=controls.get(node);if(!nodes.has(node))nodes.set(node,[]);const arms=nodes.get(node);
  for(const sign of [-1,1]){const j=i+sign;if(j<0||j>=r.points.length)continue;const direction=norm(r.points[j],p);if(!direction)continue;const forward=sign===-1;
   if(streetEligible(r)&&r.tags.name)arms.push({r,point:p,direction,spec});
   if(!c||!['stop','give_way'].includes(c.tags.highway)||!directionAllowed(spec,forward)||!controlAllowed(c,forward))continue;
   candidates.push({kind:c.tags.highway==='stop'?'stop':'yield',point:p,dir:direction,width:spec.width,behind:3.5,source:{node,id:r.id,mapped:true},text:c.tags.highway==='stop'?'STOP':'YIELD',key:node+'|'+c.tags.highway,rank:0});
  }
 }}
 for(const [node,arms] of nodes){
  if(arms.length<3)continue;const names=new Map();
  for(const a of arms)if(!names.has(a.r.tags.name))names.set(a.r.tags.name,a);
  if(names.size!==2||new Set(arms.map(a=>grade(a.r.tags).layer)).size!==1)continue;
  // One legible pair of street-name blades at a cleared street corner.
  const pair=[...names].sort((a,b)=>a[0].localeCompare(b[0]));
  const blade=pair.map(([name,a])=>({text:streetLegend(name),name,yaw:Math.atan2(-a.direction[1],a.direction[0]),roadId:a.r.id}));
  const primary=arms.reduce((a,b)=>a.spec.width>b.spec.width?a:b);
  candidates.push({kind:'street',point:primary.point,dir:primary.direction,width:primary.spec.width,behind:3.5,extra:.3,blades:blade,source:{node,names:blade.map(v=>v.name),mapped:true},key:node,rank:2,alternatives:arms.map(a=>({dir:a.direction,width:a.spec.width}))});
 }
 // Explicit mapped limits only: estimated ambient driving speed is NEVER
 // used to produce a regulatory sign. Sign location is an approximation,
 // because the atlas records way limits, not individual R2-1 sign positions.
 for(const r of roads){const spec=laneSpec(r.tags);for(const forward of [true,false]){
  if(!directionAllowed(spec,forward))continue;const mph=postedMph(r.tags,forward);if(mph==null)continue;
  const points=forward?r.points:[...r.points].reverse();
  for(const row of sampleSegments(points))if(close(row.point)){
   candidates.push({kind:'speed',point:row.point,dir:row.dir,width:spec.width,mph,text:String(mph),source:{roadId:r.id,raw:r.tags[forward?'maxspeed:forward':'maxspeed:backward']??r.tags.maxspeed,mapped:true},key:(r.tags.name??r.tags.ref??r.id)+'|'+mph,rank:1});
  }
 }}
 candidates.sort((a,b)=>a.rank-b.rank||dist(a.point,[cx,cz])-dist(b.point,[cx,cz])||a.key.localeCompare(b.key));
 const signs=[];
 for(const c of candidates){if(signs.length>=maxSigns)break;
  if(signs.some(p=>p.kind===c.kind&&p.key===c.key&&p.dir[0]*c.dir[0]+p.dir[1]*c.dir[1]>.8&&dist(p.point,c.point)<(c.kind==='speed'?170:18)))continue;
  const choices=[c,...(c.alternatives??[]).map(a=>({...c,...a}))];let accepted=null;
  for(const a of choices){const allowed=(x,z)=>buildingClear(x,z)&&!signs.some(p=>Math.hypot(p.x-x,p.z-z)<1.45)&&!reservedPoles.some(p=>Math.hypot(p.x-x,p.z-z)<2.8);const site=poleSite(district,a.point,a.dir,a.width,{behind:a.behind??0,extra:a.extra??0,allowed});if(!site)continue;accepted={...c,...site};break;}
  if(accepted)signs.push(accepted);
 }
 // Inactive public construction features are not motor roads. A few cones
 // illustrate the mapped construction area; omit where they would occupy
 // active asphalt or an upper/lower deck. Never invent an active closure.
 const cones=[];
 const inactive=(data.paths??[]).filter(p=>p.tags.highway==='construction'&&p.category==='inactive'&&grade(p.tags).layer===0&&!p.tags.bridge&&!p.tags.tunnel);
 for(const p of inactive){if(cones.length>=maxCones)break;if(p.points.length<2)continue;
  for(const flip of [false,true]){const points=flip?[...p.points].reverse():p.points,d=norm(points[0],points[1]);if(!d||!close(points[0]))continue;const span=dist(points[0],points[1]);if(span<5)continue;
   for(const t of [2,4.5,7]){if(t>span-.5||cones.length>=maxCones)break;const q=[points[0][0]+d[0]*t,points[0][1]+d[1]*t],y=district.terrainAt(...q);if(!Number.isFinite(y)||!clearRoad(district,...q,y,.5)||!buildingClear(...q)||cones.some(c=>Math.hypot(c.x-q[0],c.z-q[1])<1.4))continue;cones.push({x:q[0],y,z:q[1],source:{wayId:p.id,mappedConstruction:true}});}
  }
 }
 return {signs,cones};
}
const material=color=>new T.MeshStandardMaterial({color,roughness:.72,metalness:.1});
function signFace(kind,text,width,height){
 if(typeof document==='undefined')return null;
 const c=document.createElement('canvas');c.width=kind==='street'?768:256;c.height=kind==='street'?160:kind==='speed'?320:256;const ctx=c.getContext('2d'),w=c.width,h=c.height;
 const green='#13623e',red='#bd242d',white='#f7f7ef',dark='#171918';
 const border=()=>{ctx.fillStyle=dark;ctx.fillRect(9,9,w-18,h-18);ctx.fillStyle=white;ctx.fillRect(15,15,w-30,h-30)};
 ctx.clearRect(0,0,w,h);ctx.textAlign='center';ctx.textBaseline='middle';
 if(kind==='street'){ctx.fillStyle=green;ctx.fillRect(0,0,w,h);ctx.strokeStyle=white;ctx.lineWidth=5;ctx.strokeRect(8,8,w-16,h-16);ctx.fillStyle=white;let size=100;ctx.font='bold '+size+'px Arial';while(ctx.measureText(text).width>w-58&&size>24)ctx.font='bold '+(--size)+'px Arial';ctx.fillText(text,w/2,h/2+3);}
 else if(kind==='speed'){ctx.fillStyle=white;ctx.fillRect(0,0,w,h);border();ctx.fillStyle=dark;ctx.font='bold 44px Arial';ctx.fillText('SPEED',w/2,52);ctx.fillText('LIMIT',w/2,100);ctx.font='bold 132px Arial';ctx.fillText(text,w/2,220);}
 else if(kind==='stop'){const oct=r=>{ctx.beginPath();for(let i=0;i<8;i++){const a=(22.5+i*45)*Math.PI/180,x=w/2+Math.cos(a)*r,y=h/2+Math.sin(a)*r;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.closePath()};oct(w*.50);ctx.fillStyle=white;ctx.fill();oct(w*.47);ctx.fillStyle=red;ctx.fill();ctx.fillStyle=white;ctx.font='bold 74px Arial';ctx.fillText('STOP',w/2,h/2+2);}
 else {const triangle=(s)=>{ctx.beginPath();ctx.moveTo(w/2,h*s*.95+h*(1-s)/2);ctx.lineTo(w*(1-s)/2,h*(1-s)/2+h*.12*s);ctx.lineTo(w-w*(1-s)/2,h*(1-s)/2+h*.12*s);ctx.closePath();};triangle(1);ctx.fillStyle=white;ctx.fill();triangle(.94);ctx.fillStyle=red;ctx.fill();triangle(.70);ctx.fillStyle=white;ctx.fill();ctx.fillStyle=red;ctx.font='bold 40px Arial';ctx.fillText('YIELD',w/2,h*.35);}
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;const mat=new T.MeshStandardMaterial({map:texture,roughness:.85,metalness:0,transparent:true,alphaTest:.35,side:T.FrontSide});mat.addEventListener('dispose',()=>texture.dispose());return mat;
}
function signRows(batches,{kind,text,width,height,position,yaw,double=false}){
 const key=kind+':'+text,rows=batches.get(key)??{kind,text,faces:[]};
 const add=(y,side)=>rows.faces.push({width,height,position:[position[0]+Math.sin(yaw)*side*.012,position[1],position[2]+Math.cos(yaw)*side*.012],yaw:y});
 add(yaw,1);if(double)add(yaw+Math.PI,-1);batches.set(key,rows);
}
export function createAtlantaRoadsideSignView(plan){
 const root=new T.Group();root.name='Atlanta source-backed roadside signage';root.userData={signs:plan.signs.length,cones:plan.cones.length};
 const faces=new Map(),poleMat=material(0x8c958c),coneMat=material(0xeb7129),stripeMat=material(0xe9e8e0),baseMat=material(0x343935);
 const poles=new T.InstancedMesh(new T.CylinderGeometry(.036,.043,1,8),poleMat,plan.signs.length),o=new T.Object3D();
 for(let i=0;i<plan.signs.length;i++){
  const s=plan.signs[i],top=s.kind==='street'?3.32:s.kind==='speed'?2.9:2.65;
  o.position.set(s.x,s.y+top/2,s.z);o.rotation.set(0,0,0);o.scale.set(1,top,1);o.updateMatrix();poles.setMatrixAt(i,o.matrix);
  if(s.kind==='street')for(const [j,b] of s.blades.entries()){const w=Math.max(.88,Math.min(3.2,b.text.length*.092+.45));signRows(faces,{kind:'street',text:b.text,width:w,height:.34,position:[s.x,s.y+2.92+j*.36,s.z],yaw:b.yaw,double:true});}
  else{const width=s.kind==='speed'?.66:.78,height=s.kind==='speed'?.86:.78;signRows(faces,{kind:s.kind,text:s.text,width,height,position:[s.x+Math.sin(s.yaw)*.05,s.y+top-.24,s.z+Math.cos(s.yaw)*.05],yaw:s.yaw});}
 }
 if(plan.signs.length)root.add(poles);else{poles.geometry.dispose();poleMat.dispose();}
 // Repeat text uses one atlas-sized texture and one instanced face draw,
 // rather than a GPU draw/material for every repeated roadside sign.
 for(const {kind,text,faces:rows} of faces.values()){
  const m=signFace(kind,text,rows[0].width,rows[0].height);if(!m)continue;
  const panel=new T.InstancedMesh(new T.PlaneGeometry(1,1),m,rows.length);
  for(let i=0;i<rows.length;i++){const row=rows[i];o.position.set(...row.position);o.rotation.set(0,row.yaw,0);o.scale.set(row.width,row.height,1);o.updateMatrix();panel.setMatrixAt(i,o.matrix);}root.add(panel);
 }
 // Visible metallic backs (no mirrored warning legends) for conventional
 // one-sided regulatory signs. The shape matches the original face.
 const backs=new Map(),backMat=material(0x919890);
 for(const s of plan.signs)if(s.kind!=='street'){if(!backs.has(s.kind))backs.set(s.kind,[]);backs.get(s.kind).push(s);}
 for(const [kind,rows] of backs){
  let geom;if(kind==='speed')geom=new T.PlaneGeometry(.66,.86);else{
   const shape=new T.Shape();
   if(kind==='stop'){for(let i=0;i<8;i++){const a=(22.5+i*45)*Math.PI/180,x=Math.cos(a)*.39,y=Math.sin(a)*.39;i?shape.lineTo(x,y):shape.moveTo(x,y);}shape.closePath();}
   else{shape.moveTo(0,-.39*.88);shape.lineTo(-.39,.39*.76);shape.lineTo(.39,.39*.76);shape.closePath();}geom=new T.ShapeGeometry(shape);}
  const mesh=new T.InstancedMesh(geom,backMat,rows.length);for(let i=0;i<rows.length;i++){const s=rows[i],top=kind==='speed'?2.9:2.65;o.position.set(s.x+Math.sin(s.yaw)*.035,s.y+top-.24,s.z+Math.cos(s.yaw)*.035);o.rotation.set(0,s.yaw+Math.PI,0);o.scale.set(1,1,1);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);}root.add(mesh);
 }
 if(!backs.size)backMat.dispose();
 // Orange tapered cones, white reflective band, wide dark rubber foot.
 const make=(geom,mat,y)=>{const m=new T.InstancedMesh(geom,mat,plan.cones.length);for(let i=0;i<plan.cones.length;i++){const c=plan.cones[i];o.position.set(c.x,c.y+y,c.z);o.rotation.set(0,0,0);o.scale.set(1,1,1);o.updateMatrix();m.setMatrixAt(i,o.matrix);}root.add(m);};
 if(plan.cones.length){make(new T.BoxGeometry(.38,.05,.38),baseMat,.025);make(new T.CylinderGeometry(.035,.16,.65,14),coneMat,.375);make(new T.CylinderGeometry(.082,.108,.12,14),stripeMat,.49);}
 else{coneMat.dispose();stripeMat.dispose();baseMat.dispose();}
 return root;
}
