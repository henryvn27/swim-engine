// Original 110 geometry, proportioned using the JLR Defender media specifications.
// Nose is -Z. Separate moving Wheel_* groups; spare is fixed to tailgate.
import * as T from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {NodeIO} from '@gltf-transform/core';
import {EXTMeshoptCompression} from '@gltf-transform/extensions';
import {MeshoptEncoder} from 'meshoptimizer';
import {writeFile} from 'node:fs/promises';
globalThis.FileReader=class {
 readAsArrayBuffer(blob){blob.arrayBuffer().then(b=>{this.result=b;this.onloadend?.()});}
};
const scene=new T.Scene(),body=new T.Group();scene.add(body);
const mat=(name,color,roughness,metalness=0,emissive=0)=>{const m=new T.MeshStandardMaterial({name,color,roughness,metalness,emissive});return m};
const paint=mat('Paint_carla-defender',0x191a1d,.34,.39),glass=mat('GlassWindow',0x172328,.24,.21),trim=mat('SatinPolymer',0x232528,.68),skid=mat('SkidTrim',0x525457,.49,.31),rubber=mat('TyreRubber',0x151516,.92),rim=mat('GraphiteAlloy',0x53575a,.38,.55),hub=mat('Hub',0x26292c,.51,.22),head=mat('HeadlightLens',0xc5d1d9,.26,.07,0xe8f3ff),red=mat('TailLight',0xb71c19,.29),amber=mat('AmberIndicator',0x9c4808,.36),white=mat('ReversingLens',0x7e898e,.39);
function add(geo,m,pos=[0,0,0],parent=body,rot=[0,0,0]){const o=new T.Mesh(geo,m);o.position.set(...pos);o.rotation.set(...rot);parent.add(o);return o}
function box(m,w,h,d,x,y,z,parent=body,rot){return add(new T.BoxGeometry(w,h,d),m,[x,y,z],parent,rot)}
function bevelBox(m,w,h,d,x,y,z,r=.018){
 const a=w/2-r,b=h/2-r,shape=new T.Shape();
 shape.moveTo(-a,-b);shape.lineTo(a,-b);shape.lineTo(a,b);shape.lineTo(-a,b);shape.closePath();
 const g=new T.ExtrudeGeometry(shape,{depth:d-2*r,bevelEnabled:true,bevelThickness:r,bevelSize:r,bevelSegments:2,steps:1});
 g.translate(0,0,-d/2+r);return add(g,m,[x,y,z]);
}
// Closed chamfered horizontal body sections. Profile sections follow short
// overhangs, a high flat bonnet, upright cabin and near-vertical tailgate.
function shell(m,levels){
 const points=levels.map(([y,w,f,r,c])=>[[-w+c,y,f],[w-c,y,f],[w,y,f+c],[w,y,r-c],[w-c,y,r],[-w+c,y,r],[-w,y,r-c],[-w,y,f+c]]);
 const v=[];const tri=(a,b,c)=>v.push(...a,...b,...c);
 for(let k=1;k<points.length;k++)for(let j=0;j<8;j++){const i=(j+1)%8,a=points[k-1],b=points[k];tri(a[j],b[j],b[i]);tri(a[j],b[i],a[i]);}
 const lo=points[0],hi=points.at(-1);for(let k=1;k<7;k++){tri(lo[0],lo[k],lo[k+1]);tri(hi[0],hi[k+1],hi[k]);}
 const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(v,3));g.computeVertexNormals();add(g,m);
}
// Separate central tub, flared shoulder, cabin and contrasting black roof.
shell(trim,[[.30,.64,-2.13,2.16,.09],[.48,.69,-2.33,2.34,.12],[.79,.69,-2.34,2.35,.11]]);
shell(paint,[[.81,.937,-2.245,2.37,.105],[1.055,.985,-2.31,2.385,.115],[1.195,.973,-2.317,2.385,.113],[1.29,.935,-2.218,2.34,.12]]);
shell(paint,[[1.248,.916,-1.105,2.33,.085],[1.83,.879,-.678,2.285,.094],[1.89,.852,-.619,2.251,.095]]);
shell(trim,[[1.875,.869,-.64,2.28,.11],[1.925,.841,-.584,2.24,.11]]);
// Roof rails and Alpine windows add recognizable detail without textures.
for(const s of [-1,1]){
 box(trim,.059,.040,2.54,s*.705,1.947,.85);
 box(glass,.024,.10,.46,s*.853,1.80,1.73);
}
function quad(m,a,b,c,d){
 const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...a,...c,...d,...a,...c,...b,...a,...d,...c],3));g.computeVertexNormals();add(g,m);
}
for(const s of [-1,1]){
 for(const [a,b,t,u] of [[-.985,-.123,-.604,-.110],[-.065,.76,-.056,.753],[.82,2.202,.813,2.16]]){
  quad(glass,[s*.924,1.313,a],[s*.924,1.313,b],[s*.887,1.792,u],[s*.887,1.792,t]);
 }
 // Black window pillar, front fender vent, three door seams and flush pulls.
 box(trim,.047,.285,.435,s*.944,1.087,-.90);
 for(const z of [-.64,.22,1.055])box(trim,.011,.024,.118,s*.987,1.13,z);
 for(const z of [-.17,.78,1.975])box(trim,.009,.315,.009,s*.979,1.01,z);
 box(trim,.159,.09,.14,s*.924,1.422,-.78);
}
quad(glass,[-.851,1.331,-1.077],[.851,1.331,-1.077],[.792,1.795,-.720],[-.792,1.795,-.720]);
quad(glass,[-.787,1.329,2.349],[.787,1.329,2.349],[.759,1.774,2.30],[-.759,1.774,2.30]);
// Build actual wheel openings from a sample of the tire envelope, not from
// a texture. Lower panels are split so no body face crosses the moving tire.
for(const s of [-1,1]){
 const f=-1.545,r=1.477,R=.464,Y=.399;
 const stops=[-2.23,-2.17,f-R,...Array.from({length:25},(_,i)=>f-R+i*2*R/24),-.83,.78,r-R,...Array.from({length:25},(_,i)=>r-R+i*2*R/24),2.22,2.33];
 const zList=[...new Set(stops)].sort((a,b)=>a-b);
 const edge=z=>Math.max(.426,...[f,r].map(c=>Math.abs(z-c)<R?Y+Math.sqrt(R*R-(z-c)**2):.426));
 const outer=z=>.945-.042*Math.max(0,Math.min(1,(Math.abs(z)-1.94)/.36));
 for(let i=1;i<zList.length;i++){
  const a=zList[i-1],b=zList[i],u=edge(a),v=edge(b),x=outer(a),y=outer(b);
  quad(paint,[s*x,u,a],[s*y,v,b],[s*.944,.865,b],[s*.944,.865,a]);
  quad(trim,[s*(x+.023),u,a],[s*(y+.023),v,b],[s*(y+.021),Math.min(.88,v+.041),b],[s*(x+.021),Math.min(.88,u+.041),a]);
 }
 box(trim,.072,.102,1.95,s*.943,.458,-.037);
}
// Front and rear fascia with in-mesh dedicated lamp materials.
bevelBox(trim,1.854,.218,.243,0,.585,-2.387,.027);
bevelBox(skid,1.43,.118,.195,0,.542,-2.407,.022);
box(trim,1.811,.171,.065,0,1.068,-2.310);
for(let j=0;j<3;j++)box(skid,.84,.012,.012,0,1.022+j*.051,-2.345);
bevelBox(trim,1.845,.228,.21,0,.56,2.388,.029);
bevelBox(skid,1.34,.093,.068,0,.477,2.474,.019);
bevelBox(paint,1.72,.305,.155,0,.718,2.288,.025);
for(const s of [-1,1]){
 bevelBox(trim,.447,.225,.064,s*.691,1.067,-2.300,.022);
 add(new T.RingGeometry(.083,.105,28),head,[s*.714,1.067,-2.334],body,[0,Math.PI,0]);
 add(new T.CircleGeometry(.056,24),head,[s*.714,1.067,-2.335],body,[0,Math.PI,0]);
 box(head,.082,.043,.016,s*.547,1.068,-2.334);
 box(amber,.065,.033,.013,s*.855,.956,-2.322);
 bevelBox(trim,.222,.354,.058,s*.793,1.055,2.369,.019);
 bevelBox(red,.123,.117,.025,s*.793,1.118,2.407,.009);
 bevelBox(red,.088,.080,.025,s*.793,.980,2.407,.009);
 box(amber,.058,.044,.018,s*.907,.973,2.391);
 box(white,.052,.042,.016,s*.889,.909,2.395);
}
box(red,.32,.024,.018,0,1.811,2.299);
box(trim,.362,.137,.043,-.542,.805,2.404);
// Match the OEM wheelbase and keep all four wheels independently centered.
const radius=.399;
function roadWheel(side,z,name){
 const group=new T.Group();group.name=name;group.position.set(side*.852,radius,z);scene.add(group);
 const lathe=new T.LatheGeometry([[.262,-.137],[.345,-.142],[.377,-.124],[.395,-.097],[.399,-.066],[.399,.066],[.395,.097],[.377,.124],[.345,.142],[.262,.137],[.262,-.137]].map(p=>new T.Vector2(...p)),32);
 add(lathe,rubber,undefined,group,[0,0,Math.PI/2]);
 add(new T.CylinderGeometry(.261,.261,.025,32),trim,[side*.089,0,0],group,[0,0,Math.PI/2]);
 add(new T.TorusGeometry(.234,.014,6,34),rim,[side*.135,0,0],group,[0,Math.PI/2,0]);
 for(let i=0;i<5;i++)for(const d of [-1,1]){
  const a=i*Math.PI*2/5+d*.104;
  box(rim,.021,.156,.032,side*.134,Math.cos(a)*.144,Math.sin(a)*.144,group,[a,0,0]);
 }
 add(new T.CylinderGeometry(.083,.083,.045,20),hub,[side*.142,0,0],group,[0,0,Math.PI/2]);
}
for(const side of [-1,1])for(const [z,axle]of [[-1.545,'F'],[1.477,'R']])roadWheel(side,z,'Wheel_'+axle+(side<0?'L':'R'));
// Body-mounted spare. Its forward edge is recessed in the tailgate.
add(new T.CylinderGeometry(.370,.370,.206,40),rubber,[.18,1.025,2.406],body,[Math.PI/2,0,0]);
add(new T.CylinderGeometry(.294,.294,.025,36),trim,[.18,1.025,2.495],body,[Math.PI/2,0,0]);
add(new T.TorusGeometry(.239,.014,6,32),rim,[.18,1.025,2.506]);
for(let i=0;i<5;i++){const a=i*Math.PI*2/5;box(rim,.034,.163,.014,.18+Math.sin(a)*.148,1.025+Math.cos(a)*.148,2.507,body,[0,0,-a]);}
add(new T.CylinderGeometry(.082,.082,.027,20),hub,[.18,1.025,2.493],body,[Math.PI/2,0,0]);
function pack(parent){
 const batches=new Map();for(const node of [...parent.children]){if(!node.isMesh)continue;node.updateMatrix();let g=node.geometry.index?node.geometry.toNonIndexed():node.geometry.clone();g.applyMatrix4(node.matrix);g.deleteAttribute('uv');if(!batches.has(node.material))batches.set(node.material,[]);batches.get(node.material).push(g);parent.remove(node);}
 for(const [material,list]of batches)add(mergeGeometries(list),material,undefined,parent);
}
pack(body);for(const o of scene.children)if(o!==body)pack(o);
const bytes=await new GLTFExporter().parseAsync(scene,{binary:true});
await MeshoptEncoder.ready;
const io=new NodeIO().registerExtensions([EXTMeshoptCompression]).registerDependencies({'meshopt.encoder':MeshoptEncoder});
const doc=await io.readBinary(new Uint8Array(bytes));
doc.createExtension(EXTMeshoptCompression).setRequired(true);
await writeFile(new URL('../src/assets/swim-defender-110.glb',import.meta.url),await io.writeBinary(doc));
