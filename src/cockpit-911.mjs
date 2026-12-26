// Original unbranded 992.1-inspired cockpit. Body-local normalized SWIM 911
// source: nose -Z, ground y=0, width 1.93 length 4.4 height 1.30.
// Measured from existing original & packed-equivalent exterior, not Porsche CAD:
// central windshield bottom [-.923z,.844y], top[-.224z,1.223y].
// Cabin details are estimated proportions from 992.1 contemporary reference views.
export const COCKPIT_911_LAYOUT=Object.freeze({
 eye:Object.freeze([-.38,1.085,.46]),wheel:Object.freeze([-.38,.835,-.17]),
 wheelRadius:.178,screenSize:Object.freeze([.242,.136]),columnTilt:-.22
});
export function create911Cockpit(T){
 const L=COCKPIT_911_LAYOUT,root=new T.Group();root.name='cockpit-9921-original';root.visible=false;
 const statics=new T.Group();root.add(statics);
 const mat=(c,r=.6,m=0)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});
 const leather=mat(0x191d21,.68),soft=mat(0x252c31,.77),rubber=mat(0x151617,.8),
 alloy=mat(0xa6acaf,.35,.70),satin=mat(0x5d666b,.35,.53),gloss=mat(0x111416,.22,.18),
 glass=mat(0x11181d,.27,.10),felt=mat(0x22262a,.95),seat=mat(0x24292d,.84),
 light=new T.MeshBasicMaterial({color:0xd1dde2}),dim=new T.MeshBasicMaterial({color:0x536775}),
 needleMat=new T.MeshBasicMaterial({color:0xeff5ef}),red=new T.MeshBasicMaterial({color:0xff4c38}),
 blue=new T.MeshBasicMaterial({color:0x6ba1bc});
 const materials=[leather,soft,rubber,alloy,satin,gloss,glass,felt,seat,light,dim,needleMat,red,blue];
 const mesh=(g,m,p=[0,0,0],r=[0,0,0],parent=statics,name='')=>{const o=new T.Mesh(g,m);o.name=name;o.position.set(...p);o.rotation.set(...r);parent.add(o);return o};
 const box=(w,h,d,m,p,r,parent,name)=>mesh(new T.BoxGeometry(w,h,d),m,p,r,parent,name);
 function rounded(w,h,d,r,m,p,rot,parent,name,curveSegments=4){
  r=Math.min(r,w/2,h/2);const x=-w/2,y=-h/2,S=new T.Shape();
  S.moveTo(x+r,y);S.lineTo(x+w-r,y);S.quadraticCurveTo(x+w,y,x+w,y+r);
  S.lineTo(x+w,y+h-r);S.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  S.lineTo(x+r,y+h);S.quadraticCurveTo(x,y+h,x,y+h-r);
  S.lineTo(x,y+r);S.quadraticCurveTo(x,y,x+r,y);
  const g=new T.ExtrudeGeometry(S,{depth:d,bevelEnabled:false,curveSegments});g.translate(0,0,-d/2);
  return mesh(g,m,p,rot,parent,name);
 }
 function shape(poly,depth,m,p,rot,parent,name){
  const S=new T.Shape();S.moveTo(...poly[0]);for(const q of poly.slice(1))S.lineTo(...q);S.closePath();
  const g=new T.ExtrudeGeometry(S,{depth,bevelEnabled:false});g.translate(0,0,-depth/2);
  return mesh(g,m,p,rot,parent,name);
 }
 const cylinder=(r,d,m,p,parent,r2=r)=>mesh(new T.CylinderGeometry(r,r2,d,24,1),m,p,[Math.PI/2,0,0],parent);
 const torus=(r,t,m,p,parent,sides=8,segments=48)=>mesh(new T.TorusGeometry(r,t,sides,segments),m,p,[0,0,0],parent);
 // Cross-section loft, directly in body-local coordinates; the cowl remains
 // below/inside the measured windscreen. Seven stations follow a broad,
 // low horizontal leather shelf with a modest driver's instrument binnacle.
 function loft(sections,m,parent=statics){
  const n=sections[0].length,verts=[],idx=[];
  for(const row of sections)for(const p of row)verts.push(...p);
  for(let j=0;j<sections.length-1;j++)for(let i=0;i<n;i++){
   const a=j*n+i,b=j*n+(i+1)%n,c=(j+1)*n+i,e=(j+1)*n+(i+1)%n;
   idx.push(a,c,b,b,c,e);
  }
  for(let i=1;i<n-1;i++){idx.push(0,i,i+1);const j=(sections.length-1)*n;idx.push(j,j+i+1,j+i);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(idx);g.computeVertexNormals();
  return mesh(g,m,[0,0,0],[0,0,0],parent);
 }
 const xs=[-.72,-.57,-.38,-.18,0,.32,.57,.72];
 const ytops=[.845,.862,.879,.866,.854,.855,.851,.837];
 loft(xs.map((x,i)=>{const y=ytops[i],f=-.80+.12*Math.pow(Math.abs(x)/.72,2),back=-.43+.025*Math.cos(x*3)-.060*Math.max(0,1-Math.abs(x-.04)/.44);
  return [[x,y-.18,back-.025],[x,y-.035,back+.05],[x,y,back-.035],[x,y+.012,f+.12],[x,y-.016,f],[x,y-.17,f]];
 }),leather);
 // Horizontal fascia band, sculpted lower knee roll, sill controls.
 rounded(1.34,.105,.058,.028,leather,[0,.744,-.412]);
 rounded(1.28,.044,.018,.016,gloss,[0,.790,-.413]);
 // Fine satin strip spans the black instrument fascia into passenger side.
 rounded(1.34,.007,.012,.003,alloy,[0,.737,-.359]);
 rounded(.58,.09,.034,.014,rubber,[.33,.664,-.394]);
 // Distinct curved instrument brow and black cluster recessed behind wheel.
 // Broad curved hood: rounded dial-top profile rather than rectangular box.
 const cluster=new T.Group();cluster.name='instrument-fascia';root.add(cluster);
 shape([[-.276,-.065],[-.273,.005],[-.250,.043],[-.199,.077],[-.122,.092],[0,.101],[.122,.092],[.199,.077],[.250,.043],[.273,.005],[.276,-.065]],.058,leather,[-.38,.851,-.406],[0,0,0],statics);
 shape([[-.250,-.052],[-.247,.001],[-.225,.034],[-.171,.061],[-.108,.075],[0,.081],[.108,.075],[.171,.061],[.225,.034],[.247,.001],[.250,-.052]],.020,gloss,[-.38,.852,-.366],[0,0,0],cluster);
 rounded(.50,.007,.007,.002,satin,[-.38,.797,-.351]);
 // Central climate vents + side vents with recesses, real separate slats.
 for(const [x,y,w,h] of [[.08,.681,.31,.047],[-.665,.765,.103,.068],[.665,.765,.103,.068]]){
  rounded(w,h,.023,.009,rubber,[x,y,-.363]);
  for(let k=0;k<4;k++)box(w-.025,.0035,.009,satin,[x,y-h*.30+k*h*.20,-.348]);
 }
 // Reference 10.9" diagonal screen (physical width-height in L), integrated
 // horizontally into dash rather than an unrelated floating tablet.
 // Display integrated into wide black inset shared with fascia, not tablet
 // perched atop the dash. Recessed face, thin flush surround.
 const centerFascia=new T.Group();centerFascia.name='center-display-fascia';root.add(centerFascia);
 rounded(.420,.149,.034,.015,gloss,[.090,.816,-.391],[0,0,0],centerFascia);
 const screen=rounded(L.screenSize[0]+.005,L.screenSize[1]+.005,.006,.005,gloss,[.068,.813,-.370],[0,0,0],root,'central-touchscreen');
 box(L.screenSize[0],L.screenSize[1],.003,glass,[.068,.813,-.365],[0,0,0],root,'display-face');
 // Original restrained menu tiles, not copied UI graphics. Thin status row,
 // small app silhouettes and no invented map route or sensor readings.
 // No fictitious navigation map or vehicle data; understated original
 // dark menu canvas, grouped icon/rows. Fine geometry rather than giant tiles.
 box(.0018,.108,.001,dim,[.023,.812,-.361]);
 for(let i=0;i<3;i++){
  rounded(.024,.018,.001,.004,dim,[-.037,.849-i*.034,-.361]);
  box(.029,.002,.001,light,[-.002,.852-i*.034,-.360]);
  box(.020,.0016,.001,dim,[-.006,.845-i*.034,-.360]);
 }
 for(let j=0;j<3;j++)box(.128-.024*j,.002,.001,dim,[.085,.844-j*.023,-.360]);
 box(.20,.0025,.001,dim,[.068,.870,-.360]);
 // Five genuine-style narrow toggles below screen with highlight tips.
 for(let i=0;i<5;i++){
  rounded(.026,.017,.020,.004,gloss,[-.012+i*.04,.716,-.356],[-.16,0,0]);
  box(.021,.004,.007,alloy,[-.012+i*.04,.720,-.344]);
 }
 // Raised center console, short PDK selector, twin cup/controls. Fore-aft
 // slope follows visible 992 interior reference; console narrows below.
 const consoleSections=[
  [[-.165,.37,.60],[-.165,.50,.60],[-.12,.535,.60],[.12,.535,.60],[.165,.50,.60],[.165,.37,.60]],
  [[-.17,.39,.12],[-.17,.55,.12],[-.13,.585,.12],[.13,.585,.12],[.17,.55,.12],[.17,.39,.12]],
  [[-.155,.46,-.34],[-.155,.65,-.34],[-.12,.678,-.34],[.12,.678,-.34],[.155,.65,-.34],[.155,.46,-.34]]
 ];loft(consoleSections,leather);
 box(.257,.018,.54,gloss,[0,.597,-.046],[.198,0,0]);
 for(const x of [-.138,.138])box(.010,.014,.56,satin,[x,.595,-.05],[.198,0,0]);
 rounded(.075,.125,.024,.012,satin,[0,.626,-.14],[Math.PI/2+.198,0,0]);
 rounded(.045,.065,.045,.009,gloss,[0,.66,-.14],[-.15,0,0]);
 for(const x of [-.095,.095]){torus(.017,.003,alloy,[x,.663,-.244],statics,5,20).rotation.x=Math.PI/2;box(.025,.008,.025,gloss,[x,.662,-.244]);}
 torus(.052,.006,satin,[0,.547,.33],statics,8,36).rotation.x=Math.PI/2;
 cylinder(.047,.009,rubber,[0,.54,.33]).rotation.x=0;
 rounded(.22,.07,.15,.027,leather,[0,.54,.56],[0,0,0]);
 // Optional period-style dash-top stopwatch case (no copied branding).
 cylinder(.037,.024,rubber,[.035,.891,-.57]);
 cylinder(.031,.006,gloss,[.035,.891,-.553]);
 torus(.031,.0025,satin,[.035,.891,-.547],statics,6,32);
 box(.0015,.024,.0015,light,[.035,.899,-.543],[0,0,-.45]);
 // Pedal well, floor and visible side sill/door upper trim. No hands/body.
 box(1.30,.045,1.35,felt,[0,.155,-.05]);
 for(const x of [-.46,-.28]){
  rounded(x<-.4?.073:.040,.12,.018,.010,alloy,[x,.31,-.63],[-.22,0,0]);
  for(let i=0;i<4;i++)box(x<-.4?.050:.026,.006,.004,rubber,[x,.275+i*.024,-.611],[-.22,0,0]);
 }
 // Door cards use softly rolled horizontal layers instead of a floating dash.
 for(const sign of [-1,1]){
  const x=sign*.685;
  rounded(.77,.31,.050,.055,leather,[x,.62,.03],[0,Math.PI/2,0]);
  rounded(.83,.060,.057,.025,leather,[x,.823,.06],[0,Math.PI/2,0]);
  // Narrow satin horizontal strip, recessed grip and dark inner sill.
  rounded(.56,.009,.011,.003,alloy,[sign*.650,.765,.06],[0,Math.PI/2,0]);
  rounded(.28,.050,.048,.018,soft,[sign*.644,.657,.13],[0,Math.PI/2,0]);
  rounded(.20,.021,.027,.009,rubber,[sign*.622,.668,.135],[0,Math.PI/2,0]);
  rounded(.72,.035,.066,.014,felt,[sign*.70,.85,.09],[0,Math.PI/2,0]);
  // Actual windscreen side envelope anchor, inner A-pillar lining, estimated.
  const a=new T.Vector3(sign*.70,.865,-.69),b=new T.Vector3(sign*.63,1.235,-.13),v=b.clone().sub(a);
  const pillar=box(.038,.054,v.length(),felt,a.clone().add(b).multiplyScalar(.5).toArray());
  pillar.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),v.normalize());
  box(.06,.035,.67,felt,[sign*.63,1.248,.25],[0,0,sign*.12]);
 }
 // Passenger seat and driver seat edge; avoid geometry behind driver eye.
 for(const x of [-.38,.38]){
  rounded(.40,.10,.48,.055,seat,[x,.31,.39],[0,0,0]);
  rounded(.36,.50,.09,.055,seat,[x,.56,.71],[.13,0,0]);
  rounded(.22,.20,.10,.07,leather,[x,.91,.77],[.09,0,0]);
 }
 // 992.1 coupe rear cabin, original reference-modeled proportions, not OEM CAD.
 // Existing normalized shell sections place the inner rear glazing at
 // z=1.1/y=1.14, z=1.4/y=1.06, and the opaque surrounding trim below it.
 // The compact twin buckets, integrated backs, carpet shelf and trim remain
 // well below/inside that actual aperture; no taller invented headrests.
 const rearTrim=new T.Group();rearTrim.name='rear-cabin-9921-original';root.add(rearTrim);rearTrim.visible=false;
 // Two short separate bucket cushions with rounded outboard and inboard bolsters.
 for(const sign of [-1,1]){
  const x=sign*.255;
  rounded(.36,.09,.32,.04,seat,[x,.33,1.025],[.08,0,0],rearTrim);
  rounded(.25,.035,.22,.015,soft,[x,.382,1.015],[.08,0,0],rearTrim);
  for(const edge of [-1,1])rounded(.045,.055,.30,.022,leather,[x+edge*.145,.382,1.025],[.08,0,0],rearTrim);
  // Backrest is one compact padded piece, with integral shoulder curvature.
  rounded(.35,.38,.075,.065,seat,[x,.558,1.295],[-.22,0,0],rearTrim);
  rounded(.255,.28,.018,.05,soft,[x,.564,1.247],[-.22,0,0],rearTrim);
  for(const edge of [-1,1])rounded(.045,.295,.029,.021,leather,[x+edge*.143,.566,1.246],[-.22,0,0],rearTrim);
 }
 // Rear footwell/carpet and raised center tunnel; no fake third seat.
 rounded(.92,.055,.57,.03,felt,[0,.245,1.01],[0,0,0],rearTrim);
 rounded(.136,.20,.43,.05,leather,[0,.355,1.06],[0,0,0],rearTrim);
 // Stepped short parcel shelf under, not across, the sloped rear glass.
 // Sculpted carpet parcel shelf slopes up toward the lower opaque glass
 // surround, rather than exposing the exterior engine-deck rib geometry.
 // Stations follow the actual shell y/z survey; transverse edge falls away
 // beneath the narrowing rear body and never extends through its glass.
 loft([
  [[-.50,.77,1.21],[-.50,.82,1.21],[-.35,.84,1.21],[.35,.84,1.21],[.50,.82,1.21],[.50,.77,1.21]],
  [[-.48,.82,1.34],[-.48,.89,1.34],[-.34,.92,1.34],[.34,.92,1.34],[.48,.89,1.34],[.48,.82,1.34]],
  [[-.43,.89,1.46],[-.43,.93,1.46],[-.28,.958,1.46],[.28,.958,1.46],[.43,.93,1.46],[.43,.89,1.46]],
  [[-.39,.92,1.51],[-.39,.945,1.51],[-.25,.974,1.51],[.25,.974,1.51],[.39,.945,1.51],[.39,.92,1.51]]
 ],felt,rearTrim);
 // Inboard C pillar and rear side card: follow the sampled opaque side
 // envelope, leaving the existing triangular quarter glass untouched.
 for(const sign of [-1,1]){
  const a=new T.Vector3(sign*.515,1.090,.94),b=new T.Vector3(sign*.515,.943,1.43),v=b.clone().sub(a);
  const lining=rounded(.042,.034,v.length(),.014,felt,a.clone().add(b).multiplyScalar(.5).toArray(),[0,0,0],rearTrim,undefined,2);
  lining.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),v.normalize());
  rounded(.44,.17,.039,.035,leather,[sign*.515,.785,1.12],[0,Math.PI/2,0],rearTrim);
  rounded(.44,.045,.044,.018,felt,[sign*.515,.89,1.12],[0,Math.PI/2,0],rearTrim);
 }
 // Gauge geometry. Analog center tach with 0–8k scale, black face,
 // metal ring and two illuminated side displays. Geometry-only type marks.
 const tachX=-.38,tachY=.867,tachZ=-.348;
 cylinder(.064,.011,satin,[tachX,tachY,tachZ]);
 cylinder(.057,.009,gloss,[tachX,tachY,tachZ+.008]);
 torus(.057,.0024,alloy,[tachX,tachY,tachZ+.017],statics,6,40);
 const arcAngle=(f)=>Math.PI*1.25-f*Math.PI*1.5;
 for(let i=0;i<=40;i++){
  const a=arcAngle(i/40),r=.050,len=i%5===0?.009:.0045;
  box(.0013,len,.0016,i>=35?red:light,[tachX+Math.cos(a)*(r-len*.3),tachY+Math.sin(a)*(r-len*.3),tachZ+.016],[0,0,a-Math.PI/2]);
 }
 const digitMask=[0x3f,0x06,0x5b,0x4f,0x66,0x6d,0x7d,0x07,0x7f,0x6f];
 function digits(parent,x,y,z,w,h,count,initial=0){
  const g=new T.Group();parent.add(g);const display=[];
  for(let i=0;i<count;i++){
   const center=x+(i-(count-1)/2)*w*1.25,segs=[];
   const ps=[[0,h/2,w*.78,.0017],[w/2,h/4,.0017,h*.44],[w/2,-h/4,.0017,h*.44],[0,-h/2,w*.78,.0017],[-w/2,-h/4,.0017,h*.44],[-w/2,h/4,.0017,h*.44],[0,0,w*.78,.0017]];
   for(const [dx,dy,sw,sh] of ps)segs.push(box(sw,sh,.001,light,[center+dx,y+dy,z],[0,0,0],g));
   display.push(segs);
  }
  const set=v=>{const str=String(Math.max(0,Math.min(10**count-1,Math.round(v)))).padStart(count,' ');for(let i=0;i<count;i++){const d=Number(str[i]),mask=str[i]===' '?0:digitMask[d]??0;display[i].forEach((s,j)=>s.visible=!!(mask&(1<<j)));}};
  set(initial);return {g,set};
 }
 // Static labels use same original small vector digit segments (merged below).
 for(let i=0;i<=8;i++){const a=arcAngle(i/8);const d=digits(statics,tachX+Math.cos(a)*.034,tachY+Math.sin(a)*.034,tachZ+.018,.0042,.0075,1,i);for(const child of [...d.g.children])if(child.isMesh&&!child.visible){child.removeFromParent();child.geometry.dispose();}}
 const tachNeedle=new T.Group();tachNeedle.name='analog-tach-needle';tachNeedle.position.set(tachX,tachY,tachZ+.020);root.add(tachNeedle);
 box(.0022,.043,.003,needleMat,[0,.020,0],[0,0,0],tachNeedle);
 cylinder(.006,.004,satin,[tachX,tachY,tachZ+.024]);
 // Two side digital panels show four distinct circular dial positions
 // flanking the central analog tach. Outer positions visibly smaller in
 // the curved fascia. Only actual speed and tach display live values.
 for(const [key,x,r] of [['outer-left',-.559,.040],['inner-left',-.487,.044],['inner-right',-.273,.044],['outer-right',-.201,.040]]){
  const dial=new T.Group();dial.name='dial-'+key;root.add(dial);
  cylinder(r,.002,glass,[x,.860,-.349],dial);
  torus(r-.003,.0011,dim,[x,.860,-.345],dial,5,32);
  for(let i=0;i<9;i++){const a=arcAngle(i/8);box(.001,.004,.001,light,[x+Math.cos(a)*(r-.009),.860+Math.sin(a)*(r-.009),-.343],[0,0,a-Math.PI/2]);}
 }
 const speedDisplay=digits(root,-.487,.860,-.339,.010,.018,3);speedDisplay.g.name='speed-digits';
 for(let i=0;i<4;i++)box(.043,.0016,.001,dim,[-.225,.879-i*.011,-.333]);
 box(.027,.003,.002,blue,[-.225,.845,-.332]);
 // Separate steering column and wheel, tilted as the reference photos.
 const column=new T.Group();column.position.set(...L.wheel);column.rotation.x=L.columnTilt;root.add(column);
 cylinder(.040,.18,rubber,[-.38,.815,-.27]);
 const wheel=new T.Group();wheel.name='steering-wheel-pivot';column.add(wheel);
 // Fine leather rim, stepped round horn pad and three actual spokes.
 torus(L.wheelRadius-.015,.015,leather,[0,0,0],wheel,12,64);
 torus(L.wheelRadius-.015,.0012,soft,[0,0,.013],wheel,5,64);
 cylinder(.066,.025,rubber,[0,0,-.004],wheel);
 cylinder(.058,.013,satin,[0,0,.010],wheel);
 const hub=new T.Group();hub.name='neutral-wheel-hub';wheel.add(hub);
 cylinder(.052,.020,leather,[0,0,.018],hub);
 torus(.054,.0022,soft,[0,0,.025],wheel,6,48);
 for(const sign of [-1,1]){
  shape([[sign*.051,.024],[sign*.139,.035],[sign*.161,.015],[sign*.146,-.018],[sign*.051,-.018]],.016,leather,[0,0,0],[0,0,0],wheel);
  shape([[sign*.062,-.014],[sign*.139,-.013],[sign*.151,-.006],[sign*.063,-.005]],.005,alloy,[0,0,.011],[0,0,0],wheel);
  rounded(.060,.027,.007,.006,gloss,[sign*.108,.015,.011],[0,0,sign*-.06],wheel);
  box(.013,.008,.006,alloy,[sign*.107,.015,.018],[0,0,0],wheel);
  for(let j=0;j<3;j++)box(.005,.0016,.0014,dim,[sign*.108,.009+j*.006,.020],[0,0,0],wheel);
  // Open split V lower spoke, no slab blocking the central opening.
  const spoke=new T.Group();spoke.name='lower-spoke-open-'+(sign<0?'left':'right');wheel.add(spoke);
  shape([[sign*.044,-.039],[sign*.022,-.145],[sign*.034,-.158],[sign*.059,-.047]],.017,leather,[0,0,0],[0,0,0],spoke);
  shape([[sign*.048,-.049],[sign*.027,-.148],[sign*.031,-.152],[sign*.053,-.051]],.005,alloy,[0,0,.012],[0,0,0],spoke);
 }
 // Fixed-to-column PDK paddles (not rotated with wheel rim).
 for(const sign of [-1,1])rounded(.025,.09,.008,.008,alloy,[sign*.115,.034,-.029],[0,0,sign*-.13],column);
 // Static grouping: opaque surfaces consolidated per material into shared
 // geometry. Avoid a separate draw for every tick or trim element.
 function batch(group){
  group.updateMatrixWorld(true);const inv=group.matrixWorld.clone().invert(),packs=new Map(),old=[];
  group.traverse(o=>{if(!o.isMesh||!o.visible||o.parent?.name==='neutral-wheel-hub'||o.parent?.name?.startsWith('lower-spoke-open-'))return;const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));const arr=packs.get(o.material)??[[],[]];arr[0].push(g.attributes.position.array);arr[1].push(g.attributes.normal.array);packs.set(o.material,arr);g.dispose();old.push(o);});
  for(const o of old){o.geometry.dispose();o.removeFromParent();}
  for(const [m,[ps,ns]] of packs){const merge=rows=>{const out=new Float32Array(rows.reduce((n,a)=>n+a.length,0));let at=0;for(const a of rows){out.set(a,at);at+=a.length;}return out;};const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(merge(ps),3));g.setAttribute('normal',new T.BufferAttribute(merge(ns),3));g.computeBoundingSphere();const o=new T.Mesh(g,m);group.add(o);}
 }
 batch(statics);batch(wheel);batch(rearTrim);
 const eyeMount={position:[...L.eye],direction:new T.Vector3(0,-.085,-1).normalize().toArray()};
 const finite=(x,f=0)=>Number.isFinite(x)?x:f;
 function update({wheelAngle=0,speed=0,rpm=0}={}){
  // Absolute wheel angle comes from the shared source-calibrated,
  // time-based presentation transform; positive local Z is left.
  wheel.rotation.z=finite(wheelAngle);
  tachNeedle.rotation.z=arcAngle(Math.max(0,Math.min(1,finite(rpm)/8000)))-Math.PI/2;
  speedDisplay.set(Math.abs(finite(speed))*2.23693629);
 }
 update();
 function dispose(){root.traverse(o=>{if(o.isMesh)o.geometry.dispose();});for(const m of materials)m.dispose();root.removeFromParent();}
 // A true seated, over-shoulder look through the original rear glazing.
 const rearEyeMount={position:[...L.eye],direction:[.25,.025,1]};
 return {group:root,wheelPivot:wheel,eyeMount,rearEyeMount,rearTrim,update,dispose};
}
