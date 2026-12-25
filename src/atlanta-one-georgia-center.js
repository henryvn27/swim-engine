// Original exterior interpretation of One Georgia Center only. The ordinary
// mapped volume, foundation, roof and collision resolver remain authoritative.
// Reference geometry and current source signature: docs/atlanta-one-georgia-center.md.
import * as THREE from 'three';
const ringSignature='[[-33.4,-2440.12],[-32.91,-2409.7],[-32.75,-2399.76],[-50.5,-2399.48],[-61.47,-2399.3],[-72.37,-2399.12],[-73.01,-2439.48],[-51.6,-2439.83],[-33.4,-2440.12]]';
export function isOneGeorgiaCenter(b,envelope){
 const t=b.tags??{};
 return String(b.id)==='30978402'&&t.building==='commercial'&&String(t.height)==='113'&&String(t['building:levels'])==='28'&&!b.holes?.length&&!b.stackBaseRing&&!b.visualBaseRing&&!t['building:part']&&envelope?.valid&&envelope.roofTop===113&&envelope.minHeight===0&&!envelope.shapedRoof&&JSON.stringify(b.ring)===ringSignature;
}
const palette={marble:0xc9c6bb,return:0xb5b2a9,glass:0x38444b,crown:0xc0bdb4,baseGlass:0x43525a};
const layout={plinth:.65,base:9,body:95.8,top:113,tiers:21,bayPitch:2.48};
// One page-lifetime, original 1x128 opaque band pattern for the far glazing.
// Vertically aligned to the near floor pitch; mipmaps soften the skyline
// pattern instead of turning small dark slots into hard shimmering geometry.
let farFloorTexture;
function floorTexture(){
 if(farFloorTexture)return farFloorTexture;
 const pixels=new Uint8Array(128*4),pitch=(layout.body-layout.base)/layout.tiers;
 for(let j=0;j<128;j++){const y=(j+.5)/128*pitch,c=y<.58||y>pitch-.42?palette.marble:palette.glass;pixels.set([c>>16,(c>>8)&255,c&255,255],j*4);}
 farFloorTexture=new THREE.DataTexture(pixels,1,128,THREE.RGBAFormat);farFloorTexture.colorSpace=THREE.SRGBColorSpace;farFloorTexture.wrapT=THREE.RepeatWrapping;farFloorTexture.magFilter=THREE.LinearFilter;farFloorTexture.minFilter=THREE.LinearMipmapLinearFilter;farFloorTexture.generateMipmaps=true;farFloorTexture.needsUpdate=true;
 return farFloorTexture;
}
export function createOneGeorgiaCenterFacade(b,base,envelope,{near=false}={}){
 if(!isOneGeorgiaCenter(b,envelope)||!Number.isFinite(base))return null;
 const r=b.ring.slice(0,-1),center=r.reduce((s,p)=>[s[0]+p[0]/r.length,s[1]+p[1]/r.length],[0,0]),bins=new Map();
 const winding=Math.sign(r.reduce((s,a,i)=>{const q=r[(i+1)%r.length];return s+a[0]*q[1]-q[0]*a[1]},0));
 const quad=(a,c,d,e,color)=>{
  if(!bins.has(color))bins.set(color,[]);
  // Ring positive in x/z -> outward normal for ascending quad winding.
  bins.get(color).push(...(winding>0?[a,e,c,c,e,d]:[a,c,e,c,d,e]).flat());
 };
 let baysTotal=0;
 for(let i=0;i<r.length;i++){
  const a=r[i],b=r[(i+1)%r.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]),count=Math.max(1,Math.round(len/layout.bayPitch));baysTotal+=count;
  // Move each point toward the interior, preserving all mapped outline extrema.
  // At split source edges the same endpoint maps to the same depth.
  const p=(u,y,inset=0)=>{const x=a[0]+(b[0]-a[0])*u,z=a[1]+(b[1]-a[1])*u,k=inset/20;return [x+(center[0]-x)*k,base+y,z+(center[1]-z)*k];};
  const panel=(u,v,y,h,depth,color)=>quad(p(u,y,depth),p(v,y,depth),p(v,h,depth),p(u,h,depth),color);
  const slope=(u,v,y,h,d0,d1,color)=>quad(p(u,y,d0),p(v,y,d1),p(v,h,d1),p(u,h,d0),color);
  const ledge=(u,v,y,outer,inner,color)=>quad(p(u,y,outer),p(v,y,outer),p(v,y,inner),p(u,y,inner),color);
  // Plinth and the continuous opaque crown; no historic lettering or roof
  // equipment inferred. Original cap remains in the existing scene pipeline.
  panel(0,1,0,layout.plinth,0,'marble');
  panel(0,1,layout.base-.55,layout.base,0,'marble');
  panel(0,1,layout.body,layout.body+.52,0,'marble');
  panel(0,1,layout.top-.48,layout.top,0,'marble');
  for(let k=0;k<count;k++){
   const u=k/count,v=(k+1)/count,w=v-u;
   // Between projected marble fins, narrow and deeply recessed glazing.
   // Far retains exact bay counts and floor rhythm, but uses flatter returns.
   const e=u+w*.28,f=u+w*.72,cut=near?.07:.035,depth=near?.46:.24;
   const left=e-w*cut,right=f+w*cut;
   panel(u,left,layout.base,layout.body,0,'marble');panel(right,v,layout.base,layout.body,0,'marble');
   slope(left,e,layout.base,layout.body,0,depth,'return');slope(f,right,layout.base,layout.body,depth,0,'return');
   const pitch=(layout.body-layout.base)/layout.tiers;
   // Continuous dark inset face; only opaque stone bands project from it.
   // Near: a single strip per visible band avoids thousands of duplicate
   // pane side faces. Far: the inset strip samples the same pitch via UV.
   panel(e,f,layout.base,layout.body,depth,'glass');
   if(near)for(let n=0;n<=layout.tiers;n++){
    const y=layout.base+n*pitch,lo=Math.max(layout.base,y-.42),hi=Math.min(layout.body,y+.58),front=depth*.46;
    const u0=left+(e-left)*front/depth,v0=right+(f-right)*front/depth;
    panel(u0,v0,lo,hi,front,'marble');
    if(lo>layout.base)ledge(e,f,lo,front,depth,'return');if(hi<layout.body)ledge(e,f,hi,front,depth,'marble');
   }
   // Public photographed tall base columns and recessed dark glazing.
   const b0=u+w*.20,b1=v-w*.20;
   panel(u,b0,layout.plinth,layout.base-.55,0,'marble');panel(b1,v,layout.plinth,layout.base-.55,0,'marble');
   slope(b0,b0+w*.04,layout.plinth,layout.base-.55,0,depth,'return');
   slope(b1-w*.04,b1,layout.plinth,layout.base-.55,depth,0,'return');
   panel(b0+w*.04,b1-w*.04,layout.plinth,layout.base-.55,depth,'baseGlass');
   // Windowless tall marble crown with shallowly recessed vertical panels.
   const y=layout.body+.52,h=layout.top-.48;
   panel(u,left,y,h,0,'marble');panel(right,v,y,h,0,'marble');
   slope(left,e,y,h,0,.09,'return');slope(f,right,y,h,.09,0,'return');panel(e,f,y,h,.09,'crown');
   // Close the inset surfaces at top/bottom entry band, body and crown.
   for(const [yy,d] of [[layout.plinth,depth],[layout.base-.55,depth],[layout.base,depth],[layout.body,depth],[layout.body+.52,.09],[layout.top-.48,.09]])ledge(u,v,yy,0,d,'marble');
  }
 }
 const underside=new THREE.ShapeGeometry(new THREE.Shape(r.map(([x,z])=>new THREE.Vector2(x,-z)))).toNonIndexed();
 underside.rotateX(-Math.PI/2);underside.translate(0,base,0);
 const bottom=underside.attributes.position.array;for(let i=0;i<bottom.length;i+=9)bins.get('marble').push(...bottom.subarray(i,i+3),...bottom.subarray(i+6,i+9),...bottom.subarray(i+3,i+6));underside.dispose();
 const group=new THREE.Group();group.name='One Georgia Center';group.userData={osmId:'30978402',oneGeorgiaCenterFacade:true,near,sourceFootprint:b.ring,bayCount:baysTotal,visibleTiers:layout.tiers,photoApproximation:true};
 for(const [role,verts] of bins){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.computeVertexNormals();const useFloorTexture=role==='glass'&&!near;
  if(useFloorTexture){const p=g.attributes.position,uv=new Float32Array(p.count*2),pitch=(layout.body-layout.base)/layout.tiers;for(let i=0;i<p.count;i++){uv[2*i]=.5;uv[2*i+1]=(p.getY(i)-base-layout.base)/pitch;}g.setAttribute('uv',new THREE.BufferAttribute(uv,2));}
  const mesh=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:useFloorTexture?0xffffff:palette[role],...(useFloorTexture?{map:floorTexture()}:{}),side:THREE.DoubleSide}));mesh.userData.oneGeorgiaCenterRole=role;group.add(mesh);}
 return group;
}
