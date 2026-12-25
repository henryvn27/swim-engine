import * as THREE from 'three';
import {rigTeslaWheels,rigCrvWheels,rigOdysseyWheels,rigCarlaPriusWheels,rigCarlaImpalaWheels,rigCarlaColaWheels} from './traffic-wheels.js';
import {ATLANTA_MODEL3} from './atlanta-vehicle-scale.js';
import {AMBIENT_VARIANTS} from './atlanta-ambient-catalog.js';
const D=ATLANTA_MODEL3,COLORS=[0xd4d8db,0x24282d,0x666b70,0x263b55,0xe2e0d7,0x71413a];
// Same checked-in Model 3 mesh and shared rigTeslaWheels factory used by
// standard SWIM. The source has separately authored tire/rim/caliper parts.
export function buildAmbientModelFactory(model,type=null){
 const spec=type?AMBIENT_VARIANTS[type]:{...D,width:D.bodyWidth,axis:Math.PI},rigFn=({suv:rigCrvWheels,van:rigOdysseyWheels,prius:rigCarlaPriusWheels,impala:rigCarlaImpalaWheels,truck:rigCarlaColaWheels})[type]??rigTeslaWheels;
 if(!spec)throw Error('Unknown ambient model type');
 const rot=new THREE.Group();rot.rotation.y=spec.axis;rot.add(model);rot.updateMatrixWorld(true);
 const bounds=new THREE.Box3().setFromObject(rot),size=bounds.getSize(new THREE.Vector3()),mid=bounds.getCenter(new THREE.Vector3()),parts=[];
 rot.traverse(o=>{if(!o.isMesh)return;if(Array.isArray(o.material))throw Error('Unexpected multi-material ambient primitive');
  const geo=o.geometry.clone().applyMatrix4(o.matrixWorld);geo.translate(-mid.x,-bounds.min.y,-mid.z).scale(spec.mirrorWidth/size.x,spec.height/size.y,spec.length/size.z);geo.computeBoundingBox();if(!geo.getAttribute('normal'))geo.computeVertexNormals();parts.push({geo,mat:o.material,id:parts.length});
 });
 const rig=rigFn(parts,spec.length,!type||type==='sedan'?spec.width:spec.mirrorWidth,spec.height);if(rig.wheels!==4)throw Error('Ambient '+(type??'Model 3')+' wheel rig incomplete');
 const retained=new Set(rig.parts.map(p=>p.geo));for(const p of parts)if(!retained.has(p.geo))p.geo.dispose();
 const templates=[],map=new Map();
 for(const part of rig.parts){let wheel=null;if(part.pivot){const pivot=part.pivot,key=(pivot.x<0?'L':'R')+(pivot.z<0?'F':'B'),prior=map.get(key);if(!prior){wheel={id:key,x:pivot.x,y:pivot.y,z:pivot.z,radius:part.radius};map.set(key,wheel);}else wheel=prior;part.geo.translate(-pivot.x,-pivot.y,-pivot.z);}
  templates.push({geo:part.geo,mat:part.mat,wheel,spin:part.spin!==false});
 }
 const wheels=[...map.values()],wheelbase=(wheels.filter(w=>w.z>0).reduce((a,w)=>a+w.z,0)-wheels.filter(w=>w.z<0).reduce((a,w)=>a+w.z,0))/2;if(wheels.length!==4)throw Error('Ambient model authored wheel count not four');
 function make(id){const root=new THREE.Group(),pivots=new Map(),color=COLORS[Math.abs([...String(id)].reduce((s,c)=>s+c.charCodeAt(0),0))%COLORS.length];
  for(const w of wheels){const pivot=new THREE.Group(),rolling=new THREE.Group();pivot.position.set(w.x,w.y,w.z);pivot.add(rolling);root.add(pivot);pivots.set(w.id,{pivot,rolling,baseY:w.y,radius:w.radius});}
  const materials=[],brakes=[];for(const t of templates){const paint=type&&type!=='sedan'?(/^(Paint_carla-|paintBlue|Body$)/i.test(t.mat.name)&&type!=='truck'):/carpaint/i.test(t.mat.name),lamp=type&&type!=='sedan'?/RedLampLens|CarlaTailLamps|BrakeLight|TailLight/i.test(t.mat.name):/TeslaRedLampLens/i.test(t.mat.name),material=paint||lamp?t.mat.clone():t.mat;if(material!==t.mat){if(paint)material.color.setHex(color);if(lamp){material.emissive?.setHex(0xd0150e);material.emissiveMap=null;material.emissiveIntensity=.16;brakes.push(material);}materials.push(material);}
   const m=new THREE.Mesh(t.geo,material);m.castShadow=true;m.receiveShadow=true;
   if(t.wheel){const w=pivots.get(t.wheel.id);(t.spin?w.rolling:w.pivot).add(m);}else root.add(m);
  }
  root.rotation.order='YXZ';return {root,pivots,materials,brakes,previous:null,distance:0,steer:0,wheelbase:type?wheelbase:D.wheelbase,type:type??'sedan'};
 }
 return {make,wheels,spec,dispose(){for(const g of new Set(templates.map(p=>p.geo)))g.dispose();}};
}
export function buildVariedAmbientFactory(sources){
 const factories=new Map();
 try{for(const [type,model] of Object.entries(sources))factories.set(type,buildAmbientModelFactory(model,type));}catch(e){for(const f of factories.values())f.dispose();throw e;}
 if(!factories.has('sedan'))throw Error('Baseline ambient model unavailable');
 const catalog=Object.fromEntries([...factories].map(([type,{spec,wheels}])=>[type,{width:spec.width,length:spec.length,height:spec.height,wheels:wheels.map(({id,x,z})=>({id,x,z}))}]));
 return {catalog,wheels:factories.get('sedan').wheels,make(id,type='sedan'){const f=factories.get(type);if(!f)throw Error('Unverified vehicle '+type);return f.make(id);},dispose(){for(const f of factories.values())f.dispose();}};
}
export class AtlantaAmbientFleetView{
 constructor(scene,factory){this.scene=scene;this.factory=factory;this.vehicles=new Map();}
 sync(poses){
  const ids=new Set();for(const p of poses){ids.add(p.id);let car=this.vehicles.get(p.id);if(!car){car=this.factory.make(p.id,p.vehicleType);this.scene.add(car.root);this.vehicles.set(p.id,car);}
   if(car.previous){const ds=Math.hypot(p.x-car.previous.x,p.z-car.previous.z),dy=Math.atan2(Math.sin(p.yaw-car.previous.yaw),Math.cos(p.yaw-car.previous.yaw));car.distance+=ds;car.steer=ds>.005?Math.max(-.5,Math.min(.5,Math.atan((car.wheelbase??D.wheelbase)*dy/ds))):car.steer*.9;const braking=Number.isFinite(p.speed)&&Number.isFinite(car.previous.speed)&&p.speed<car.previous.speed-.02;for(const lamp of car.brakes)lamp.emissiveIntensity=braking?1.25:.16;}car.previous=p;
   car.root.position.set(p.x,p.y+.008,p.z);car.root.rotation.set(p.pitch??0,p.yaw,p.roll??0,'YXZ');
   for(const [id,w] of car.pivots){const support=p.wheels?.find(s=>s.id===id);w.pivot.position.y=w.baseY+(support?.suspension??0);w.pivot.rotation.y=id.endsWith('F')?car.steer:0;w.rolling.rotation.x=-car.distance/w.radius;}
  }
  for(const id of this.vehicles.keys())if(!ids.has(id))this.remove(id);
 }
 remove(id){const car=this.vehicles.get(id);if(!car)return false;this.scene.remove(car.root);for(const m of car.materials)m.dispose();return this.vehicles.delete(id);}
 dispose(){this.sync([]);this.factory.dispose();}
}
