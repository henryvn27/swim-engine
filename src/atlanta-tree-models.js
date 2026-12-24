import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export const treeKind=species=>/pine|cedar|fir|spruce|juniper|cypress|pinus|cedrus|taxodium|picea|tsuga|abies/i.test(String(species))?'conifer':/magnolia/i.test(String(species))?'magnolia':'broadleaf';
const unit=(g,center,scale,seed)=>{
 const a=g.attributes.position;for(let i=0;i<a.count;i++){let x=a.getX(i),y=a.getY(i),z=a.getZ(i),f=1+Math.sin(x*9.7+y*12.1+z*15.3+seed)*.13;
 a.setXYZ(i,x*scale[0]*f+center[0],y*scale[1]*f+center[1],z*scale[2]*f+center[2]);}a.needsUpdate=true;g.computeVertexNormals();return g;
};
function normalize(g){
 const a=g.attributes.position;let radius=0,height=0;for(let i=0;i<a.count;i++){radius=Math.max(radius,Math.hypot(a.getX(i),a.getZ(i)));height=Math.max(height,Math.abs(a.getY(i)))}
 for(let i=0;i<a.count;i++)a.setXYZ(i,a.getX(i)/radius,a.getY(i)/height,a.getZ(i)/radius);a.needsUpdate=true;g.computeVertexNormals();return g;
}
export function treeCrownGeometry(kind,near=true){
 const geos=[],ico=(c,s,k,d=near?1:0)=>geos.push(unit(new THREE.IcosahedronGeometry(1,d),c,s,k));
 if(kind==='conifer'){
  const levels=near?7:4;
  for(let i=0;i<levels;i++){const f=i/(levels-1),r=1-f*.70,y=-.70+f*1.3;geos.push(unit(new THREE.ConeGeometry(1,2,near?12:6,1),[0,y,0],[r,.31,r],i*17));}
 }else if(near){
  // Crossed foliage cards grouped into boughs. Alpha-tested leaf silhouettes
  // avoid solid spherical crowns and preserve a view of individual branches.
  const tall=kind==='magnolia'?1.28:1,positions=[],uvs=[],golden=2.399963;
  const n=24;
  for(let i=0;i<n;i++){
   const t=(i+.5)/n,y=1-2*t,a=i*golden,rad=Math.sqrt(1-y*y)*(.62+.075*Math.sin(i*5));
   const c=new THREE.Vector3(Math.cos(a)*rad,y*.69*tall,Math.sin(a)*rad);
   for(let j=0;j<13;j++){
    const k=i*13+j,d=(j+.5)/13,sy=1-2*d,theta=j*golden+i*.27,rr=Math.sqrt(1-sy*sy)*.21;
    const center=c.clone().add(new THREE.Vector3(Math.cos(theta)*rr,sy*.22*tall,Math.sin(theta)*rr));
    const axis=new THREE.Vector3(Math.cos(theta),.42*Math.sin(k*2.7),Math.sin(theta)).normalize();
    const vertical=new THREE.Vector3(-axis.z*.45,1,axis.x*.45).normalize();
    const size=.18+.065*(.5+.5*Math.sin(k*11.7)),v=vertical.multiplyScalar(size*tall),u=axis.multiplyScalar(size);
    const p=center.clone().sub(u).sub(v),q=center.clone().add(u).sub(v),r=center.clone().add(u).add(v),w=center.clone().sub(u).add(v);
    for(const [point,x,z] of [[p,0,0],[q,1,0],[r,1,1],[p,0,0],[r,1,1],[w,0,1]]){positions.push(point.x,point.y,point.z);uvs.push(x,z);}
   }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.computeVertexNormals();geos.push(g);
 }else{
  const tall=kind==='magnolia'?1.2:1;
  ico([0,.25,0],[.64,.72*tall,.68],3);
  for(let i=0;i<5;i++){const a=i*2*Math.PI/5,rad=.48+Math.sin(i*2.9)*.07;ico([Math.cos(a)*rad,(Math.sin(i*1.9)*.20-.08)*tall,Math.sin(a)*rad],[.40,.53*tall,.42],i*7+1);}
 }
 const merged=mergeGeometries(geos,false);geos.forEach(g=>g.dispose());const result=normalize(merged),count=result.attributes.position.count,colors=[];for(let i=0;i<count;i+=3){const f=.84+.16*(.5+.5*Math.sin(i*12.9898));for(let j=0;j<3&&i+j<count;j++)colors.push(f,f,f);}result.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));return result;
}
function branchGeometry(){
 const parts=[];
 for(let i=0;i<5;i++){const a=i*2*Math.PI/5,from=new THREE.Vector3(0,-.5,0),to=new THREE.Vector3(Math.cos(a)*.66,.2+Math.sin(i)*.1,Math.sin(a)*.66),dir=to.clone().sub(from);const g=new THREE.CylinderGeometry(.015,.045,dir.length(),5);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize()));g.translate(...from.add(to).multiplyScalar(.5));parts.push(g)}
 const merged=mergeGeometries(parts,false);parts.forEach(g=>g.dispose());return merged;
}
function leafTexture(kind){
 const n=128,rgba=new Uint8Array(n*n*4),seed=i=>{const k=Math.sin(i*127.1+19.7)*43758.5453123;return k-Math.floor(k)};
 for(let i=0;i<150;i++){
  const a=seed(i*8)*Math.PI*2,d=Math.sqrt(seed(i*8+1))*.44,cx=(.5+Math.cos(a)*d)*n,cy=(.5+Math.sin(a)*d)*n,angle=seed(i*8+2)*Math.PI*2,sin=Math.sin(angle),cos=Math.cos(angle);
  const length=(kind==='magnolia'?7.5:5.6)+seed(i*8+3)*5,width=length*(kind==='magnolia'?.43:.62),shade=158+Math.round(seed(i*8+4)*97);
  for(let y=Math.max(0,Math.floor(cy-length));y<Math.min(n,cy+length);y++)for(let x=Math.max(0,Math.floor(cx-length));x<Math.min(n,cx+length);x++){
   const u=((x-cx)*cos+(y-cy)*sin)/length,v=(-(x-cx)*sin+(y-cy)*cos)/width;
   if(Math.abs(u)**1.3+v*v>1)continue;
   const k=(y*n+x)*4,gain=.88+.12*(1-Math.min(1,Math.abs(v)));
   rgba[k]=rgba[k+1]=rgba[k+2]=Math.round(shade*gain);rgba[k+3]=255;
  }
 }
 const t=new THREE.DataTexture(rgba,n,n);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
const palette={broadleaf:['#4a703d','#5e8248','#3b6538','#72964f'],magnolia:['#365f37','#4b703b','#41613b'],conifer:['#3d6345','#53764a','#385b3d']};
const rand=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453123;return v-Math.floor(v)};
export function addTreeMeshes(trees,group,elev,mat,cx,cz){
 const bins=new Map(),o=new THREE.Object3D();
 for(const t of trees){const near=Math.hypot(t.x-cx,t.z-cz)<185,kind=treeKind(t.species),key=kind+':'+near;if(!bins.has(key))bins.set(key,{kind,near,trees:[]});bins.get(key).trees.push(t);}
 const trunkGeo=new THREE.CylinderGeometry(.12,.30,1,7);
 for(const {kind,near,trees:rows} of bins.values()){
  const leafMat=mat("#ffffff").clone();leafMat.vertexColors=true;if(near&&kind!=="conifer"){leafMat.map=leafTexture(kind);leafMat.alphaTest=.39;leafMat.side=THREE.DoubleSide;}const trunks=new THREE.InstancedMesh(trunkGeo,mat("#806b53"),rows.length),crowns=new THREE.InstancedMesh(treeCrownGeometry(kind,near),leafMat,rows.length);
  const branches=near?new THREE.InstancedMesh(branchGeometry(),mat('#806b53'),rows.length):null;
  for(let i=0;i<rows.length;i++){const t=rows[i],ground=elev(t.x,t.z)??0,base=Math.max(1,Math.min(t.height-.8,t.crownBase??t.height*(kind==='conifer'?.36:.33))),h=t.height;
   const crownH=Math.max(.6,h-base),centreY=ground+base+crownH*.5,r=t.crownRadius,seed=t.x*19+t.z*31,stem=Math.max(.25,Math.min(1.5,h*.075,(t.trunkClearance-.10)/.30));
   o.rotation.set(0,0,0);o.position.set(t.x,ground+(base+crownH*.15)*.5,t.z);o.scale.set(stem,base+crownH*.15,stem);o.updateMatrix();trunks.setMatrixAt(i,o.matrix);
   o.position.set(t.cx,centreY,t.cz);o.scale.set(r,crownH*.5,r);o.rotation.y=rand(seed)*Math.PI*2;o.updateMatrix();crowns.setMatrixAt(i,o.matrix);
   const colors=palette[kind];crowns.setColorAt(i,new THREE.Color(colors[Math.floor(rand(seed+61)*colors.length)]));
   if(branches){o.position.set(t.cx,ground+base+crownH*.38,t.cz);o.scale.set(r,crownH*.5,r);o.updateMatrix();branches.setMatrixAt(i,o.matrix);}
  }
  trunks.name="tree-trunks-"+kind;crowns.name="tree-crowns-"+kind;if(branches)branches.name="tree-branches-"+kind;trunks.castShadow=near;crowns.castShadow=near;crowns.receiveShadow=near;trunks.receiveShadow=near;group.add(trunks,crowns);if(branches)group.add(branches);
 }
 // No mesh is generated for empty groups.
 if(!trees.length)trunkGeo.dispose();
}
