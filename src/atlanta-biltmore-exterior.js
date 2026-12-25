// Stable public-facing commercial exterior only, not the neighboring
// residential arm or the changing lower frontage. This is a render-only
// partition; the physical parent footprint is untouched.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {coversGroundFootprint} from './atlanta-building-volumes.js';

const PARENT='886034013',MAIN='42792956',CENTER='886034004',DUPLICATE='886034011';
const area=r=>r.reduce((s,a,i)=>{const b=r[(i+1)%r.length];return s+a[0]*b[1]-a[1]*b[0]},0)/2;
const key=p=>p.join(',');
const pairs=r=>r.slice(1).map((b,i)=>[r[i],b]);
const edgeKey=(a,b)=>[key(a),key(b)].sort().join('|');
const edgeSet=r=>pairs(r).map(([a,b])=>edgeKey(a,b)).sort().join(';');
const near=(a,b)=>Math.abs(a-b)<.08;

// Exact public commercial source-part areas from the retained OSM snapshot.
// Residual outlines are computed from source boundaries; no authored private
// or mixed-use residual geometry, entrances or private information.
function residualRings(parent,main,center){
 const map=new Map();
 for(const [ring,sign] of [[parent,1],[main,-1],[center,-1]]){
  const r=Math.sign(area(ring))===sign?ring:[...ring].reverse();
  for(const [a,b] of pairs(r)){
   const k=key(a)+'|'+key(b),rev=key(b)+'|'+key(a);
   if(map.has(rev))map.delete(rev);else {if(map.has(k))return null;map.set(k,[a,b]);}
  }
 }
 const g=new Map();
 for(const [a,b] of map.values()){if(g.has(key(a)))return null;g.set(key(a),[a,b]);}
 const rings=[];
 while(g.size){
  const [start]=g.values().next().value,r=[start];let p=start;
  do{const pair=g.get(key(p));if(!pair)return null;g.delete(key(p));p=pair[1];r.push(p);if(r.length>map.size+1)return null;}while(key(p)!==key(start));
  if(r.length<4||area(r)<=0)return null;rings.push(r);
 }
 return rings;
}
export function partitionBiltmoreVisual(raw,resolved){
 const get=id=>raw.find(b=>String(b.id)===id);
 const p=get(PARENT),m=get(MAIN),c=get(CENTER),d=get(DUPLICATE),parent=resolved.buildings.find(b=>String(b.id)===PARENT);
 if(!p||!m||!c||!d||!parent||[p,m,c,d].some(b=>b.holes?.length||key(b.ring[0])!==key(b.ring.at(-1))))return resolved;
 if(!near(Math.abs(area(p.ring)),3533.45175)||!near(Math.abs(area(m.ring)),1365.23175)||!near(Math.abs(area(c.ring)),1089.34955)||edgeSet(c.ring)!==edgeSet(d.ring))return resolved;
 if(!coversGroundFootprint(m,[p])||!coversGroundFootprint(c,[p]))return resolved;
 const residual=residualRings(p.ring,m.ring,c.ring);if(!residual||residual.length!==2)return resolved;
 const rest=residual.map(r=>({...parent,ring:r,holes:[],visualBaseRing:parent.ring}));
 const all=[m,c,...rest];
 if(!near(all.reduce((s,r)=>s+Math.abs(area(r.ring)),0),Math.abs(area(p.ring)))||!coversGroundFootprint(p,all))return resolved;
 // Same parent identity/style/base for residual generic pieces. Ordinary
 // existing source parts outside the two authored commercial parts survive.
 const out=resolved.buildings.flatMap(b=>String(b.id)===PARENT?[
  {...m,biltmorePublicExterior:'main',biltmoreSharedEdges:edgeSet(c.ring)},
  {...c,biltmorePublicExterior:'upper',biltmoreSharedEdges:edgeSet(m.ring)},...rest
 ]:[MAIN,CENTER,DUPLICATE].includes(String(b.id))?[]:[b]);
 return {...resolved,buildings:out,biltmorePartition:{publicParts:2,residualParts:2}};
}
const C={brick:0x9b6952,stone:0xc2b49b,base:0xb9a98e,trim:0xcac0a7,glass:0x506876,sash:0xd2d2c6,roof:0xbab5a6,upperRoof:0x718382};
const DATUM=295.8,mainRoof=338.72-DATUM,mainCornice=340.58-DATUM,centralRoof=342.78-DATUM,centralTop=347.74-DATUM;
class Batch{
 constructor(near){this.near=near;this.parts=new Map();}
 add(g,col){if(g.index){const old=g;g=g.toNonIndexed();old.dispose();}for(const name of Object.keys(g.attributes))if(name!=='position'&&name!=='normal')g.deleteAttribute(name);if(!g.attributes.normal)g.computeVertexNormals();if(!this.parts.has(col))this.parts.set(col,[]);this.parts.get(col).push(g);}
 tri(p,col){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p.flat(),3));g.computeVertexNormals();this.add(g,col);}
 panel(a,b,y,h,col,sign=1){if(h<=0)return;const p=[a[0],y,a[1]],q=[b[0],y,b[1]],Q=[b[0],y+h,b[1]],P=[a[0],y+h,a[1]];this.tri(sign>0?[p,Q,q,p,P,Q]:[p,q,Q,p,Q,P],col);}
 box(x,y,z,w,h,d,col,angle=0){const g=new THREE.BoxGeometry(w,h,d);g.rotateY(angle);g.translate(x,y+h/2,z);this.add(g,col);}
 cylinder(x,y,z,rt,rb,h,col){const g=new THREE.CylinderGeometry(rt,rb,h,this.near?8:6);g.translate(x,y+h/2,z);this.add(g,col);}
 cap(r,y,col){const g=new THREE.ShapeGeometry(new THREE.Shape(r.map(([x,z])=>new THREE.Vector2(x,-z))));g.rotateX(-Math.PI/2);g.translate(0,y,0);this.add(g,col);}
 finish(){const group=new THREE.Group();for(const [color,geo] of this.parts){const merged=mergeGeometries(geo,false);if(merged)group.add(new THREE.Mesh(merged,new THREE.MeshLambertMaterial({color,side:THREE.DoubleSide})));geo.forEach(g=>g.dispose());}return group;}
}
function frame(r){
 const p=r.slice(0,-1),cx=p.reduce((s,a)=>s+a[0],0)/p.length,cz=p.reduce((s,a)=>s+a[1],0)/p.length;
 return {cx,cz,local:p.map(([x,z])=>[x-cx,z-cz]),at:([x,z])=>[x-cx,z-cz]};
}
function arch(m,p,w,y,h,col,sign){
 const a=p(-w/2),b=p(w/2);m.panel(a,b,y,h-w*.46,col,sign);
 const cy=y+h-w*.46,center=p(0),v=[center[0],cy,center[1]],segments=m.near?8:4;
 for(let k=0;k<segments;k++){const t=Math.PI*k/segments,u=Math.PI*(k+1)/segments,A=p(Math.cos(t)*w/2),B=p(Math.cos(u)*w/2),a=[A[0],cy+Math.sin(t)*w*.46,A[1]],b=[B[0],cy+Math.sin(u)*w*.46,B[1]];m.tri(sign>0?[v,b,a]:[v,a,b],col);}
}
export function createBiltmorePublicExterior(b,{detail='near'}={}){
 if(!b?.biltmorePublicExterior)return null;
 if(detail==='lod'){
  const near=createBiltmorePublicExterior(b,{detail:'near'}),far=createBiltmorePublicExterior(b,{detail:'far'}),lod=new THREE.LOD();
  lod.position.copy(near.position);lod.name=near.name;lod.userData={...near.userData};
  near.position.set(0,0,0);far.position.set(0,0,0);lod.addLevel(near,0);lod.addLevel(far,680);return lod;
 }
 const main=b.biltmorePublicExterior==='main',f=frame(b.ring),r=f.local,m=new Batch(detail!=='far'),sign=Math.sign(area(r)),shared=new Set(b.biltmoreSharedEdges.split(';'));
 const roof=main?mainRoof:centralRoof,wallTop=main?mainCornice:centralRoof,stableBase=10.1;
 m.cap(r,roof,C.roof);
 for(let i=0;i<r.length;i++){
  const a=r[i],q=r[(i+1)%r.length],dx=q[0]-a[0],dz=q[1]-a[1],len=Math.hypot(dx,dz);
  if(len<.12)continue;
  const next=(i+1)%r.length;
  if(shared.has(edgeKey(b.ring[i],b.ring[next]))){
   // The higher central wing has only its visible solid return above the
   // adjoining main roof, not a duplicate full-height internal wall.
   if(!main)m.panel(a,q,mainRoof,centralRoof-mainRoof,C.brick,sign);
   continue;
  }
  const n=[dz/len*sign,-dx/len*sign],u=[dx/len,dz/len],P=(t,off)=>[a[0]+u[0]*t+n[0]*off,a[1]+u[1]*t+n[1]*off];
  const panel=(from,to,y,h,off,c)=>m.panel(P(from,off),P(to,off),y,h,c,sign);
  // Stable lower historic masonry and second-level sash bays shown in
  // August 2026 public exterior photography. The mutable ground-level
  // storefront/entry remains neutral, without tenant or access details.
  const portico=main&&len>100,portA=len*.32,portB=len*.68;
  panel(0,len,0,3.20,0,C.base);
  panel(0,len,3.20,wallTop-3.20,0,C.brick);
  for(const y of [1.18,2.35])panel(0,len,y,.045,.04,0xb0a189);
  for(const y of [3.20,stableBase-.43,stableBase+.25,wallTop-4.0,wallTop-1.02,wallTop-.38])panel(0,len,y,.25,.10,C.stone);
  if(len<2.5)continue;
  // Ordinary upper portion of the lower masonry tier. No ground-level
  // door positions, shopfront names, or current renovation claims.
  const lowerCount=Math.max(1,Math.round(len/(m.near?4.1:8.2))),lowerStep=len/lowerCount;
  for(let k=0;k<lowerCount;k++){
   const t=(k+.5)*lowerStep;if(portico&&t>portA-.5&&t<portB+.5)continue;
   const width=Math.min(1.38,lowerStep*.52);
   panel(t-width*.5-.12,t+width*.5+.12,4.10,3.62,.10,C.trim);
   panel(t-width*.5,t+width*.5,4.22,3.38,.155,C.glass);
   if(m.near){panel(t-.035,t+.035,4.22,3.38,.20,C.sash);panel(t-width*.5,t+width*.5,5.85,.065,.21,C.sash);}
  }
  if(portico){
   // Approximate shallow relief of the surviving classical two-level
   // portico, not its unsurveyed setback or access geometry. Historic
   // paired columns, upper arched sash bays and horizontal entablature
   // appear together in the 2025 and August 2026 actual photographs.
   panel(portA,portB,3.20,stableBase-3.20,.045,C.stone);
   panel(portA,portB,3.16,.42,.23,C.trim);
   panel(portA,portB,stableBase-.75,.75,.26,C.trim);
   const sets=7,sp=(portB-portA)/(sets-1);
   for(let k=0;k<sets;k++){
    const t=portA+k*sp;
    for(const d of [-.51,.51]){
     const at=t+d;if(at<portA-.65||at>portB+.65)continue;
     const column=P(at,.05);
     m.cylinder(column[0],3.52,column[1],.34,.38,stableBase-4.46,C.stone);
     m.cylinder(column[0],3.31,column[1],.43,.43,.24,C.trim);
     m.cylinder(column[0],stableBase-.93,column[1],.45,.36,.27,C.trim);
    }
    if(k<sets-1){
      const t0=t+sp*.5,w=Math.min(2.4,sp*.46);
      arch(m,v=>P(t0+v,.11),w+.28,4.20,4.15,C.trim,sign);
      arch(m,v=>P(t0+v,.17),w,4.36,3.83,C.glass,sign);
      if(m.near){panel(t0-.045,t0+.045,4.36,3.35,.23,C.sash);panel(t0-w*.5,t0+w*.5,6.35,.08,.24,C.sash);}
    }
   }
  }
  // Architectural regular brick sash rhythm from stable upper public
  // exterior photographs. No interior, access or operational information.
  const count=Math.max(1,Math.round(len/(m.near?3.28:6.55))),step=len/count;
  for(let k=0;k<count;k++){
   const t=(k+.5)*step,width=Math.min(1.42,step*.53);
   for(let kf=0;kf<9;kf++){
    const y=stableBase+1.15+kf*3.33;if(y+2.0>wallTop-3.45)break;
    panel(t-width*.5-.10,t+width*.5+.10,y-.11,2.36,.10,C.trim);
    panel(t-width*.5,t+width*.5,y,2.14,.155,C.glass);
    if(m.near){panel(t-.032,t+.032,y,2.14,.20,C.sash);panel(t-width*.5,t+width*.5,y+1.0,.065,.21,C.sash);}
    if(main&&(kf===0||kf===7)&&y+2.72<wallTop-3.6){
     // Simplified stable neo-Georgian triangular window pediment.
     const A=P(t-width*.58,.19),B=P(t+width*.58,.19),V=P(t,.19),p0=[A[0],y+2.34,A[1]],p1=[B[0],y+2.34,B[1]],p2=[V[0],y+2.64,V[1]];
     m.tri(sign>0?[p0,p2,p1]:[p0,p1,p2],C.trim);
    }
   }
   const y=wallTop-3.7;
   if(main){
    arch(m,v=>P(t+v,.10),width+.25,y-.10,2.72,C.trim,sign);
    arch(m,v=>P(t+v,.16),width,y,2.50,C.glass,sign);
    if(m.near){panel(t-.035,t+.035,y,2.2,.21,C.sash);panel(t-width*.5,t+width*.5,y+1.05,.07,.21,C.sash);}
   }
   if(m.near&&t>.15&&t<len-.15){const p=P(t,.10);m.box(p[0],wallTop-.62,p[1],.24,.26,.24,C.stone);}
  }
  // Original long facade pale corner/interval pilasters, not repeated
  // arbitrary panels on the smaller recessed wings.
  if(main&&len>20){
   const nPilaster=len>90?5:2;for(let k=0;k<nPilaster;k++){const t=.48+(len-.96)*k/(nPilaster-1);panel(Math.max(0,t-.49),Math.min(len,t+.49),stableBase,wallTop-stableBase-.2,.25,C.stone);}
  }
 }
 if(main){
  // Broad low sloped roof silhouette visible in 2024 aerial and exterior
  // image; no towers, roof equipment or operational elements.
  const a=[5.51,-3162],z=[-1.24,-3040.57],dx=z[0]-a[0],dz=z[1]-a[1],L=Math.hypot(dx,dz),u=[dx/L,dz/L],n=[dz/L,-dx/L];
  const p=(t,o,y)=>{const q=f.at([a[0]+u[0]*t+n[0]*o,a[1]+u[1]*t+n[1]*o]);return [q[0],y,q[1]];};
  const lo=339.8-DATUM,hi=342.40-DATUM,q0=p(27,1.15,lo),q1=p(95,1.15,lo),q2=p(95,3.25,lo),q3=p(27,3.25,lo),a0=p(28,2.2,hi),a1=p(94,2.2,hi);
  m.tri([q0,q1,a1,q0,a1,a0,q3,a0,a1,q3,a1,q2,q0,a0,q3,q1,q2,a1],C.upperRoof);
 }else{
  // Only a broad publicly visible higher architectural penthouse mass,
  // 10m-bin robust roof plateau and exterior photos; omit high returns
  // attributable to unverified other rooftop objects.
  const a=b.ring[3],z=b.ring[5],angle=Math.atan2(z[1]-a[1],z[0]-a[0]),ux=Math.cos(angle),uz=Math.sin(angle),nx=uz,nz=-ux;
  const center=f.at([15.8,-3102.1]);
  const Q=(x,y)=>[center[0]+nx*x+ux*y,center[1]+nz*x+uz*y];
  const cap=[Q(-4.2,-18),Q(4.2,-18),Q(4.2,18),Q(-4.2,18)],capSign=Math.sign(area(cap));
  for(let i=0;i<4;i++){
   const p=cap[i],q=cap[(i+1)%4],dx=q[0]-p[0],dz=q[1]-p[1],len=Math.hypot(dx,dz),n=[dz/len*capSign,-dx/len*capSign],P=(t,off)=>[p[0]+dx*t+n[0]*off,p[1]+dz*t+n[1]*off];
   m.panel(p,q,centralRoof,centralTop-centralRoof,C.brick,capSign);
   m.panel(P(0,.05),P(1,.05),centralTop-.45,.40,C.trim,capSign);
   const count=Math.max(1,Math.floor(len/(m.near?4:8)));
   for(let k=0;k<count;k++){const t=(k+.5)/count,w=Math.min(.18,1.4/len);arch(m,v=>P(t+v/len,.10),w*len,centralRoof+.67,2.4,C.trim,capSign);arch(m,v=>P(t+v/len,.16),w*len-.2,centralRoof+.78,2.2,C.glass,capSign);}
  }
  m.cap(cap,centralTop,C.roof);
 }
 const group=m.finish();group.position.set(f.cx,DATUM-300,f.cz);group.name=main?'Biltmore historic public commercial exterior':'Biltmore visible architectural upper mass';group.userData={landmark:true,model:'biltmorePublicOriginal',osmId:String(b.id),footprint:b.ring,authoredFoundation:true,visualOnly:true};return group;
}
