import * as T from 'three';

// The CARLA rear lens is a faceted, full-width shell. Seat the light guide
// against that shell while it is still in its original, nose-toward-+X frame.
// This keeps the geometry shared between the player's car and all fleet tiers.
const signature=[
 [-.789,.965],[-.744,.979],[-.57,.987],[-.31,.996],[0,1.003],[.31,.996],[.57,.987],[.744,.979],[.789,.965],
 [.795,.909],[.765,.876],[.693,.878],[.59,.895],[.473,.917],[.36,.933],[.20,.938],[0,.940],[-.20,.938],[-.36,.933],[-.473,.917],[-.59,.895],[-.693,.878],[-.765,.876],[-.795,.909],
];
const rayMaterial=new T.MeshBasicMaterial({side:T.DoubleSide});
const count=120,halfWidth=.0065;

export function refitChargerRear(model){
 let lens;
 model.traverse(o=>{if(o.isMesh&&o.material?.name==='PoliceRedLampLens')lens=o;});
 if(!lens)return model;
 const smoked=lens.material.clone();
 smoked.name='PoliceSmokedRearLens';smoked.color.setHex(0x160d14);smoked.emissive.setHex(0);smoked.emissiveIntensity=0;
 smoked.roughness=.29;smoked.metalness=.08;smoked.envMapIntensity=.33;lens.material=smoked;
 model.traverse(o=>{
  if(!o.isMesh)return;
  if(/^PoliceGSP_Livery/i.test(o.material?.name||'')){
   // Preserve the painted livery and trunk lines, but prevent the sun from
   // making the faceted silver deck and bumper read as polished plastic.
   const paint=o.material.clone();
   paint.roughness=.51;paint.metalness=.21;paint.envMapIntensity=.53;
   o.material=paint;
  }
  if(o.material?.name!=='CarlaTailLamps')return;
  // The backing insert is visible through some of the inherited lens seams.
  // It is not a second light source; using the same low-gloss black avoids
  // reading those seams as either holes or LED elements.
  const m=o.material.clone();m.name='CarlaChargerRearInner';
  m.color.setHex(0x1a1118);m.emissive.setHex(0);m.emissiveIntensity=0;m.roughness=.44;m.metalness=.1;m.envMapIntensity=.22;
  o.material=m;
 });
 const surface=new T.Mesh(lens.geometry,rayMaterial);
 const curve=new T.CatmullRomCurve3(signature.map(([z,y])=>new T.Vector3(0,y,z)),true,'centripetal');
 const ray=new T.Raycaster(),origin=new T.Vector3(),forward=new T.Vector3(1,0,0);
 const pos=[],idx=[];
 for(let i=0;i<count;i++){
  const t=i/count,p=curve.getPoint(t),n=curve.getTangent(t);
  const y=p.y+n.z*halfWidth,z=p.z-n.y*halfWidth,y2=p.y-n.z*halfWidth,z2=p.z+n.y*halfWidth;
  for(const [height,span] of [[y,z],[y2,z2]]){
   ray.set(origin.set(-3,height,span),forward);
   const hit=ray.intersectObject(surface)[0];
   if(!hit)throw new Error('Charger light guide exceeds rear lens');
   pos.push(hit.point.x-.010,height,span);
  }
  const a=i*2,b=((i+1)%count)*2;idx.push(a,b,a+1,a+1,b,b+1);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setIndex(idx);g.computeVertexNormals();
 const m=new T.MeshStandardMaterial({name:'PoliceRedLampLensSignature',color:0x65121b,roughness:.34,metalness:.13,side:T.DoubleSide,envMapIntensity:.28});
 const guide=new T.Mesh(g,m);guide.name='ChargerRearLightGuide';lens.add(guide);
 return model;
}
