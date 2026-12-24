import * as T from 'three';

export function visibleAirSupport(pursuit,covered=false){
 return !!(pursuit&&pursuit.phase==='chase'&&!pursuit.result&&pursuit.heat>=4&&!covered);
}
export function createAirSupport(){
 const group=new T.Group(),rotor=new T.Group();
 group.name='Pursuit air support';
 const material=(color,roughness=.68)=>new T.MeshStandardMaterial({color,roughness});
 const body=material(0x1d2832,.42),window=material(0x0b1825,.27),metal=material(0x4a5359),blade=material(0x23252a),stripe=material(0x9ca6ac,.55),tip=new T.MeshBasicMaterial({color:0xff674d});
 const add=(g,m,x,y,z,owner=group)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);owner.add(o);return o};
 const shell=(x,y,z,sx,sy,sz,m)=>{
  const o=add(new T.SphereGeometry(1,12,7),m,x,y,z);o.scale.set(sx,sy,sz);return o;
 };
 shell(0,.08,0,1.03,.88,2.06,body);
 shell(0,.15,-1.04,.91,.69,1.31,window);
 shell(0,-.20,-.73,1.02,.51,1.42,body);
 shell(0,.88,.48,.56,.44,.83,body);
 const tail=add(new T.CylinderGeometry(.14,.31,3.40,8),body,0,.30,2.55);tail.rotation.x=Math.PI/2;
 const fin=add(new T.BoxGeometry(.14,1.11,.39),stripe,0,.76,4.04);fin.rotation.x=-.32;
 for(const x of [-.82,.82]){
  const skid=add(new T.CylinderGeometry(.048,.048,2.74,6),metal,x,-1.09,-.09);skid.rotation.x=Math.PI/2;
  for(const z of [-.81,.68]){const strut=add(new T.CylinderGeometry(.055,.055,.58,6),metal,x,-.82,z);strut.rotation.z=Math.sign(x)*.31;}
 }
 add(new T.CylinderGeometry(.09,.09,.54,8),metal,0,1.09,0);
 rotor.position.set(0,1.43,0);group.add(rotor);
 add(new T.BoxGeometry(8.42,.047,.195),blade,0,0,0,rotor);
 add(new T.BoxGeometry(.195,.047,8.42),blade,0,.014,0,rotor);
 const right=add(new T.SphereGeometry(.084,6,4),tip,.97,.01,.62);
 group.visible=false;
 return {group,update(p,t,z,center,heading,covered){
  group.visible=visibleAirSupport(p,covered);
  if(!group.visible)return false;
  const ahead=61+Math.cos(t*.34)*4.2,az=z+ahead;
  group.position.set(center(az)+13+Math.sin(t*.34)*3.1,20.2+Math.sin(t*.61)*.71,-az);
  group.rotation.set(Math.sin(t*.79)*.014,-heading(az)-.26,Math.cos(t*.68)*.06);
  rotor.rotation.y=(t*11)%(2*Math.PI);
  right.visible=(t%2.4)<.31;
  return true;
 }};
}
