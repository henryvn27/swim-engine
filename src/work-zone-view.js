import * as T from 'three';
import {center,heading} from './sim.js';
import {coneStrikePose,coneGroundLift} from './work-zone.js';

function signTexture(words){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=288;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#ff9a31';ctx.fillRect(0,0,512,288);
 ctx.strokeStyle='#392313';ctx.lineWidth=9;ctx.strokeRect(14,14,484,260);
 ctx.fillStyle='#291a10';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.font='800 57px sans-serif';
 for(const [i,line] of words.entries())ctx.fillText(line,256,words.length===2?102+i*84:151);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;return map;
}
export class WorkZoneView{
 constructor(scene){
  this.root=new T.Group();scene.add(this.root);this.root.visible=false;
  const orange=new T.MeshStandardMaterial({color:0xf87820,roughness:.68,emissive:0xa5420b,emissiveIntensity:.32});
  const white=new T.MeshStandardMaterial({color:0xffedd0,roughness:.60,emissive:0xffcc8b,emissiveIntensity:.36});
  const rubber=new T.MeshStandardMaterial({color:0x252220,roughness:.94});
  const shapes=[
   [new T.CylinderGeometry(.038,.21,.57,12).translate(0,.34,0),orange],
   [new T.CylinderGeometry(.075,.113,.114,12,1,true).translate(0,.445,0),white],
   [new T.BoxGeometry(.45,.063,.45).translate(0,.036,0),rubber],
  ];
  // Three instanced draws instead of one draw per cone part, including on touch.
  this.coneParts=shapes.map(([geometry,material])=>{
   const part=new T.InstancedMesh(geometry,material,21);part.count=0;part.frustumCulled=false;
   part.instanceMatrix.setUsage(T.DynamicDrawUsage);this.root.add(part);return part;
  });
  this.matrix=new T.Object3D();this.tumbleAxis=new T.Vector3();
  this.incidentSigns=[['INCIDENT','AHEAD'],['RIGHT LANE','CLOSED'],['END','INCIDENT']].map(signTexture);
  this.workSigns=[['ROAD WORK','AHEAD'],['RIGHT LANE','CLOSED'],['END','ROAD WORK']].map(signTexture);
  this.signs=this.workSigns.map(map=>{
   const group=new T.Group(),pole=new T.Mesh(new T.BoxGeometry(.075,1.55,.07),rubber);
   pole.position.y=.78;group.add(pole);
   const board=new T.Mesh(new T.PlaneGeometry(1.72,.9675),new T.MeshBasicMaterial({map,side:T.DoubleSide}));
   board.position.y=1.63;group.add(board);this.root.add(group);return group;
  });
 }
 update(zone,z,time=0){
  this.root.visible=!!zone&&z>=zone.warn-190&&z<=zone.end+50;
  if(!this.root.visible)return 0;
  if(this.previousTaper!==zone.taper){
   this.previousTaper=zone.taper;
   const positions=[zone.warn,zone.taper-110,zone.end+8];
   for(const [i,sign] of this.signs.entries()){
    const at=positions[i];sign.children[1].material.map=(zone.kind==='fire'?this.incidentSigns:this.workSigns)[i];
    sign.position.set(center(at)+9.63,.035,-at);
    sign.rotation.y=-heading(at)-.14;
   }
   this.previousFallen=-1;this.animating=false;
  }
  if(this.previousFallen!==zone.fallen.length||this.animating){
   this.previousFallen=zone.fallen.length;this.animating=false;
   const fallen=new Set(zone.fallen),strikes=new Map((zone.strikes??[]).map(hit=>[hit.index,hit]));
   for(const [i,pose] of zone.cones.entries()){
    const hit=strikes.get(i),down=fallen.has(i);
    if(hit&&down){
     const p=coneStrikePose(hit,time),at=pose.z+p.dz;
     // Convert road-coordinate travel to the actual rendered world direction.
     const dx=hit.ux+(center(pose.z+hit.uz)-center(pose.z)),dz=-hit.uz;
     this.tumbleAxis.set(dz,0,-dx).normalize();
     this.matrix.position.set(center(at)+pose.x+p.dx,.021+p.height+coneGroundLift(p.angle,this.tumbleAxis.x,this.tumbleAxis.z),-at);
     this.matrix.quaternion.setFromAxisAngle(this.tumbleAxis,p.angle);this.animating||=p.active;
    }else{
     this.matrix.position.set(center(pose.z)+pose.x+(down?.36:0),down?.246:.021,-pose.z-(down?.30:0));
     this.matrix.rotation.set(0,0,down?-Math.PI/2:0);
    }
    this.matrix.updateMatrix();
    for(const part of this.coneParts)part.setMatrixAt(i,this.matrix.matrix);
   }
   for(const part of this.coneParts){part.count=zone.cones.length;part.instanceMatrix.needsUpdate=true;}
  }
  return zone.cones.length;
 }
}
