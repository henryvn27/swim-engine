import * as THREE from 'three';
// Render-only surface finish; scale is in world meters and no map geometry,
// parking perception, or physical collider is modified.
export const flatRoofDetailEnabled=(graphics,flag,mobile)=>graphics==='materials'&&flag==='1'&&!mobile;
export const facadeFinish=(style,role,{flatRoofDetail=false}={})=>role==='roof'?(flatRoofDetail&&style.roofShape==='flat'?'flat-roof':'roof'):role==='foundation'?'stone':({brick:'brick',glass:'glass',metal:'metal',wood:'wood',concrete:'concrete',stone:'stone',masonry:'stone'}[style.material]??'plaster');
export function facadeUV(geometry,finish){
 const p=geometry.attributes.position,n=geometry.attributes.normal,uv=new Float32Array(p.count*2);
 const period=(finish==='brick'||finish==='chapin-brick')?.48:finish==='roof'?2:finish==='flat-roof'?8:finish==='metal'?1.6:finish==='concrete'?2.4:finish==='wood'?1.2:1.1;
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
  if(finish==='brick'||finish==='chapin-brick'){
   // 0.48 m tile: two 24 cm bricks by six 8 cm courses; staggered bonds.
   const row=Math.floor(v*6),mortarY=v*6-row,shift=u*2+(row%2)*.5,mortarX=shift-Math.floor(shift);
   const mortar=Math.min(mortarY,1-mortarY)<.055||Math.min(mortarX,1-mortarX)<.025;
   // Only this independently reviewed historic public facade has a
   // slightly stronger original joint/brick contrast. Identical geometry
   // and joint mask, same restrained height map and deterministic grain.
   light=finish==='chapin-brick'?(mortar?.995:.84+hash(Math.floor(shift),row)*.015+grain*.012):(mortar?.98:.91+hash(Math.floor(shift),row)*.04+grain*.025);bump=mortar?.27:.67+grain*.06;
  }else if(finish==='roof'){const seam=(v*12)%1<.06;light=.92+(seam?-.08:.035)+grain*.04;bump=seam?.40:.58+grain*.07;}
  else if(finish==='flat-roof'){
   // Original 8m membrane tile: four broad 2m strips, long staggered
   // laps, subtle weathering. Generic visual estimate, never exact roof
   // material/equipment or copied aerial pattern. No added geometry.
   const strip=Math.floor(v*4),cross=v*4-strip,shift=(u+(strip%2)*.25)*2,end=shift-Math.floor(shift);
   const seam=Math.min(cross,1-cross)<.016||Math.min(end,1-end)<.009;
   const wav=Math.sin(2*Math.PI*u)*Math.cos(2*Math.PI*v),tone=(hash(strip,Math.floor(shift)%2)-.5)*.025;
   light=.949+(seam?-.045:0)+.009*wav+tone+grain*.026;
   bump=seam?.43:.55+grain*.045;
  }
  else if(finish==='skyline-punched'||finish==='skyline-curtain'){
   // Original mipmapped neutral window/spandrel cadence. Multiplying the
   // envelope's existing source/style tint preserves the broad wall color.
   // Texture only: distance detail is not an exact opening survey.
   const curtain=finish==='skyline-curtain',cx=Math.abs(u-.5),cy=Math.abs(v-.56),inside=cx<(curtain?.42:.31)&&cy<(curtain?.37:.31);
   const glazing=inside&&cx<(curtain?.39:.28)&&cy<(curtain?.34:.28),mullion=curtain&&cx<.018;
   light=glazing&&!mullion?.62+.095*v:inside?.80:.975;bump=.5;
  }
  else if(finish==='glass'){light=.98;bump=.5;}
  else if(finish==='stone'){light=.93+grain*.08;bump=.54+grain*.13;}
  else if(finish==='metal'){const seam=(u*8)%1<.045;light=seam?.83:.96+grain*.035;bump=seam?.35:.55;}
  else if(finish==='concrete'){const seam=(u*2)%1<.018||(v*2)%1<.018;light=seam?.89:.96+grain*.05;bump=seam?.40:.54+grain*.06;}
  else if(finish==='wood'){const seam=(v*8)%1<.045;light=seam?.83:.95+hash(Math.floor(v*8),0)*.04+grain*.02;bump=seam?.36:.56;}
  for(let k=0;k<3;k++){color[i+k]=Math.round(light*255);height[i+k]=Math.round(bump*255);}color[i+3]=height[i+3]=255;
 }
 return {color,height,size};
}
function texture(bytes,size,srgb=false){const t=new THREE.DataTexture(bytes,size,size,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t;}
export function createFacadeMaterialCache({physical=true}={}){const textures=new Map(),materials=new Map();
 return (color,finish)=>{
  const key=color+'|'+finish;if(materials.has(key))return materials.get(key);
  if(!textures.has(finish)){const p=facadePixels(finish);textures.set(finish,{map:texture(p.color,p.size,true),bumpMap:texture(p.height,p.size)});}
  const glass=finish==='glass',shared=textures.get(finish),m=physical?new THREE.MeshStandardMaterial({color,...shared,bumpScale:glass?0:(finish==='brick'||finish==='chapin-brick')?.005:finish==='flat-roof'?.003:.008,metalness:glass?.18:0,roughness:glass?.32:(finish==='roof'||finish==='flat-roof')?.78:.88,side:THREE.DoubleSide}):new THREE.MeshLambertMaterial({color,map:shared.map,side:THREE.DoubleSide});
  m.userData.atlantaSharedFacade=true;materials.set(key,m);return m;
 };
}

// Shared, restrained albedo only for the normal renderer. Preserve Lambert
// lighting and existing geometry/LOD, with a handful of reusable finishes.
export const sceneFacadeMaterial=createFacadeMaterialCache({physical:false});
export const scenePhysicalFacadeMaterial=createFacadeMaterialCache();

// One opaque, mipmapped plane per bay: a real frame, inner reveal, mullions
// and simple reflected-sky shading. No photograph or exact glazing survey.
// Distinct original profiles are intentionally generic visual estimates.
// Generic facade glazing: the texture stores a shallow, shaded reveal,
// narrow metal jambs, horizontal stone sill/lintel (masonry profiles), and
// restrained reflected sky. It remains one opaque mipmapped quad and one
// texture lookup per bay; no photo pixels, additional meshes or materials.
export function facadeWindowPixels(profile,size=64){
 const color=new Uint8Array(size*size*4),curtain=profile==='curtain',storefront=profile==='storefront',institution=profile==='institutional',clerestory=profile==='clerestory',parking=profile==='parking';
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x+.5)/size,v=(y+.5)/size,ex=Math.min(u,1-u),ey=Math.min(v,1-v),edge=Math.min(ex,ey),i=(y*size+x)*4,grain=hash(x,y)-.5;
  let rgb;
  if(storefront){
   // Preserve existing storefront art/approved local exterior overrides.
   if(edge<.055)rgb=[29,34,36];
   else if(edge<.135)rgb=[139,146,148];
   else if(edge<.163)rgb=[40,45,49];
   else {const mullion=Math.min(Math.abs(u-.33),Math.abs(u-.67))<.018||Math.abs(v-.73)<.025,kick=v<.22;
    if(mullion||kick)rgb=kick?[67,73,76]:[136,142,142];
    else {const reflection=Math.max(0,1-Math.abs(v-.76-u*.18)*7)*8,light=v*17+reflection+grain*3;rgb=[35+light,48+light,59+light];}}
  }else if(parking){
   // A recessed opening, not a painted blue-glass window.
   if(ey<.035||ex<.035)rgb=[151,150,142];
   else if(v>.89||v<.07||ex<.055)rgb=[82,83,78];
   else {const l=27+v*11+grain*4;rgb=[l,l+1,l+1];}
  }else if(curtain){
   // Slim metal profiles and dark spandrel under the glazing.
   if(edge<.024)rgb=[107,116,117];
   else if(edge<.047)rgb=[47,58,61];
   else if(v<.105)rgb=[59+grain*3,72+grain*3,78+grain*3];
   else if(Math.abs(u-.5)<.013)rgb=[101,114,117];
   else {const sky=v*v,reflection=Math.max(0,1-Math.abs(v-.83+u*.12)*8)*5;rgb=[43+sky*43+reflection,62+sky*43+reflection,73+sky*43+reflection];}
  }else{
   // Masonry examples use shallow horizontal trim; dark reveal is inside
   // the opening rather than a thick black rectangle around the facade.
   const lintel=institution?.085:clerestory?.055:.067,sill=institution?.09:clerestory?.055:.075;
   const stone=institution?[177,175,161]:clerestory?[128,136,135]:[156,157,150];
   if(v<.023||v> .982)rgb=stone.map(n=>n*.79);
   else if(v<sill||v>1-lintel)rgb=stone.map(n=>n+(v<.052?8:0)+grain*4);
   else if(ex<.025)rgb=[110,116,115];
   else if(ex<.052||v<sill+.025||v>1-lintel-.026)rgb=[39,49,53];
   else{
    const mullion=Math.abs(u-.5)<(clerestory?.012:.015)||(!clerestory&&institution&&Math.abs(v-.65)<.015);
    if(mullion)rgb=[110,122,123];
    else {const sky=v*v,reflection=Math.max(0,1-Math.abs(v-.80+u*.16)*8)*6,shadow=Math.max(0,1-(1-lintel-v)*20)*11;
      rgb=[35+sky*30+reflection-shadow+grain*2,48+sky*37+reflection-shadow+grain*2,54+sky*41+reflection-shadow+grain*2];}
   }
  }
  for(let k=0;k<3;k++)color[i+k]=Math.round(Math.max(0,Math.min(255,rgb[k])));color[i+3]=255;
 }
 return {color,size};
}
const windowMaterials=new Map();
export function sceneFacadeWindowMaterial(profile='punched'){
 if(!windowMaterials.has(profile)){
  const p=facadeWindowPixels(profile),map=texture(p.color,p.size,true);map.wrapS=map.wrapT=THREE.ClampToEdgeWrapping;
  const material=new THREE.MeshLambertMaterial({map,color:0xffffff,side:THREE.FrontSide});material.userData.atlantaSharedFacade=true;windowMaterials.set(profile,material);
 }
 return windowMaterials.get(profile);
}
