import {createReviewedBridgeTopMask} from './atlanta-bridge-deck-mask.js';
import {standaloneNorthPedestrianBridge} from './atlanta-north-pedestrian-bridge.js';
// Physical and render meshes derived from the *same* driveable road pieces.
// Dimensions are estimated except the published Fifth Street plaza width/depth.
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const down=(a,d)=>[a[0],a[1]-d,a[2]];
const up=(a,d)=>[a[0],a[1]+d,a[2]];
const quad=(a,b,c,d)=>[...a,...b,...c,...c,...b,...d];
const side=(a,b,offset)=>{const d=dist(a,b);return [a[0]+(b[0]-a[0])*offset/d,a[1],a[2]+(b[2]-a[2])*offset/d]};
function edges(piece){
 const v=piece.vertices;return [v.slice(0,3),v.slice(3,6),v.slice(6,9),v.slice(15,18)];
}
function face(a,b,c,d){return quad(a,b,c,d)}
function mesh(vertices){return {vertices:Float32Array.from(vertices),indices:Uint32Array.from({length:vertices.length/3},(_,i)=>i)}}
// Outer mouth vertices on the same .055m-lowered deck as each adjoining
// approach. The ordered fan closes only the exterior perimeter.
const junctionDeckCache=new WeakMap();
function junctionDeck(p){
 const cached=junctionDeckCache.get(p);if(cached)return cached;
 const outer=new Map(),rim=[];
 for(const m of p.mouths){
  const [a,b]=m.ends,va=down(side(a,b,-m.deckExtra),.055),vb=down(side(b,a,-m.deckExtra),.055);
  outer.set(a,va);outer.set(b,vb);rim.push(va,vb);
 }
 const center=down(p.vertices.slice(0,3),.055);
 rim.sort((a,b)=>Math.atan2(a[2]-center[2],a[0]-center[0])-Math.atan2(b[2]-center[2],b[0]-center[0]));
 const deck={outer,rim,center};junctionDeckCache.set(p,deck);return deck;
}
function junctionDeckHeight(p,x,z){
 const {rim,center}=junctionDeck(p),a=center;
 for(let i=0;i<rim.length;i++){
  const b=rim[i],c=rim[(i+1)%rim.length],area=(q,r,s)=>(r[0]-q[0])*(s[2]-q[2])-(r[2]-q[2])*(s[0]-q[0]),den=area(a,b,c);
  if(Math.abs(den)<1e-7)continue;
  const q=[x,0,z],u=area(q,b,c)/den,v=area(a,q,c)/den,w=1-u-v;
  if(Math.min(u,v,w)>=-1e-6)return u*a[1]+v*b[1]+w*c[1]+.055;
 }
 return null;
}
// The sidewalk renderer uses exactly the already-built physical deck
// triangles, not a broad centerline-height approximation. This is public
// scenery geometry; no routing or controller input is supplied.
function bridgeDeckCorners(p){
 const [l0,r0,l1,r1]=edges(p),s=p.structure,plaza=s.kind==='fifth-plaza',extra=s.width?(s.width-p.width)/2:.55;
 const northLeft=l0[2]<r0[2],lExtra=extra+(plaza?(northLeft?3.8:-3.8):0),rExtra=extra+(plaza?(northLeft?-3.8:3.8):0);
 return [down(side(l0,r0,-lExtra),.055),down(side(r0,l0,-rExtra),.055),down(side(l1,r1,-lExtra),.055),down(side(r1,l1,-rExtra),.055)];
}
export function bridgeDeckTopTriangles(p,mask=null){
 if(!p.structure)return [];
 let vertices;
 if(p.junction){
  if(p.structure.kind!=='elevated-junction')return [];
  const {rim,center}=junctionDeck(p);vertices=rim.flatMap((a,i)=>[...center,...rim[(i+1)%rim.length],...a]);
 }else vertices=face(...bridgeDeckCorners(p));
 return mask?mask.clip(p,vertices):vertices;
}
function distanceToSegment(p,a,b){const dx=b[0]-a[0],dz=b[2]-a[2],d=dx*dx+dz*dz,t=d?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[2]-a[2])*dz)/d)):0;return {distance:Math.hypot(p[0]-a[0]-dx*t,p[2]-a[2]-dz*t),y:a[1]+(b[1]-a[1])*t}}
function boxAt(point,base,halfX,halfZ,angle=0){
 const [x,y,z]=point,c=Math.cos(angle),s=Math.sin(angle);
 const top=(u,v)=>[x+c*u-s*v,y,z+s*u+c*v],a=top(-halfX,-halfZ),b=top(halfX,-halfZ),d=top(-halfX,halfZ),e=top(halfX,halfZ);
 const low=p=>[p[0],base,p[2]],A=low(a),B=low(b),D=low(d),E=low(e);
 return [...face(a,b,d,e),...face(A,D,B,E),...face(a,A,b,B),...face(d,e,D,E),...face(a,d,A,D),...face(b,B,e,E)];
}
export function buildBridgeGeometry(pieces,elevation,paths=[]){
 const ground=[],solid=[],batches=new Map(),supports=[],spans=new Map(),bucket=new Map(),reviewedMask=createReviewedBridgeTopMask(pieces);
 const add=(color,v,physics='solid')=>{if(!batches.has(color))batches.set(color,[]);batches.get(color).push(...v);if(physics==='solid')solid.push(...v);if(physics==='ground')ground.push(...v)};
 // Index lower road strips so a pier or retaining wall cannot occupy traffic.
 for(const p of pieces){if(p.junction)continue;const [l0,r0,l1,r1]=edges(p),a=mix(l0,r0,.5),b=mix(l1,r1,.5);
  for(let x=Math.floor((Math.min(a[0],b[0])-p.width/2-2)/24);x<=Math.floor((Math.max(a[0],b[0])+p.width/2+2)/24);x++)
   for(let z=Math.floor((Math.min(a[2],b[2])-p.width/2-2)/24);z<=Math.floor((Math.max(a[2],b[2])+p.width/2+2)/24);z++){
    let k=x+','+z;if(!bucket.has(k))bucket.set(k,[]);bucket.get(k).push({p,a,b})
   }
 }
 function clear(point,current,margin){
  const local=bucket.get(Math.floor(point[0]/24)+','+Math.floor(point[2]/24))||[];
  for(const {p,a,b} of local){if(p.roadId===current.roadId)continue;const r=distanceToSegment(point,a,b);
   if(r.distance<p.width/2+margin&&r.y<point[1]+.1)return false;
  }return true;
 }
 for(const p of pieces){
  if(p.junction){
   if(p.structure?.kind!=='elevated-junction')continue;
   // Join the exterior deck extensions around a single shared pavement fan.
   // No transverse end rail or barrier across an incoming road mouth.
   const {outer,rim,center}=junctionDeck(p),depth=p.structure.thickness;
   for(let i=0;i<rim.length;i++){
    const a=rim[i],b=rim[(i+1)%rim.length];
    add('#a9aaa4',reviewedMask?reviewedMask.clip(p,[...center,...b,...a]):[...center,...b,...a],'ground');
    add('#a0a29a',[...down(center,depth),...down(a,depth),...down(b,depth)]);
   }
   for(const [i,j] of p.boundaryEdges){
    const a=outer.get(i),b=outer.get(j);
    if(!a||!b)continue;
    add('#93948e',face(a,down(a,depth),b,down(b,depth)));
    // Connect rail cross sections exactly to adjacent approach rail ends.
    const opposite=v=>p.mouths.find(m=>m.ends.includes(v)).ends.find(q=>q!==v);
    const ai=side(a,outer.get(opposite(i)),.32),bi=side(b,outer.get(opposite(j)),.32),A=up(a,1.05),B=up(b,1.05),AI=up(ai,1.05),BI=up(bi,1.05);
    add('#c0beb3',[...face(a,A,b,B),...face(ai,bi,AI,BI),...face(A,AI,B,BI)]);
   }
   continue;
  }
  const [l0,r0,l1,r1]=edges(p);
  if(!p.structure){
   // Approach walls are only built alongside an actually elevated fill and
   // only where no other source road occupies the footprint.
   if(p.terrainGap>.9&&p.terrainGap<8&&!p.tunnel){
    for(const [a,b,oppA,oppB] of [[l0,l1,r0,r1],[r0,r1,l0,l1]]){
     const aa=side(a,oppA,-.32),bb=side(b,oppB,-.32),mid=mix(aa,bb,.5);
     if(![aa,bb,mid].every(v=>clear(v,p,.7)))continue;
     const ga=elevation(aa[0],aa[2]),gb=elevation(bb[0],bb[2]);if(ga==null||gb==null||aa[1]-ga<.6||bb[1]-gb<.6)continue;
     add('#8f9089',face(aa,[aa[0],ga-.5,aa[2]],bb,[bb[0],gb-.5,bb[2]]));
    }
   }
   continue;
  }
  const s=p.structure,plaza=s.kind==='fifth-plaza';
  // Shared physical deck envelope, including measured plaza asymmetry.
  const [a,b,c,d]=bridgeDeckCorners(p);
  const A=down(a,s.thickness),B=down(b,s.thickness),C=down(c,s.thickness),D=down(d,s.thickness);
  add('#a9aaa4',reviewedMask?reviewedMask.clip(p,face(a,b,c,d)):face(a,b,c,d),'ground');
  // Only underside and edge faces are obstacle geometry; road above is the
  // shared top pavement mesh, so the wheels cannot hit invisible walls.
  // Keep the conservative collidable underside at full beam depth; render
  // the thinner slab underside and the actual-looking longitudinal beams.
  // No visual beam extends below the proven physical clearance envelope.
  solid.push(...face(A,C,B,D));
  add('#93948e',[...face(a,A,c,C),...face(b,d,B,D)]);
  const slabDepth=plaza?.28:.32,beamRise=Math.max(.02,s.thickness-slabDepth);
  add('#a0a29a',face(up(A,beamRise),up(C,beamRise),up(B,beamRise),up(D,beamRise)),'visual');
  const end0=Math.abs(p.station-s.start)<.02,end1=Math.abs(p.station+p.length-s.end)<.02;
  if(end0)add('#93948e',face(a,b,A,B));
  if(end1)add('#93948e',face(c,C,d,D));
  // Original concrete rails/planter edge, outside the traffic surface.
  for(const [v0,v1,o0,o1] of [[a,c,b,d],[b,d,a,c]]){
   const width=plaza?.55:.32,h=plaza?.85:1.05;
   const inner0=side(v0,o0,width),inner1=side(v1,o1,width);
   const u0=up(v0,h),u1=up(v1,h),ui0=up(inner0,h),ui1=up(inner1,h);
   add('#c0beb3',[...face(v0,u0,v1,u1),...face(inner0,inner1,ui0,ui1),...face(u0,ui0,u1,ui1)]);
   if(plaza){
    // Actual plaza has broad landscaped areas beyond 24' sidewalks.
    const near0=side(v0,o0,Math.max(.65,dist(v0,side(l0,r0,p.width/2))-14.63));
    const near1=side(v1,o1,Math.max(.65,dist(v1,side(l1,r1,p.width/2))-14.63));
    add('#708159',face(up(inner0,.05),up(near0,.05),up(inner1,.05),up(near1,.05)),'visual');
   }
  }
  // Thin visual beam ribs under the slab provide readable structural scale.
  // Never extend below the physical clearance envelope.
  const beamCount=plaza?28:Math.max(2,Math.round((p.width+1.1)/2.2));
  for(let j=0;j<beamCount;j++){
   const f=(j+.5)/beamCount,delta=.25/(dist(A,B)||1);
   const q0=mix(A,B,Math.max(0,f-delta)),q1=mix(A,B,Math.min(1,f+delta)),q2=mix(C,D,Math.max(0,f-delta)),q3=mix(C,D,Math.min(1,f+delta));
   const t0=up(q0,beamRise),t1=up(q1,beamRise),t2=up(q2,beamRise),t3=up(q3,beamRise);
   add('#858781',[...face(q0,q2,q1,q3),...face(q0,t0,q2,t2),...face(q1,q3,t1,t3)],'visual');
  }
  const k=p.roadId+':'+s.start+':'+s.end;if(!spans.has(k))spans.set(k,[]);spans.get(k).push(p);
 }
 // A support bent is a set of columns, each individually checked against
 // lower road strips. If a suitable median/ground area is not available,
 // keep a clear span instead of making a fabricated blocking pier.
 for(const span of spans.values()){
  span.sort((a,b)=>a.station-b.station);
  const s=span[0].structure,len=s.end-s.start,plaza=s.kind==='fifth-plaza';
  if(len<12)continue;
  // End abutments are grounded transverse walls only if their full width
  // lies outside every lower lane. Do not invent supports across traffic.
  if(!plaza)for(const [p,f] of [[span[0],0],[span.at(-1),1]]){
   if(f===0&&Math.abs(p.station-s.start)>.05||f===1&&Math.abs(p.station+p.length-s.end)>.05)continue;
   const [l0,r0,l1,r1]=edges(p),l=mix(l0,l1,f),r=mix(r0,r1,f),a=down(side(l,r,-.45),s.thickness+.08),b=down(side(r,l,-.45),s.thickness+.08),mid=mix(a,b,.5);
   const width=dist(a,b),probes=Array.from({length:Math.ceil(width/1.2)+1},(_,i)=>mix(a,b,i/Math.ceil(width/1.2)));
   if(!probes.every(q=>clear(q,p,.85)))continue;
   const vals=probes.map(q=>elevation(q[0],q[2])).filter(v=>v!=null);if(vals.length!==probes.length)continue;
   const base=Math.min(...vals)-.4;if(mid[1]-base<.8)continue;
   add('#969791',boxAt(mid,base,width/2,.55,Math.atan2(r[2]-l[2],r[0]-l[0])));
  }
  const stations=plaza?[s.start+len/2]:Array.from({length:Math.max(1,Math.ceil(len/30)-1)},(_,i)=>s.start+len*(i+1)/(Math.max(1,Math.ceil(len/30)-1)+1));
  for(const target of stations){
   // Seek the nearest actual unobstructed median/shoulder within 12m for
   // generic bridges. A support is optional if the mapped lanes fill it.
   // For Fifth Street stay with the measured two-span central bent.
   const alternatives=plaza?[target]:[target,...[2,4,6,8,10,12].flatMap(v=>[target-v,target+v])];
   for(const st of alternatives){
    if(st<s.start+3||st>s.end-3)continue;
    const p=span.find(v=>st>=v.station-.001&&st<=v.station+v.length+.001);if(!p)continue;
    const f=Math.max(0,Math.min(1,(st-p.station)/p.length)),[l0,r0,l1,r1]=edges(p),l=mix(l0,l1,f),r=mix(r0,r1,f),middle=mix(l,r,.5);
    const offsets=plaza?[-28,-17,-6,6,17,28]:[0];const angle=Math.atan2(r[2]-l[2],r[0]-l[0]);let count=0;
    for(const offset of offsets){
     const q=down(side(middle,r,offset),s.thickness+.08),base=elevation(q[0],q[2]);
     if(base==null||q[1]-base<1.3||!clear(q,p,1.35)||supports.some(v=>v.roadId===p.roadId&&Math.hypot(v.point[0]-q[0],v.point[2]-q[2])<2.5))continue;
     const vertices=boxAt(q,base-.45,plaza?.7:.8,plaza?.65:.8,angle);
     add('#969791',vertices);supports.push({roadId:p.roadId,point:q,base});count++;
    }
    if(count)break;
   }
  }
 }
 const pedestrianBridge=standaloneNorthPedestrianBridge(paths,pieces,elevation);if(pedestrianBridge){add('#b1afa5',pedestrianBridge.ground,'ground');add('#8b8981',pedestrianBridge.slab);add('#6d706f',pedestrianBridge.rails);add('#908e85',pedestrianBridge.supports);}
 return {pedestrianBridge,visual:[...batches].map(([color,vertices])=>({color,vertices})),groundMesh:ground.length?mesh(ground):null,solidMesh:solid.length?mesh(solid):null,supports,spans:spans.size};
}
// Mapped paths on a plaza/bridge are visually placed on the deck, not on
// bare-earth elevation under the interstate. Tunnel paths remain below.
export function bridgeSurfaceHeight(pieces,x,z,tags={}){
 if(tags.tunnel&&tags.tunnel!=='no'||Number(tags.layer)<0)return null;
 let result=null;
 for(const p of pieces){
  if(!p.structure)continue;
  if(p.structure.kind==='elevated-junction'){if(tags.bridge&&tags.bridge!=='no'||Number(tags.layer)>0){const y=junctionDeckHeight(p,x,z);if(y!=null)result=result==null?y:Math.max(result,y);}continue;}
  if(p.structure.kind!=='fifth-plaza'&&!(tags.bridge&&tags.bridge!=='no'||Number(tags.layer)>0))continue;
  const [l0,r0,l1,r1]=edges(p),a=mix(l0,r0,.5),b=mix(l1,r1,.5);
  const d=distanceToSegment([x,0,z],a,b),w=p.structure.width??p.width+1.1;
  const dx=b[0]-a[0],dz=b[2]-a[2],len=dx*dx+dz*dz,t=len?((x-a[0])*dx+(z-a[2])*dz)/len:0;
  if(t>=-1.5/Math.sqrt(len)&&t<=1+1.5/Math.sqrt(len)&&d.distance<=w/2)result=result==null?d.y:Math.max(result,d.y);
 }
 return result;
}
