import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export const treeKind=species=>/pine|cedar|fir|spruce|juniper|cypress|pinus|cedrus|taxodium|picea|tsuga|abies/i.test(String(species))?'conifer':/magnolia/i.test(String(species))?'magnolia':'broadleaf';
// Public species/genus records retain their measured location and dimensions.
// A morphology is a bounded visual class, not an exact botanical replica.
export const TREE_PROFILES=Object.freeze({
 oak:{base:.27,radius:.36,shape:'dome',lobes:24,cards:11,leafSize:.18,cluster:.24,bark:'rough',branches:'spread',colors:['#4a703d','#5e8248','#3b6538','#72964f']},
 maple:{base:.32,radius:.32,shape:'oval',lobes:21,cards:12,leafSize:.19,cluster:.23,bark:'rough',branches:'spread',colors:['#4b803c','#628c48','#497943','#749b58']},
 tulip:{base:.44,radius:.29,shape:'spire',lobes:22,cards:10,leafSize:.17,cluster:.22,bark:'rough',branches:'leader',colors:['#5b834a','#688d4a','#4d773d']},
 pine:{base:.50,radius:.24,shape:'whorled',lobes:22,cards:9,leafSize:.20,cluster:.23,bark:'rough',branches:'whorl',colors:['#3a5f3a','#4e7544','#416b47']},
 conifer:{base:.18,radius:.24,shape:'cone',lobes:22,cards:8,leafSize:.19,cluster:.20,bark:'rough',branches:'leader',colors:['#3d6345','#53764a','#385b3d']},
 magnolia:{base:.23,radius:.29,shape:'pyramid',lobes:24,cards:12,leafSize:.19,cluster:.24,bark:'rough',branches:'leader',colors:['#365f37','#4b703b','#41613b']},
 elm:{base:.40,radius:.38,shape:'vase',lobes:22,cards:10,leafSize:.19,cluster:.22,bark:'rough',branches:'vase',colors:['#548147','#69954d','#4c783e']},
 dogwood:{base:.34,radius:.41,shape:'tiers',lobes:20,cards:10,leafSize:.20,cluster:.22,bark:'rough',branches:'horizontal',colors:['#628b4d','#7c9e59','#527d42']},
 crape:{base:.44,radius:.35,shape:'sprays',lobes:21,cards:9,leafSize:.17,cluster:.20,bark:'smooth',branches:'vase',colors:['#628448','#71974f','#4e793c']},
});
const random=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453123;return v-Math.floor(v)};
export function treeSpeciesProfile(tree={}){
 if(Object.hasOwn(TREE_PROFILES,tree.visualProfile))return tree.visualProfile;
 const label=((tree.species??'')+' '+(tree.genus??'')).toLowerCase();
 if(/(?:loblolly|slash pine|longleaf|shortleaf|virginia pine|white pine|pinus|\bpine\b)/.test(label))return 'pine';
 if(/(?:cedar|fir|spruce|juniper|cypress|cedrus|taxodium|picea|tsuga|abies|cryptomeria)/.test(label))return 'conifer';
 if(/magnolia|sweetbay/.test(label))return 'magnolia';
 if(/crap[e]?myrtle|crape\s+myrtle|crepe\s+myrtle|lagerstroemia/.test(label))return 'crape';
 if(/dogwood|cornus|redbud|cercis|serviceberry|amelanchier|cherry|prunus/.test(label))return 'dogwood';
 if(/elm|ulmus|zelkova|hackberry|celtis/.test(label))return 'elm';
 if(/tulip tree|tulip poplar|yellow poplar|liriodendron|sweetgum|liquidambar|black tupelo|nyssa/.test(label))return 'tulip';
 if(/maple|acer|birch|betula|hornbeam|carpinus/.test(label))return 'maple';
 if(/oak|quercus|beech|fagus|hickory|carya|chestnut|castanea/.test(label))return 'oak';
 if(/holly|ilex|laurelcherry/.test(label))return 'magnolia';
 // Not an inferred exact identity: deterministic regional canopy/ornamental
 // morphology when the map has no known species or a family not modeled.
 const tall=(tree.height??tree.h??8)>12,seed=random((tree.x??0)*19+(tree.z??0)*31+405),pot=tall?['oak','oak','maple','tulip','pine','elm']:['oak','maple','maple','elm','magnolia','dogwood','crape','pine'];
 return pot[Math.min(pot.length-1,Math.floor(seed*pot.length))];
}
export function treeDefaultRadius(tree){return (tree.height??tree.h??8)*TREE_PROFILES[treeSpeciesProfile(tree)].radius;}
function normalize(g){
 const a=g.attributes.position;let radius=0,min=Infinity,max=-Infinity;
 for(let i=0;i<a.count;i++){radius=Math.max(radius,Math.hypot(a.getX(i),a.getZ(i)));min=Math.min(min,a.getY(i));max=Math.max(max,a.getY(i));}
 for(let i=0;i<a.count;i++)a.setXYZ(i,a.getX(i)/radius,(a.getY(i)-min)/(max-min)*2-1,a.getZ(i)/radius);a.needsUpdate=true;g.computeVertexNormals();return g;
}
// Each profile distributes foliage clusters differently, preserving silhouette
// with the same count/triangle ceiling as the old crossed-card crowns.
export function treeCrownGeometry(kind,near=true){
 const spec=TREE_PROFILES[kind==='broadleaf'?'oak':kind]??TREE_PROFILES.oak,positions=[],uvs=[],golden=2.399963;
 const n=near?spec.lobes:9,cardCount=near?spec.cards:5;
 for(let i=0;i<n;i++){
  const t=(i+.5)/n,a=i*golden+random(i+17)*.45,v=1-2*t,ball=Math.sqrt(1-v*v);
  let y=v*.66,rad=ball*.62,aspect=1;
  switch(spec.shape){
   case 'dome': y=.62*v-.20*ball;rad=Math.pow(ball,.63)*(.67+.13*Math.sin(i*4));break;
   case 'oval': y=v*.77;rad=ball*(.54+.055*Math.sin(i*5));aspect=1.18;break;
   case 'spire': y=v*.83;rad=(.12+.60*t)*(.72+.16*Math.sin(i*3));aspect=1.18;break;
   case 'pyramid': y=.83*v;rad=(.16+.59*t)*(.82+.12*Math.sin(i*3));aspect=1.08;break;
   case 'cone': {const level=i%6,f=level/5;y=-.69+f*1.38;rad=(.78-.67*f)*(.82+.13*Math.sin(i));aspect=.78;break;}
   case 'whorled': {const level=i%4,f=level/3;y=-.49+f*.96+.09*Math.sin(i*7);rad=(.76-.30*f)*(.82+.17*Math.sin(i*4));aspect=.71;break;}
   case 'vase': y=.95*v;rad=ball*(.16+.69*(1-t));aspect=.83;break;
   case 'tiers': {const level=i%3,f=level/2;y=-.47+f*.88+.11*Math.sin(i*3);rad=(.83-.26*f)*(.76+.18*Math.sin(i*2));aspect=.68;break;}
   case 'sprays': {const upper=.1+.45*(1-t);y=upper+.21*Math.sin(i*5);rad=.43+.26*Math.sin(i*7);aspect=.68;break;}
  }
  const c=new THREE.Vector3(Math.cos(a)*rad,y,Math.sin(a)*rad);
  for(let j=0;j<cardCount;j++){
   const k=i*cardCount+j,d=(j+.5)/cardCount,sy=1-2*d,theta=j*golden+i*.27,rr=Math.sqrt(1-sy*sy)*spec.cluster;
   const center=c.clone().add(new THREE.Vector3(Math.cos(theta)*rr,sy*spec.cluster*aspect,Math.sin(theta)*rr));
   const axis=new THREE.Vector3(Math.cos(theta),.40*Math.sin(k*2.7),Math.sin(theta)).normalize(),vertical=new THREE.Vector3(-axis.z*.45,1,axis.x*.45).normalize();
   const size=(near?spec.leafSize:.32)+.065*(.5+.5*Math.sin(k*11.7)),w=vertical.multiplyScalar(size*aspect),u=axis.multiplyScalar(size);
   const p=center.clone().sub(u).sub(w),q=center.clone().add(u).sub(w),r=center.clone().add(u).add(w),s=center.clone().sub(u).add(w);
   for(const [point,x,z] of [[p,0,0],[q,1,0],[r,1,1],[p,0,0],[r,1,1],[s,0,1]]){positions.push(point.x,point.y,point.z);uvs.push(x,z);}
  }
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
 const result=normalize(g),colors=[];for(let i=0;i<result.attributes.position.count;i+=3){const f=.80+.20*(.5+.5*Math.sin(i*12.9898));for(let j=0;j<3;j++)colors.push(f,f,f);}result.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));return result;
}
function branchGeometry(shape){
 const parts=[];const count=shape==='whorl'?6:5;
 const leader=new THREE.CylinderGeometry(.009,.045,1.39,5);leader.translate(0,.145,0);parts.push(leader);
 for(let i=0;i<count;i++){
  const a=i*2*Math.PI/count,flat=shape==='horizontal'||shape==='whorl',vase=shape==='vase',leader=shape==='leader',r=leader?.44:flat?.80:vase?.72:.68;
  const y=flat?-.15+(i%3)*.24:vase?.56:leader?.55:.22+Math.sin(i)*.13;
  const from=new THREE.Vector3(0,flat?y-.20:-.55,0),to=new THREE.Vector3(Math.cos(a)*r,y,Math.sin(a)*r),dir=to.clone().sub(from);
  const g=new THREE.CylinderGeometry(.010,.038,dir.length(),4);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize()));g.translate(...from.add(to).multiplyScalar(.5));parts.push(g);
 }
 const merged=mergeGeometries(parts,false);parts.forEach(g=>g.dispose());return merged;
}
// Conservative radial envelope by normalized crown-height band. Triangle
// intersections with each band plane are included: alpha-card interiors and
// branch faces cannot extend beyond this radius. Both LODs share one fit.
const bandCache=new Map();
export function treeCrownBands(kind){
 if(bandCache.has(kind))return bandCache.get(kind);
 const bands=Array.from({length:8},(_,i)=>({lo:i/8,hi:(i+1)/8,radius:0}));
 const include=(geometry,yAt)=>{
  const p=geometry.attributes.position,indices=geometry.index;
  for(let i=0;i<(indices?.count??p.count);i+=3){
   const points=[0,1,2].map(j=>{const k=indices?indices.getX(i+j):i+j;return [p.getX(k),yAt(p.getY(k)),p.getZ(k)]});
   for(const b of bands){
    const push=(a)=>{b.radius=Math.max(b.radius,Math.hypot(a[0],a[2]));};
    for(const a of points)if(a[1]>=b.lo-1e-8&&a[1]<=b.hi+1e-8)push(a);
    for(let j=0;j<3;j++){const a=points[j],c=points[(j+1)%3];for(const y of [b.lo,b.hi]){
     if((a[1]-y)*(c[1]-y)>=0)continue;const t=(y-a[1])/(c[1]-a[1]);push([a[0]+(c[0]-a[0])*t,y,a[2]+(c[2]-a[2])*t]);
    }}
   }
  }
  geometry.dispose();
 };
 for(const near of [true,false])include(treeCrownGeometry(kind,near),y=>(y+1)/2);
 include(branchGeometry(TREE_PROFILES[kind].branches),y=>.38+y*.5);
 bandCache.set(kind,bands);return bands;
}
function trunkGeometry(multi,near){
 if(!multi){const g=new THREE.CylinderGeometry(.105,.25,1,near?9:6,near?3:1);if(near){const p=g.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i),x=p.getX(i),z=p.getZ(i),a=Math.atan2(z,x),w=1+.08*Math.sin(5*a+4*y);p.setXYZ(i,x*w+.055*Math.sin((y+.5)*Math.PI),y,z*w); }p.needsUpdate=true;g.computeVertexNormals();}return g;}
 // Three tapered stems branching from a common root, constrained within the
 // same 0.30-unit clearance envelope as the original single trunk.
 const parts=[];for(let i=0;i<3;i++){
  const a=i*2*Math.PI/3,p=new THREE.Vector3(Math.cos(a)*.04,-.5,Math.sin(a)*.04),q=new THREE.Vector3(Math.cos(a)*.17,.46-i*.045,Math.sin(a)*.17),dir=q.clone().sub(p),g=new THREE.CylinderGeometry(.038,.075,dir.length(),5);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize()));g.translate(...p.add(q).multiplyScalar(.5));parts.push(g);
 }
 const merged=mergeGeometries(parts,false);parts.forEach(g=>g.dispose());return merged;
}
const leafTextures=new Map();
function leafTexture(kind){
 if(leafTextures.has(kind))return leafTextures.get(kind);
 const n=128,rgba=new Uint8Array(n*n*4),seed=i=>{const k=Math.sin(i*127.1+19.7)*43758.5453123;return k-Math.floor(k)};
 const needle=kind==='pine'||kind==='conifer',count=needle?230:150;
 for(let i=0;i<count;i++){
  const a=seed(i*8)*Math.PI*2,d=Math.sqrt(seed(i*8+1))*.44,cx=(.5+Math.cos(a)*d)*n,cy=(.5+Math.sin(a)*d)*n,angle=seed(i*8+2)*Math.PI*2,sin=Math.sin(angle),cos=Math.cos(angle);
  const length=(needle?10:kind==='magnolia'?7.5:5.6)+seed(i*8+3)*(needle?8:5),width=length*(needle?.13:kind==='magnolia'?.43:kind==='crape'||kind==='elm'?.48:.62),shade=158+Math.round(seed(i*8+4)*97);
  for(let y=Math.max(0,Math.floor(cy-length));y<Math.min(n,cy+length);y++)for(let x=Math.max(0,Math.floor(cx-length));x<Math.min(n,cx+length);x++){
   const u=((x-cx)*cos+(y-cy)*sin)/length,v=(-(x-cx)*sin+(y-cy)*cos)/width;
   const edge=kind==='oak'?1+.16*Math.cos(u*15):1;if(Math.abs(u)**1.3+(v/edge)**2>1)continue;
   const k=(y*n+x)*4,gain=.88+.12*(1-Math.min(1,Math.abs(v)));
   rgba[k]=rgba[k+1]=rgba[k+2]=Math.round(shade*gain);rgba[k+3]=255;
  }
 }
 const t=new THREE.DataTexture(rgba,n,n);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;leafTextures.set(kind,t);return t;
}
// Reuse original foliage shading for bounded low landscape masses.
export function lowFoliageMaterial(mat){const m=mat('#ffffff').clone();m.vertexColors=true;m.map=leafTexture('oak');m.alphaTest=.39;m.side=THREE.DoubleSide;return m;}
// Original procedural vertical bark ridges. No image files/assets are used.
const barkTextures=new Map();
function barkTexture(kind){
 if(barkTextures.has(kind))return barkTextures.get(kind);
 const n=64,rgba=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=x/n,v=y/n,seed=random(x*31+y*17),ridge=.5+.5*Math.sin(u*72+Math.sin(v*6.28+u*9)*1.3),coarse=.5+.5*Math.sin(u*19+Math.cos(v*7)*.7),light=kind==='smooth'?.85+.09*coarse+.04*seed:.63+.20*ridge+.12*coarse+.04*seed,i=(y*n+x)*4;
  rgba[i]=Math.round(255*light);rgba[i+1]=Math.round(251*light);rgba[i+2]=Math.round(245*light);rgba[i+3]=255;
 }
 const tex=new THREE.DataTexture(rgba,n,n);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;barkTextures.set(kind,tex);return tex;
}
function barkMaterial(mat,kind){const result=mat(kind==='smooth'?'#a4927e':'#947d64').clone();result.map=barkTexture(kind);return result;}
// Cache only bounded CPU prototypes. Clones belong to each streamed scene
// and can be safely disposed when a region is replaced.
const treeGeometryCache=new Map();
function treeGeometryClone(key,make){if(!treeGeometryCache.has(key))treeGeometryCache.set(key,make());return treeGeometryCache.get(key).clone();}
// Crown/trunk/branch instancing is separated by actual geometry family, not
// one draw per tree. Shared trunk and branch groups cap draw-call growth.
export function* treeMeshWork(trees,group,elev,mat,cx,cz){
 const crowns=new Map(),trunks=new Map(),branches=new Map(),leaning=[],o=new THREE.Object3D();
 const push=(bins,key,spec,row)=>{if(!bins.has(key))bins.set(key,{...spec,rows:[]});bins.get(key).rows.push(row);};
 let work=0;for(const t of trees){
  if(++work%256===0)yield;
  const near=Math.hypot(t.x-cx,t.z-cz)<185,kind=treeSpeciesProfile(t),spec=TREE_PROFILES[kind],ground=t.renderGround??elev(t.x,t.z)??0,h=t.height;
  const base=Math.max(1,Math.min(h-.8,t.renderCrownBase??t.crownBase??h*spec.base)),crownH=Math.max(.6,h-base),r=t.crownRadius,seed=t.x*19+t.z*31,rotation=random(seed)*Math.PI*2,stem=Math.max(.25,Math.min(1.5,h*.075,(t.trunkClearance-.10)/.30));
  const row={t,ground,h,base,crownH,r,seed,rotation,stem};
  push(crowns,kind+':'+near,{kind,near},row);push(trunks,spec.bark+':'+near,{kind:spec.bark,near},row);if(near){push(branches,spec.branches,{kind:spec.branches,near},row);if(Math.hypot(t.cx-t.x,t.cz-t.z)>.08)leaning.push(row);}
 }
 for(const {kind,near,rows} of crowns.values()){
  const spec=TREE_PROFILES[kind],colors=spec.colors.map(c=>new THREE.Color(c)),leafMat=mat('#ffffff').clone();leafMat.vertexColors=true;leafMat.map=leafTexture(kind);leafMat.alphaTest=.39;leafMat.side=THREE.DoubleSide;
  const mesh=new THREE.InstancedMesh(treeGeometryClone('crown:'+kind+':'+near,()=>treeCrownGeometry(kind,near)),leafMat,rows.length);
  for(let i=0;i<rows.length;i++){
   const {t,ground,base,crownH,r,seed,rotation}=rows[i];o.position.set(t.cx,ground+base+crownH*.5,t.cz);o.scale.set(r,crownH*.5,r);o.rotation.set(0,rotation,0);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);
   mesh.setColorAt(i,colors[Math.floor(random(seed+61)*colors.length)]);if(i%256===255)yield;
  }
  mesh.name='tree-crowns-'+kind;mesh.userData.treeProfile=kind;mesh.castShadow=near;mesh.receiveShadow=near;group.add(mesh);yield;
 }
 for(const {kind,near,rows} of trunks.values()){
  const mesh=new THREE.InstancedMesh(treeGeometryClone('trunk:'+kind+':'+near,()=>trunkGeometry(kind==='smooth',near)),barkMaterial(mat,kind),rows.length);
  for(let i=0;i<rows.length;i++){const {t,ground,base,crownH,stem,rotation}=rows[i];o.rotation.set(0,rotation,0);o.position.set(t.x,ground+(base+crownH*.15)*.5,t.z);o.scale.set(stem,base+crownH*.15,stem);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);if(i%256===255)yield;}
  mesh.name='tree-trunks-'+kind;mesh.castShadow=near;mesh.receiveShadow=near;group.add(mesh);yield;
 }
 for(const {kind,rows} of branches.values()){
  const mesh=new THREE.InstancedMesh(treeGeometryClone('branch:'+kind,()=>branchGeometry(kind)),barkMaterial(mat,'rough'),rows.length);
  for(let i=0;i<rows.length;i++){const {t,ground,base,crownH,r,rotation}=rows[i];o.rotation.set(0,rotation,0);o.position.set(t.cx,ground+base+crownH*.38,t.cz);o.scale.set(r,crownH*.5,r);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);if(i%256===255)yield;}
  mesh.name='tree-branches-'+kind;group.add(mesh);yield;
 }
 if(leaning.length){
  const mesh=new THREE.InstancedMesh(treeGeometryClone('trunk-connector',()=>new THREE.CylinderGeometry(.065,.10,1,6)),barkMaterial(mat,'rough'),leaning.length),up=new THREE.Vector3(0,1,0),a=new THREE.Vector3(),b=new THREE.Vector3(),direction=new THREE.Vector3();
  for(let i=0;i<leaning.length;i++){const {t,ground,base,crownH,stem}=leaning[i];a.set(t.x,ground+base*.94,t.z);b.set(t.cx,ground+base+crownH*.16,t.cz);direction.subVectors(b,a);o.position.copy(a).add(b).multiplyScalar(.5);o.scale.set(stem,direction.length(),stem);o.quaternion.setFromUnitVectors(up,direction.normalize());o.updateMatrix();mesh.setMatrixAt(i,o.matrix);if(i%256===255)yield;}
  mesh.name='tree-branches-connector';group.add(mesh);yield;
 }

}

// Synchronous callers (static preview/tests) still receive the complete tree
// set immediately. The streamed scene generator yields between bounded jobs.
export function addTreeMeshes(...args){for(const _ of treeMeshWork(...args)){} }
