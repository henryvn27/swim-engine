import {BoxGeometry,CylinderGeometry,DataTexture,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,PlaneGeometry,RepeatWrapping,RGBAFormat,LinearFilter,LinearMipmapLinearFilter} from 'three';

function concreteGrain(){
 const side=48,pixels=new Uint8Array(side*side*4);
 let state=31;
 for(let i=0;i<pixels.length;i+=4){
  state=Math.imul(state,1664525)+1013904223|0;
  const value=225+((state>>>24)&23);
  pixels[i]=pixels[i+1]=pixels[i+2]=value;pixels[i+3]=255;
 }
 const texture=new DataTexture(pixels,side,side,RGBAFormat);
 texture.wrapS=texture.wrapT=RepeatWrapping;texture.repeat.set(32,32);
 texture.magFilter=LinearFilter;texture.minFilter=LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;
 return texture;
}
export function makeWorkshop(){
 const scene=new Group();
 const std=(color,roughness=.85,metalness=0)=>new MeshStandardMaterial({color,roughness,metalness});
 const concrete=std(0x3e3c39),tile=std(0x4f4b43),metal=std(0x292d2e,.63,.32),trim=std(0x202122),livery=std(0x742d2a,.64,.14);
 const wood=std(0x715641),bins=std(0x425455),panel=std(0x56554f),accent=std(0x8c673e,.65,.18);
 const stripe=new MeshBasicMaterial({color:0x857554});
 const bulb=new MeshBasicMaterial({color:0xffe4bf});
 const wall=(name)=>{const group=new Group();group.name=name;scene.add(group);return group;};
 const south=wall('Negative Z workshop wall'),north=wall('Positive Z workshop wall'),east=wall('Positive X workshop wall');
 const add=(name,w,h,d,x,y,z,material,target=scene)=>{
  const m=new Mesh(new BoxGeometry(w,h,d),material);m.name=name;m.position.set(x,y,z);target.add(m);return m;
 };
 const floor=std(0x41403c,.87,.025);floor.map=concreteGrain();
 const slab=new Mesh(new PlaneGeometry(80,80),floor);
 slab.name='Concrete floor';slab.rotation.x=-Math.PI/2;slab.position.y=-.016;scene.add(slab);
 add('Inspection bay surface',4.35,.003,8.25,0,-.014,0,tile);

 function shutter(x,z,dir,target){
  add('Workshop roller door',5.7,3.22,.07,x,1.64,z,metal,target);
  for(let j=1;j<10;j++)add('Door track',5.64,.018,.032,x,j*.31,z+dir*.052,trim,target);
  for(const side of [-1,1])add('Door jamb',.10,3.38,.13,x+side*2.91,1.69,z+dir*.065,trim,target);
 }
 function bench(x,z,dir,target){
  add('Tool chest',1.68,.86,.61,x-.28,.46,z,livery,target);
  for(let j=0;j<4;j++)add('Drawer pull',1.42,.026,.08,x-.28,.24+j*.155,z+dir*.32,metal,target);
  add('Workbench',2.64,.10,.84,x,.96,z,wood,target);
  add('Workbench support',.15,.88,.45,x+1.11,.45,z,metal,target);
  add('Tool backboard',2.45,1.04,.07,x,1.58,z-dir*.39,trim,target);
  for(const xOff of [-.75,-.45,-.13,.24,.56])add('Hanging repair tool',.05,.24,.075,x+xOff,1.52+Math.abs(xOff)*.22,z-dir*.325,panel,target);
  add('Workbench light',2.39,.06,.15,x,2.16,z-dir*.27,bulb,target);
 }
 add('Workshop back wall',26,4.55,.35,0,2.275,-8.5,concrete,south);
 add('Wall plinth',26,.82,.06,0,.41,-8.28,tile,south);
 shutter(-2,-8.17,1,south);
 bench(4.1,-7.72,1,south);

 // The usual camera is on the negative-Z side of the car. Dress the opposite
 // wall instead of leaving the player looking toward the old open horizon.
 add('Workshop front wall',26,4.65,.35,0,2.325,8.5,concrete,north);
 add('Wall plinth',26,.84,.07,0,.42,8.29,tile,north);
 add('Workshop upper beam',26,.31,.24,0,4.47,8.15,trim,north);
 shutter(-1.2,8.14,-1,north);
 bench(5.95,7.63,-1,north);
 for(const x of [-5.0,1.9,6.95])add('Bay column',.16,4.5,.24,x,2.25,8.02,metal,north);
 for(const x of [-1.85,2.3]){
  add('Service lift foot',.46,.13,.48,x,.08,5.85,metal,north);
  add('Service lift post',.23,3.10,.27,x,1.66,5.85,accent,north);
 }
 add('Service lift cross beam',4.38,.18,.30,.225,3.12,5.85,metal,north);
 add('Service lift lamp',2.18,.057,.15,.20,3.01,5.77,bulb,north);
 const tank=new Mesh(new CylinderGeometry(.29,.29,.72,14),livery);
 tank.name='Air compressor tank';tank.position.set(8.32,.40,6.93);tank.rotation.z=Math.PI/2;north.add(tank);
 add('Air compressor motor',.30,.17,.27,8.32,.73,6.93,metal,north);
 for(const x of [7.99,8.65])add('Air compressor stand',.11,.13,.25,x,.068,6.93,trim,north);

 // The side racks break up the long wall and give the bench a practical context.
 add('Workshop side wall',.31,4.5,19,10.08,2.25,-.6,concrete,east);
 add('Side wall plinth',.07,.8,19,9.89,.40,-.6,tile,east);
 for(const z of [-1.15,2.15])add('Shelving upright',.58,2.56,.10,9.26,1.28,z,trim,east);
 for(const [i,height] of [.35,1.03,1.70,2.37].entries()){
  add('Parts shelf',.66,.075,3.4,9.26,height,.50,panel,east);
  if(i<3){
   add('Parts bin',.36,.24,.70,9.19,height+.15,-.53,bins,east);
   add('Parts case',.42,.30,.85,9.23,height+.19,.52,i===1?accent:metal,east);
  }
 }
 for(const x of [-1.68,1.68]){
  add('Service bay floor stripe',.044,.007,7.1,x,-.008,0,stripe);
  add('Service bay stop line',.44,.007,.044,x,-.008,-3.54,stripe);
  add('Service bay entry line',.44,.007,.044,x,-.008,3.54,stripe);
 }
 for(const x of [-2.65,2.65]){
  add('Fixture housing',.32,.075,6.3,x,3.93,-.4,metal);
  add('Warm shop light',.14,.018,6.1,x,3.881,-.4,bulb);
 }
 return scene;
}

// Orbit views outside the shop look through the relevant wall, never at its
// outside face or at equipment that would occlude the car.
export function showWorkshopWalls(workshop,position){
 workshop.getObjectByName('Negative Z workshop wall').visible=position.z>=-7.35;
 workshop.getObjectByName('Positive Z workshop wall').visible=position.z<=5.3;
 workshop.getObjectByName('Positive X workshop wall').visible=position.x<=8.6;
}
