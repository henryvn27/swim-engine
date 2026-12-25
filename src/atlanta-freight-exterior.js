// Original, generic freight exterior game art. No livery, reporting marks,
// cargo identities, technical locomotion equipment or operator branding.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export const FREIGHT_UNITS=Object.freeze({locomotive:22.6,box:17.8,intermodal:20.0,hopper:16.0,gondola:16.5});
const colors={dark:0x333a3e,steel:0x62696d,glass:0x233748,cab:0xb0a799,engine:0x656d68,roof:0x8b918d,light:0xf2f8ef,red:0x9b5e4c,blue:0x4b7483,cream:0xb5a180,hopper:0x999a8d,bulk:0x4b4d4b};
class Batch{
 constructor(){this.map=new Map();}
 add(g,key){if(g.index){const n=g.toNonIndexed();g.dispose();g=n;}for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal')g.deleteAttribute(k);if(!g.attributes.normal)g.computeVertexNormals();if(!this.map.has(key))this.map.set(key,[]);this.map.get(key).push(g);}
 box(x,y,z,w,h,l,key){if(Math.min(w,h,l)<=0)return;const g=new THREE.BoxGeometry(w,h,l);g.translate(x,y,z);this.add(g,key);}
 wheel(x,z,near){const g=new THREE.CylinderGeometry(.43,.43,.27,near?10:6);g.rotateZ(Math.PI/2);g.translate(x,.44,z);this.add(g,'steel');}
 quad(a,b,c,d,key){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([a,b,c,a,c,d].flat(),3));g.computeVertexNormals();this.add(g,key);}
 hull(lower,upper,key){const c=(p,i)=>[p[i][0],p[i][1],p[i][2]];for(let i=0;i<4;i++){let j=(i+1)%4;this.quad(c(lower,i),c(lower,j),c(upper,j),c(upper,i),key);}this.quad(...upper,key);}
 finish(materials){const g=new THREE.Group();for(const [key,geos] of this.map){const geo=mergeGeometries(geos,false);geos.forEach(x=>x.dispose());if(geo)g.add(new THREE.Mesh(geo,materials[key]));}return g;}
}
function wheels(b,length,engine,near){const positions=engine?[-8,-6.55,-5.1,5.1,6.55,8]:[-length/2+1.6,-length/2+3.0,length/2-3.0,length/2-1.6];for(const z of positions)for(const side of [-1,1])b.wheel(side*1.16,z,near);b.box(0,.74,0,2.6,.50,length-.6,'dark');}
const rectangle=(w,l,y)=>[[-w/2,y,-l/2],[-w/2,y,l/2],[w/2,y,l/2],[w/2,y,-l/2]];
function locomotive(b,near){const length=FREIGHT_UNITS.locomotive;wheels(b,length,true,near);
 b.box(0,1.18,0,3.12,.38,length-.2,'dark');
 // Long hood, prominent raised cab and short front hood: recognizable
 // public North American freight silhouette, not a specific engine replica.
 b.box(0,2.47,-3.2,2.43,2.18,13.8,'engine');b.box(0,3.66,-3.2,2.30,.26,13.5,'roof');
 b.box(0,2.82,5.25,2.94,3.1,4.2,'cab');b.box(0,4.48,5.25,2.77,.24,3.9,'roof');
 b.box(0,1.95,8.75,2.54,1.55,2.72,'engine');
 for(const sign of [-1,1]){
  b.box(sign*1.48,3.53,5.25,.025,1.04,2.16,'glass');
  b.box(sign*.70,3.52,7.365,1.18,1.06,.035,'glass');
  b.box(sign*.74,2.49,10.125,.44,.16,.05,'light');
  if(near)for(let z=-9.1;z<2.4;z+=1.02)b.box(sign*1.225,3.13,z,.035,.77,.70,'steel');
  else b.box(sign*1.225,3.13,-3,.035,.77,10.0,'steel');
 }
}
function boxcar(b,near){const length=FREIGHT_UNITS.box;wheels(b,length,false,near);b.box(0,2.53,0,3.02,2.72,length-.75,'red');b.box(0,4.02,0,3.04,.24,length-.55,'roof');
 for(const side of [-1,1]){b.box(side*1.525,2.50,0,.10,2.46,2.8,'steel');if(near)for(let z=-length*.44;z<length*.45;z+=.82)if(Math.abs(z)>1.6)b.box(side*1.535,2.53,z,.075,2.6,.085,'red');}}
function intermodal(b,near){const l=FREIGHT_UNITS.intermodal;wheels(b,l,false,near);b.box(0,1.04,0,2.96,.62,l-.45,'steel');
 // Abstract stacked rectangular cargo volumes, no real container numbers,
 // company marks or declared contents.
 for(const z of [-4.55,4.55]){const col=z<0?'blue':'cream';b.box(0,2.41,z,2.70,2.02,8.65,col);b.box(0,4.42,z,2.69,1.88,8.65,z<0?'cream':'red');if(near)for(const side of [-1,1])for(let k=-3.95;k<4.1;k+=.54){b.box(side*1.36,2.41,z+k,.055,1.89,.055,'steel');b.box(side*1.36,4.42,z+k,.055,1.76,.055,'steel');}}
}
function hopper(b,near){const l=FREIGHT_UNITS.hopper;wheels(b,l,false,near);b.hull(rectangle(1.82,l-3.5,1.05),rectangle(3.02,l-.8,2.23),'hopper');b.box(0,3.12,0,3.04,1.8,l-.85,'hopper');b.box(0,4.14,0,2.95,.24,l-.6,'roof');if(near)for(const side of [-1,1])for(let z=-l*.44;z<l*.46;z+=1.22)b.box(side*1.53,3.05,z,.075,1.85,.11,'steel');}
function gondola(b,near){const l=FREIGHT_UNITS.gondola;wheels(b,l,false,near);b.box(0,1.58,0,3.05,1.10,l-.72,'blue');b.box(0,2.16,0,2.94,.11,l-.84,'bulk');if(near)for(const side of [-1,1])for(let z=-l*.45;z<l*.45;z+=.92)b.box(side*1.54,1.57,z,.09,1.13,.10,'steel');}
const makers={locomotive,box:boxcar,intermodal,hopper,gondola};
export function createFreightExterior({cargo=['box','intermodal','hopper','gondola','intermodal','box'],detail='near'}={}){
 const types=['locomotive',...cargo];if(types.length>17||cargo.some(t=>!makers[t]||t==='locomotive'))throw new RangeError('invalid illustrative freight consist');
 const materials=Object.fromEntries(Object.entries(colors).map(([k,color])=>[k,new THREE.MeshStandardMaterial({color,roughness:k==='glass'?.35:.77,metalness:k==='steel'?.25:.08,side:THREE.DoubleSide,emissive:k==='light'?color:0,emissiveIntensity:k==='light'?.4:0})]));
 const root=new THREE.Group(),template=new Map(),units=[];let offset=0;
 for(const kind of types){if(!template.has(kind)){const b=new Batch();makers[kind](b,detail==='near');template.set(kind,b.finish(materials));}const model=template.get(kind).clone(true),length=FREIGHT_UNITS[kind];model.position.z=-(offset+length/2);root.add(model);units.push({kind,length,offset:offset+length/2,model});offset+=length+.45;}
 const length=offset-.45;root.name='Illustrative generic freight exterior';root.userData={origin:'Original generic game-art geometry, no actual fleet or cargo assignment',length,unitCount:units.length};return {root,units,length,materials};
}
