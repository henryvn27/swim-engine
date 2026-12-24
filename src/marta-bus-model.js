import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Original New Flyer-inspired bus, built from meter-scale sections and panels.
// Artwork is hand drawn from the visual references in docs/marta-bus.md.
export function createMartaBus(near=true){
 const root=new T.Group(),stack=new Map();
 const paint=(name,color,roughness=.59,metalness=.06,extra={})=>{const m=new T.MeshStandardMaterial({color,roughness,metalness,...extra});m.name=name;return m;};
 const shell=paint('MartaEnamel',0xeeeae1,.41,.14),skirt=paint('MartaCharcoalTrim',0x35383a,.71),black=paint('MartaRubberSeal',0x141619,.87),glass=paint('MartaPassengerGlass',0x1b2932,.24,.21),rim=paint('MartaWheelAlloy',0x848a8e,.45,.57),rubber=paint('MartaTire',0x262627,.84),red=paint('MartaRedLampTail',0x9d2022,.27),amber=paint('MartaAmberIndicator',0xff9b0e,.34,.1,{emissive:0xbe5909,emissiveIntensity:.13}),head=paint('MartaHeadlightLens',0xe8e8df,.25,.4),cream=paint('MartaWheelHub',0x3d4447,.61,.32);
 const windowTint=document.createElement('canvas');windowTint.width=16;windowTint.height=64;
 const wx=windowTint.getContext('2d'),tint=wx.createLinearGradient(0,0,0,64);
 tint.addColorStop(0,'#5d6c78');tint.addColorStop(.22,'#52616d');tint.addColorStop(.26,'#46535e');tint.addColorStop(.82,'#2f3a44');tint.addColorStop(1,'#2a313b');
 wx.fillStyle=tint;wx.fillRect(0,0,16,64);glass.map=new T.CanvasTexture(windowTint);glass.map.colorSpace=T.SRGBColorSpace;glass.color.set(0xa5b6c0);
 const stripe=[0x0790c7,0xeeac16,0xe96028].map((c,i)=>paint('MartaStripe'+i,c,.56));
 const matrix=new T.Matrix4(),vector=new T.Vector3(),scale=new T.Vector3(1,1,1),rotation=new T.Quaternion(),axisY=new T.Vector3(0,1,0);
 const place=(bucket,geo,m,x=0,y=0,z=0,q=new T.Quaternion())=>{
  matrix.compose(vector.set(x,y,z),q,scale);geo.applyMatrix4(matrix);
  const list=bucket.get(m)||[];list.push(geo.index?geo.toNonIndexed():geo);if(geo.index)geo.dispose();bucket.set(m,list);
 };
 function bake(bucket,to){
  for(const [m,list] of bucket){
   const geometry=mergeGeometries(list);for(const g of list)g.dispose();
   to.add(new T.Mesh(geometry,m));
  }
 }
 const box=(m,x,y,z,w,h,l)=>place(stack,new T.BoxGeometry(w,h,l),m,x,y,z);
 const plane=(m,x,y,z,w,h,ry)=>place(stack,new T.PlaneGeometry(w,h),m,x,y,z,rotation.setFromAxisAngle(axisY,ry));
 function polygon(m,verts){
  const flat=[];for(let i=1;i<verts.length-1;i++)flat.push(...verts[0],...verts[i],...verts[i+1]);
  const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(flat,3));b.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(flat.length/3*2),2));b.computeVertexNormals();place(stack,b,m);
 }
 const quad=(m,a,b,c,d)=>polygon(m,[a,b,c,d]);
 // Real section joins: rounded roof shoulders, a shallower bumper face, and
 // swept corners keep it from reading as a flat cuboid from either end.
 const stations=[
  [-6.148,.99, .98,1.28,2.94],[-5.965,1.20,1.07,1.12,3.08],[-5.704,1.287,1.16,1.02,3.135],
  [5.70,1.287,1.16,1.02,3.135],[5.950,1.225,1.085,1.07,3.07],[6.125,1.10,1.00,1.12,2.94]
 ];
 const ring=([z,w,roof,minY,maxY])=>[[-w,minY,z],[w,minY,z],[w,maxY-.17,z],[roof,maxY,z],[-roof,maxY,z],[-w,maxY-.17,z]];
 const rings=stations.map(ring);
 for(let i=1;i<rings.length;i++)for(let j=0;j<6;j++){const k=(j+1)%6;quad(shell,rings[i-1][k],rings[i][k],rings[i][j],rings[i-1][j]);}
 polygon(shell,[...rings[0]].reverse());polygon(shell,rings.at(-1));
 for(const sign of [-1,1]){
  // Lower side skirt panels stop before the tire openings.
  for(const [a,b] of [[-5.94,-4.28],[-2.99,2.89],[4.18,5.94]]){
   box(shell,sign*1.18,.77,(a+b)/2,.21,.56,b-a);box(skirt,sign*1.223,.51,(a+b)/2,.11,.17,b-a);
  }
  for(const axle of [-3.58,3.62]){
   const x=sign*1.295,steps=near?14:8;
   for(let i=1;i<=steps;i++){
    const a=(i-1)*Math.PI/steps,b=i*Math.PI/steps,z0=axle+Math.cos(a)*.67,z1=axle+Math.cos(b)*.67;
    const y0=.504+Math.sin(a)*.560,y1=.504+Math.sin(b)*.560;
    const f=[[x,y0,z0],[x,y1,z1],[x,1.18,z1],[x,1.18,z0]];
    polygon(shell,sign===1?f:f.reverse());
    const edge=[[x+.004*sign,y0,z0],[x+.004*sign,y1,z1],[x+.004*sign,y1+.033,z1],[x+.004*sign,y0+.033,z0]];
    polygon(skirt,sign===1?edge:edge.reverse());
   }
  }
  box(black,sign*1.294,2.126,0,.016,1.15,11.47);
  const doorZ=sign===1?[-5.08,.72]:[];
  for(const [z,w] of [[-5.13,1.16],[-3.69,1.37],[-2.25,1.37],[-.81,1.37],[.63,1.37],[2.07,1.37],[3.51,1.37],[4.88,1.15]]){
   if(doorZ.some(door=>Math.abs(door-z)<.53))continue;
   box(glass,sign*1.307,2.119,z,.016,.979,w);
   if(near)box(skirt,sign*1.319,2.43,z,.012,.024,w*.985);
  }
  for(const dz of doorZ){
   box(black,sign*1.307,1.51,dz,.029,2.17,1.20);
   for(const off of [-.30,.30]){
    box(glass,sign*1.324,2.04,dz+off,.016,1.02,.50);
    box(glass,sign*1.324,.995,dz+off,.014,.75,.49);
    if(near)box(skirt,sign*1.332,1.43,dz+off,.009,.08,.54);
   }
  }
  // Three offset stripes are separate inlaid exterior surfaces, not baked logos.
  for(let i=0;i<3;i++){
   const z=2.62+i*.71,x=sign*1.308,pts=[[x,1.045,z+.64],[x,1.045,z+1.20],[x,1.59,z+.21],[x,1.59,z-.35]];
   polygon(stripe[i],sign===1?pts.reverse():pts);
   const hi=[[x,2.72,z+.13],[x,2.72,z+.69],[x,2.988,z+.25],[x,2.988,z-.31]];
   polygon(stripe[i],sign===1?hi.reverse():hi);
  }
  if(near){
   for(const z of [-1.95,-.47,4.52]){box(skirt,sign*1.299,1.04,z,.012,.015,1.16);box(skirt,sign*1.301,1.19,z+.32,.012,.035,.145);}
   box(skirt,sign*1.396,2.42,-5.762,.18,.087,.084);
   box(skirt,sign*1.482,2.29,-5.71,.12,.36,.17);box(glass,sign*1.484,2.27,-5.616,.101,.26,.016);
  }
  box(amber,sign*1.306,1.12,-5.21,.025,.065,.16);
  box(amber,sign*1.306,1.15,5.28,.023,.065,.17);
 }
 box(skirt,0,.682,-6.06,2.32,.32,.217);box(skirt,0,.638,6.12,2.36,.31,.26);
 function windshield(m,w,bottom,top,offset){
  const n=near?12:6;
  const points=x=>{
   const taper=(x/w)**2,sweep=.222*Math.max(0,(Math.abs(x)-.985)/.235)**1.12;
   return [[x,bottom+.09*taper,-6.176+sweep+offset],[x,top-.070*taper,-6.172+sweep+offset]];
  };
  for(let i=0;i<n;i++){
   const a=points(-w+i/n*2*w),b=points(-w+(i+1)/n*2*w);
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([...a[0],...a[1],...b[1],...a[0],...b[1],...b[0]],3));
   g.setAttribute('uv',new T.Float32BufferAttribute([0,0,0,1,1,1,0,0,1,1,1,0],2));g.computeVertexNormals();
   place(stack,g,m);
  }
 }
 windshield(black,1.214,1.432,2.568,-.011);
 windshield(glass,1.167,1.474,2.526,-.021);
 box(black,0,2.009,-6.212,.030,1.043,.020);
 box(black,0,2.747,-6.175,1.86,.302,.026);
 box(black,0,2.671,6.14,1.27,.317,.030);box(black,0,1.52,6.143,1.98,1.58,.035);
 box(shell,0,1.52,6.175,1.84,1.46,.034);
 box(skirt,0,1.78,6.198,1.60,.31,.020);
 if(near){
  for(let i=0;i<6;i++)box(black,0,1.65+i*.047,6.219,1.52,.017,.020);
  for(const x of [-.55,.53]){
   box(black,x,1.70,-6.207,.32,.022,.028);
   box(skirt,x,1.46,-6.175,.017,.51,.02);
  }
  // Folding rack sits within the existing bumper sweep.
  for(const x of [-.49,.49])box(skirt,x,.85,-6.23,.041,.29,.038);
  box(skirt,0,.987,-6.23,1.047,.036,.038);
  box(skirt,0,.732,-6.22,1.037,.035,.031);
  box(rim,0,.570,6.225,.31,.132,.021);
 }
 for(const sx of [-1,1]){
  box(black,sx*.994,1.079,-6.14,.298,.234,.047);
  box(head,sx*.991,1.095,-6.181,.238,.145,.043);
  box(amber,sx*1.044,1.222,-6.174,.176,.047,.035);
  box(black,sx*1.005,1.57,6.166,.303,.987,.052);
  box(red,sx*1.005,1.95,6.211,.220,.159,.047);
  box(amber,sx*1.005,1.734,6.210,.220,.155,.045);
  box(red,sx*1.005,1.500,6.210,.221,.181,.045);
  box(red,sx*.80,2.86,6.144,.136,.079,.051);
  box(amber,sx*.80,2.86,-6.14,.136,.078,.045);
 }
 // Roof pod and radiator group give the coach a distinct high silhouette.
 box(shell,0,3.218,-.14,1.75,.169,6.96);
 box(shell,0,3.196,-3.677,1.57,.125,.28);
 box(shell,0,3.196,3.402,1.57,.125,.28);
 if(near){for(let i=0;i<5;i++)box(skirt,.012,3.309,1.93+i*.175,1.34,.015,.072);}
 const canvas=(name,text,{bg='#15181a',fg='#ffb52a',height=56,width=380,size=38,emissive=true}={})=>{
  const c=document.createElement('canvas');c.width=width;c.height=height;
  const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,width,height);
  ctx.fillStyle=fg;ctx.font='800 '+size+'px Arial,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,width/2,height/2);
  if(emissive){ctx.fillStyle='rgba(8,10,11,.32)';for(let y=0;y<height;y+=4)ctx.fillRect(0,y,width,1);}
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return paint(name,0xffffff,.69,0,{map,...(emissive?{emissive:0xffa529,emissiveMap:map,emissiveIntensity:.31}:{})});
 };
 const route=canvas('MartaDestination','NOT IN SERVICE',{size:32}),mark=canvas('MartaSideWordmark','marta',{bg:'#eeeae1',fg:'#222529',size:54,height:73,width:224,emissive:false}),number=canvas('MartaFleetNumber','1626',{bg:'#eeeae1',fg:'#262729',size:49,height:66,width:160,emissive:false});
 plane(route,0,2.748,-6.192,1.72,.237,Math.PI);
 plane(route,0,2.673,6.16,1.14,.19,0);
 plane(route,1.318,2.608,-3.69,1.03,.158,Math.PI/2);
 plane(number,.735,2.38,6.146,.343,.125,0);
 plane(number,-.708,1.329,-6.178,.337,.119,Math.PI);
 plane(mark,0,1.04,6.206,.65,.20,0);
 for(const side of [-1,1])plane(mark,side*1.298,1.306,-2.11,.86,.28,side*Math.PI/2);
 bake(stack,root);
 // Real wheel hubs use four separately named pivot groups for the common
 // rolling/steering path. Rear inboard wheel discs stay within the sidewalls.
 for(const [axle,z] of [['F',-3.58],['R',3.62]])for(const side of [-1,1]){
  const wheel=new T.Group();wheel.name='Wheel_'+axle+(side<0?'L':'R');wheel.position.set(side*1.085,.504,z);
  const parts=new Map(),segments=near?22:12,roll=rotation.setFromAxisAngle(new T.Vector3(0,0,1),Math.PI/2).clone();
  place(parts,new T.CylinderGeometry(.504,.504,axle==='R'?.36:.33,segments),rubber,0,0,0,roll);
  place(parts,new T.CylinderGeometry(.336,.336,.095,segments),rim,side*.154,0,0,roll);
  place(parts,new T.CylinderGeometry(.14,.14,.065,segments),cream,side*.213,0,0,roll);
  if(near)for(let i=0;i<10;i++){
   const phi=i*Math.PI/5;
   place(parts,new T.CylinderGeometry(.031,.031,.021,6),cream,side*.214,Math.sin(phi)*.23,Math.cos(phi)*.23,roll);
  }
  bake(parts,wheel);root.add(wheel);
 }
 return root;
}
