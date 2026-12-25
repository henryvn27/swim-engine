import * as THREE from 'three';
import {EDGEWOOD_537_PLANT_BEDS,edgewood537BedSoil} from './atlanta-edgewood-537-forecourt.js';
// Original modest ornamental grasses and tapered shrubs, observed broadly
// in the 2021 exterior photograph. Not a literal horticultural inventory;
// no copied photo textures or exact plant-specific claims. Every crown
// remains inside the source-visible raised planted strips.
export function edgewood537PlantingPlan(){const out=[];for(const b of EDGEWOOD_537_PLANT_BEDS){
 const count=b.name==='west'?7:5;
 for(let i=0;i<count;i++){const x=b.x0+.62+(b.x1-b.x0-1.24)*(i+.5)/count,z=(b.z0+b.z1)/2+Math.sin(i*2.4)*.40;out.push({kind:'grass',bed:b.name,x,z,y:edgewood537BedSoil(b,x,z),radius:.34+(i%3)*.035,height:.38+(i%4)*.045});}
 if(b.name==='east')for(let i=0;i<2;i++){const x=b.x1-.66,z=b.z0+.67+i*1.48;out.push({kind:'shrub',bed:b.name,x,z,y:edgewood537BedSoil(b,x,z),radius:.40,height:1.02+i*.14});}
 }return out;}
export function createEdgewood537PlantingView(){
 const positions=[],colors=[],palette=['#617849','#78865b','#899465','#526943','#7b7950'].map(c=>new THREE.Color(c));
 const tri=(a,b,c,color)=>{positions.push(...a,...b,...c);for(let i=0;i<3;i++)colors.push(color.r,color.g,color.b);};
 for(const [k,p]of edgewood537PlantingPlan().entries()){
  if(p.kind==='grass')for(let j=0;j<21;j++){
   const angle=j*2.399963+k*.31,ux=Math.cos(angle),uz=Math.sin(angle),wx=-uz,wz=ux,h=p.height*(.70+.30*Math.sin(j*7.1+k*1.3)**2),bend=p.radius*(.68+.32*Math.sin(j*2.7)**2),width=.018+.007*(j%3),c=palette[(j+k)%palette.length];
   const A=[p.x-wx*width,p.y+.01,p.z-wz*width],B=[p.x+wx*width,p.y+.01,p.z+wz*width],C=[p.x+ux*bend*.58-wx*width*.6,p.y+h*.62,p.z+uz*bend*.58-wz*width*.6],D=[p.x+ux*bend*.58+wx*width*.6,p.y+h*.62,p.z+uz*bend*.58+wz*width*.6],E=[p.x+ux*bend,p.y+h,p.z+uz*bend];tri(A,B,C,c);tri(C,B,D,c);tri(C,D,E,c);
  }else{
   const rings=[[0,.42],[.18,.92],[.38,1],[.62,.73],[.86,.42],[1,0]],segments=9;
   for(let r=0;r<rings.length-1;r++)for(let j=0;j<segments;j++){
    const pos=(i,a)=>{const [y,radius]=rings[i],angle=a/segments*Math.PI*2,rough=.88+.12*Math.sin(a*3+i*1.7+k)**2;return [p.x+Math.cos(angle)*p.radius*radius*rough,p.y+y*p.height,p.z+Math.sin(angle)*p.radius*radius*rough];};const a=pos(r,j),b=pos(r,j+1),c=pos(r+1,j),d=pos(r+1,j+1),color=palette[(r+j+k)%3];tri(a,b,c,color);tri(b,d,c,color);
   }
  }
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();const mesh=new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));mesh.name='537 public exterior ornamental planting';mesh.receiveShadow=true;mesh.castShadow=true;return mesh;
}
