import * as THREE from 'three';
// Render-only surface finish; scale is in world meters and no map geometry,
// parking perception, or physical collider is modified.
export const facadeFinish=(style,role)=>role==='roof'?'roof':role==='foundation'?'stone':style.material==='brick'?'brick':style.material==='glass'?'glass':'plaster';
export function facadeUV(geometry,finish){
 const p=geometry.attributes.position,n=geometry.attributes.normal,uv=new Float32Array(p.count*2);
 const period=finish==='brick'?0.48:finish==='roof'?2:1.1;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i);
  if(Math.abs(ny)>.8){uv[i*2]=x/period;uv[i*2+1]=z/period;}
  else {const l=Math.hypot(nx,nz)||1;uv[i*2]=(x*nz-z*nx)/l/period;uv[i*2+1]=y/period;}
 }
 geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));return geometry;
}
const hash=(x,y)=>{let n=Math.imul(x+71,374761393)^Math.imul(y+119,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;};
export function facadePixels(finish,size=128){
 const color=new Uint8Array(size*size*4),height=new Uint8Array(color.length);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4,u=x/size,v=y/size,grain=hash(x,y)-.5;
  let light=.97+grain*.06,bump=.54+grain*.09;
  if(finish==='brick'){
   // 0.48 m tile: two 24 cm bricks by six 8 cm courses; staggered bonds.
   const row=Math.floor(v*6),mortarY=v*6-row,shift=u*2+(row%2)*.5,mortarX=shift-Math.floor(shift);
   const mortar=Math.min(mortarY,1-mortarY)<.055||Math.min(mortarX,1-mortarX)<.025;
   light=mortar?.98:.91+hash(Math.floor(shift),row)*.04+grain*.025;bump=mortar?.27:.67+grain*.06;
  }else if(finish==='roof'){const seam=(v*12)%1<.06;light=.92+(seam?-.08:.035)+grain*.04;bump=seam?.40:.58+grain*.07;}
  else if(finish==='glass'){light=.98;bump=.5;}
  else if(finish==='stone'){light=.91+grain*.1;bump=.54+grain*.13;}
  for(let k=0;k<3;k++){color[i+k]=Math.round(light*255);height[i+k]=Math.round(bump*255);}color[i+3]=height[i+3]=255;
 }
 return {color,height,size};
}
function texture(bytes,size,srgb=false){const t=new THREE.DataTexture(bytes,size,size,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t;}
export function createFacadeMaterialCache(){const textures=new Map(),materials=new Map();
 return (color,finish)=>{
  const key=color+'|'+finish;if(materials.has(key))return materials.get(key);
  if(!textures.has(finish)){const p=facadePixels(finish);textures.set(finish,{map:texture(p.color,p.size,true),bumpMap:texture(p.height,p.size)});}
  const glass=finish==='glass',m=new THREE.MeshStandardMaterial({color,...textures.get(finish),bumpScale:glass?0:finish==='brick'?.005:.008,metalness:glass?.18:0,roughness:glass?.32:finish==='roof'?.78:.88,side:THREE.DoubleSide});
  m.userData.atlantaSharedFacade=true;materials.set(key,m);return m;
 };
}
