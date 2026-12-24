// Original low-poly architectural interpretations of public Atlanta landmarks.
// Footprints are OSM-derived; heights/submasses not tagged in OSM are estimates,
// documented in docs/atlanta-landmarks.md. No external imagery or texture assets.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {landmarkBaseHeight} from './atlanta-site-grades.js';

export const ATLANTA_LANDMARKS=Object.freeze({
 '38977297':{name:'The Varsity',height:9.5,model:'varsity',heightSource:'estimated main building and North Avenue blade sign'},
 '234941899':{name:'The Varsity drive-in canopy and V sign',height:13.716,model:'varsityCanopy',heightSource:'official Varsity timeline (45 ft sign); canopy estimated',siteEnvelope:{west:15,east:1.2,north:1.2,south:4}},
 '234941900':{name:'The Varsity Parking Deck',height:4.4,model:'varsityParking',heightSource:'estimated raised parking deck from SAH and county orthophoto'},
 '42706709':{name:'Georgia Tech • Tech Tower',height:31,model:'tech',heightSource:'estimated from historic 4-story building/7-story tower'},
 '714119667':{name:'Coda at Tech Square',height:118.9,model:'coda',heightSource:'OSM'},
 '39449840':{name:'Bank of America Plaza',height:311.8,model:'bank',heightSource:'OSM'},
 '536744534':{name:'Mercedes-Benz Stadium',height:93,model:'stadium',heightSource:'OSM'},
 '1001565075':{name:'1105 West Peachtree • Google',height:124.9,model:'google',heightSource:'OSM; podium and submasses estimated'},
 '1300600861':{name:'Ten Twenty Spring • EY',height:106,model:'ey',heightSource:'estimated from developer-confirmed 25 stories'},
 '977377065':{name:'Kendeda Building',height:12.29,model:'kendeda',heightSource:'estimated'},
 '1355836113':{name:'George Tower | Scheller Tower',height:78,model:'georgeScheller',heightSource:'estimated from 18-story and 14-story towers'},
 '42792936':{name:'Crum and Forster Building',height:13.5,model:'crum',heightSource:'estimated from historic facade'},
 '208355446':{name:'Fox Theatre',height:27,model:'fox',heightSource:'estimated main mass and minarets'},
 '42904130':{name:'The Westin Peachtree Plaza',height:230,model:'westin',heightSource:'architect-reported 754 ft'},
 '39448231':{name:'Atlanta Marriott Marquis',height:168.86,model:'marriott',heightSource:'architect-reported 554 ft converted to metres'},
 '40808010':{name:'Hyatt Regency Atlanta',height:95,model:'hyatt',heightSource:'architect-reported 312 ft'},
 '113041732':{name:'Georgia State Capitol',height:72.24,model:'capitol',heightSource:'Georgia Capitol Museum reported 237 ft'},
});
// OSM x=east, z=south. Determine the dominant facade orientation (modulo
// 90 degrees); preserve the actual polygon rather than rotating a generic box.
export function landmarkFrame(ring){
 const p=ring.length>2&&Math.hypot(ring[0][0]-ring.at(-1)[0],ring[0][1]-ring.at(-1)[1])<.001?ring.slice(0,-1):ring.slice();
 let ca=0,sa=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),t=Math.atan2(dz,dx)*4;ca+=len*Math.cos(t);sa+=len*Math.sin(t);}
 const angle=Math.atan2(sa,ca)/4,c=Math.cos(angle),s=Math.sin(angle);
 const q=p.map(([x,z])=>[c*x+s*z,-s*x+c*z]),xs=q.map(a=>a[0]),zs=q.map(a=>a[1]),x0=(Math.min(...xs)+Math.max(...xs))*.5,z0=(Math.min(...zs)+Math.max(...zs))*.5;
 return {x:c*x0-s*z0,z:s*x0+c*z0,angle,w:Math.max(...xs)-Math.min(...xs),d:Math.max(...zs)-Math.min(...zs),ring:q.map(([x,z])=>[x-x0,z-z0])};
}
const rectangle=(w,d,x=0,z=0)=>[[-w/2+x,-d/2+z],[w/2+x,-d/2+z],[w/2+x,d/2+z],[-w/2+x,d/2+z]];
const polygon=(r,y,h)=>{const shape=new THREE.Shape(r.map(([x,z])=>new THREE.Vector2(x,-z)));const g=new THREE.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,steps:1});g.rotateX(-Math.PI/2);g.translate(0,y,0);return g;};
const smoothRect=(w,d,r)=>{const out=[],x=w/2-r,z=d/2-r;for(const [cx,cz,start] of [[x,z,0],[-x,z,Math.PI/2],[-x,-z,Math.PI],[x,-z,Math.PI*1.5]])for(let j=0;j<=4;j++){const a=start+j*Math.PI/8;out.push([cx+r*Math.cos(a),cz+r*Math.sin(a)]);}return out;};
class MeshBatch{
 constructor(near){this.near=near;this.bins=new Map();}
 add(g,color,emissive=0){if(g.index){const n=g.toNonIndexed();g.dispose();g=n;}for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal')g.deleteAttribute(k);if(!g.attributes.normal)g.computeVertexNormals();const key=color+'|'+emissive;if(!this.bins.has(key))this.bins.set(key,{color,emissive,g:[]});this.bins.get(key).g.push(g);}
 prism(r,y,h,color){if(h>.005&&r.length>=3)this.add(polygon(r,y,h),color);}
 box(x,y,z,w,h,d,color,angle=0){if(Math.min(w,h,d)<=0)return;const g=new THREE.BoxGeometry(w,h,d);g.rotateY(angle);g.translate(x,y+h*.5,z);this.add(g,color);}
 beam(a,b,width,color,emissive=0){const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),v=q.clone().sub(p),len=v.length();if(len<.001)return;const g=new THREE.BoxGeometry(width,len,width);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize()));g.translate(...p.add(q).multiplyScalar(.5));this.add(g,color,emissive);}
 roof(a,b,w,d,y,h,color){const r=rectangle(w,d,a,b),top=[a,y+h,b];this.faces(r.flatMap((p,i)=>[[p[0],y,p[1]],[r[(i+1)%4][0],y,r[(i+1)%4][1]],top]),color);}
 cylinder(x,y,z,top,bottom,h,color,sides=12){const g=new THREE.CylinderGeometry(top,bottom,h,sides,1,false);g.translate(x,y+h*.5,z);this.add(g,color);}
 faces(vertices,color){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices.flat(),3));g.computeVertexNormals();this.add(g,color);}
 finish(){const group=new THREE.Group();for(const {color,emissive,g} of this.bins.values()){const merged=mergeGeometries(g,false);if(merged)group.add(new THREE.Mesh(merged,([0xc7cbc8,0xc9cecc].includes(color)?new THREE.MeshStandardMaterial({color,metalness:.18,roughness:.25,emissive:0xa4b3bc,emissiveIntensity:.15,side:THREE.DoubleSide}):new THREE.MeshLambertMaterial({color,emissive,emissiveIntensity:emissive?.55:0,side:THREE.DoubleSide}))));g.forEach(x=>x.dispose());}return group;}
}
const area=r=>r.reduce((n,p,i)=>{const b=r[(i+1)%r.length];return n+p[0]*b[1]-p[1]*b[0];},0);
function edges(r,f){const sign=Math.sign(area(r));for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len>.25)f(a,b,len,[dz/len*sign,-dx/len*sign],i);}}
function band(m,r,y,color,w=.18){edges(r,(a,b,l,n)=>m.beam([a[0]+n[0]*w*.3,y,a[1]+n[1]*w*.3],[b[0]+n[0]*w*.3,y,b[1]+n[1]*w*.3],w,color));}
function glazing(m,r,y,h,{spacing=3.5,floor=4.1,trim=0x909fa5,bands=0x344b59,width=.15}={}){
 const step=m.near?spacing:spacing*2.6,level=m.near?floor:floor*4;
 edges(r,(a,b,len,n)=>{if(len<1.5)return;for(let s=step;s<len-.6;s+=step){const t=s/len,x=a[0]+(b[0]-a[0])*t+n[0]*.09,z=a[1]+(b[1]-a[1])*t+n[1]*.09;m.beam([x,y,z],[x,y+h,z],width,trim);}});
 for(let dy=level;dy<h-.3;dy+=level)band(m,r,y+dy,bands,width);
}
function masonryWindows(m,r,y,h,levels,color=0x283c44,spacing=3.1,sills=true){const floor=h/levels;edges(r,(a,b,len,n)=>{if(len<3.2)return;const count=Math.max(1,Math.floor(len/(m.near?spacing:spacing*1.95)));for(let i=0;i<count;i++){const t=(i+.5)/count,x=a[0]+(b[0]-a[0])*t+n[0]*.15,z=a[1]+(b[1]-a[1])*t+n[1]*.15,angle=-Math.atan2(b[1]-a[1],b[0]-a[0]);for(let f=0;f<levels;f++){m.box(x,y+f*floor+floor*.18,z,Math.min(1.3,len/count*.47),floor*.58,.16,color,angle);if(m.near&&sills)m.box(x,y+f*floor+floor*.13,z,Math.min(1.65,len/count*.58),.18,.27,0xc8b39a,angle);}}});}
// Plain custom stroke lettering, not a downloaded font or logo image.
const glyph={T:[[0,1,1,1],[.5,1,.5,0]],E:[[0,0,0,1],[0,1,1,1],[0,.5,.8,.5],[0,0,1,0]],C:[[1,1,0,1],[0,1,0,0],[0,0,1,0]],H:[[0,0,0,1],[1,0,1,1],[0,.5,1,.5]],V:[[0,1,.5,0],[.5,0,1,1]],Y:[[0,1,.5,.5],[1,1,.5,.5],[.5,.5,.5,0]],F:[[0,0,0,1],[0,1,1,1],[0,.5,.8,.5]],O:[[0,0,0,1],[0,1,1,1],[1,1,1,0],[1,0,0,0]],X:[[0,0,1,1],[0,1,1,0]]};
function letters(m,word,x,y,z,h,axis,color,emissive=0){const w=h*.62,step=w*1.23,start=-(word.length-1)*step*.5-w*.5;for(let i=0;i<word.length;i++)for(const [a,b,c,d] of glyph[word[i]]??[]){const point=(u,v)=>axis==='x'?[x+start+i*step+u*w,y+v*h,z]:[x,y+v*h,z+start+i*step+u*w];m.beam(point(a,b),point(c,d),h*.12,color,emissive);}}
// Drive-in exterior reference angles: SAH Archipedia 001/002/003/006,
// 2020 Urbanize apron photograph, official 45-foot chrome-and-red sign.
// Dimensions except the freestanding pylon height are visual estimates.
Object.assign(glyph,{A:[[0,0,.5,1],[.5,1,1,0],[.25,.45,.75,.45]],R:[[0,0,0,1],[0,1,.85,1],[.85,1,.85,.55],[.85,.55,0,.55],[0,.55,1,0]],S:[[1,1,0,1],[0,1,0,.5],[0,.5,1,.5],[1,.5,1,0],[1,0,0,0]],I:[[0,1,1,1],[.5,1,.5,0],[0,0,1,0]]});
// Original stroke lettering with reversible facing direction and deliberate
// letter spacing. This is used only for readable masonry/site signage.
function varsityLetters(m,word,{x,y,z,h,span,axis='x',direction=1},color){
 const width=h*.63,step=(span-width)/(word.length-1||1);
 for(let i=0;i<word.length;i++)for(const [a,b,c,d] of glyph[word[i]]??[]){
 const u=(i-(word.length-1)/2)*step,point=(s,t)=>{const q=(u+(s-.5)*width)*direction;return axis==='x'?[x+q,y+t*h,z]:[x,y+t*h,z+q];};
 m.beam(point(a,b),point(c,d),h*.13,color);
 }
}
function varsity(m,f){
 const {w,d}=f,raw=f.ring,cream=0xd8c28d,maroon=0x7c292d,red=0xc92c36,chrome=0xc7cbc8,glass=0x354b4b,white=0xe6ddc7;
 // Soften the documented southwest Streamline Moderne corner without
 // extending the OSM outline. The actual roof boundary remains anchored.
 const ring=[];for(let i=0;i<raw.length;i++){const p=raw[i];if(p[0]<-10&&p[0]>-11&&p[1]>d*.49){const r=1.7;for(let j=0;j<=8;j++){const a=Math.PI-j*Math.PI/16;ring.push([p[0]+r+r*Math.cos(a),p[1]-r+r*Math.sin(a)]);}}else ring.push(p);}
 // Broad flat red parapet above cream ceramic-tile/stucco wall; no rooftop
 // V sign. The 45-ft pylon is a separate site object on the drive-in side.
 m.prism(ring,0,4.1,cream);m.prism(ring,4.1,1.05,maroon);m.prism(ring,5.15,.1,0xe2e2d8);
 band(m,ring,.28,maroon,.24);band(m,ring,4.11,red,.19);
 // Alternating raised accordion wall panels. The photographed east parking
 // elevation is honey-colored, with triangular maroon ends and corrugated
 // upper fascia. The other elevations retain the cream ceramic cladding.
 edges(ring,(a,b,len,n)=>{const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
 const at=(t,off=.06)=>[a[0]+dx*t+n[0]*off,a[1]+dz*t+n[1]*off],pt=(t,y,off=.06)=>[...at(t,off).slice(0,1),y,at(t,off)[1]];
 const stride=m.near?1.1:2.2;
 if(len>8&&Math.abs(dz)>.8){for(let t=0;t+stride<len+.01;t+=stride){
 const mid=t+stride*.5,zmid=at(mid)[1],east=n[0]>.75;
 // No panel overlay across the east-facing transom/entry.
 if(east&&(zmid>9&&zmid<22||zmid>d/2-2.5))continue;
 const lo=.58,hi=3.83;const l0=pt(t,lo),l1=pt(t,hi),p0=pt(mid,lo+.20,.13),p1=pt(mid,hi-.20,.13),r0=pt(t+stride,lo),r1=pt(t+stride,hi);
 m.faces([l0,p0,p1,l0,p1,l1],0xe1ce99);m.faces([p0,r0,r1,p0,r1,p1],0xcdb580);
 m.faces([l0,r0,p0,l1,p1,r1],maroon);
 }}
 // Shallow ceramic course joints on the photographed frontage and west wall.
 if(m.near&&len>2){for(let y of [1.1,2.05,3.0])m.beam(pt(.04,y,.018),pt(len-.04,y,.018),.028,0xbfad7f);
 // Narrow raised fins read as the actual vertically corrugated fascia.
 for(let t=.2;t<len-.16;t+=.42){const a=pt(t-.02,4.19,.08),b=pt(t+.02,4.19,.08),c=pt(t+.02,5.08,.08),d=pt(t-.02,5.08,.08);m.faces([a,b,c,a,c,d],0x8e3d41);}}
 });
 // North Avenue entry wall is on the south side of the building. Glass-block
 // rounded entrance surround, recessed door panels, porthole, chrome marquee.
 const z=d/2-.6,x=-w*.06;const rounded=smoothRect(7.7,1.55,.70).map(([u,v])=>[u+x,v+z]);
 m.prism(rounded,.3,3.7,0xa5b6b1);band(m,rounded,3.85,chrome,.21);
 m.box(x,.05,z+.91,2.65,3.15,.10,glass);for(let i=-1;i<=1;i++)m.box(x+i*1.25,.1,z+1.02,.10,3.05,.10,chrome);for(let i of [-.48,.48]){m.box(x+i,1.35,z+1.04,.12,.09,.08,chrome);m.box(x+i,.18,z+1.04,1.03,.44,.05,chrome);}m.box(x,2.88,z+1.03,2.65,.12,.07,chrome);
 if(m.near){for(let i=0;i<8;i++){if(i>=2&&i<=5)continue;const xx=x+(i-3.5)*.87;m.box(xx,.38,z+.80,.78,2.93,.085,0x91a2a0);for(let j=0;j<8;j++)m.box(xx,.45+j*.36,z+.87,.78,.045,.04,white);for(let k=-1;k<=1;k++)m.box(xx+k*.25,.38,z+.87,.035,2.93,.04,white);}}
 const canopy=smoothRect(9.2,1.85,.65).map(([u,v])=>[u+x,v+z+.22]);m.prism(canopy,3.34,.13,chrome);m.prism(canopy,3.47,.105,red);m.prism(canopy,3.575,.13,chrome);m.prism(canopy,3.705,.09,red);m.prism(canopy,3.795,.12,chrome);
 for(const x0 of [w*.15,w*.32,w*.43]){m.box(x0,.35,d/2+.08,3.9,2.65,.14,glass);m.box(x0,3.02,d/2+.12,3.9,.13,.17,chrome);m.box(x0,.35,d/2+.18,.07,2.65,.075,chrome);}
 const portTrim=new THREE.CylinderGeometry(.60,.60,.10,24);portTrim.rotateX(Math.PI/2);portTrim.translate(x-6.1,2.30,d/2+.10);m.add(portTrim,chrome);const port=new THREE.CylinderGeometry(.52,.52,.13,20);port.rotateX(Math.PI/2);port.translate(x-6.1,2.30,d/2+.14);m.add(port,glass);
 if(m.near){for(let x0=-w*.24;x0<w*.5;x0+=1.4)m.box(x0,3.3,d/2+.025,.035,.75,.06,0xbeb09a);for(let y=3.4;y<4.0;y+=.4)m.box(w*.12,y,d/2+.03,w*.73,.035,.05,0xbeb09a);}
 // Vertical blade; actual North Avenue sign is narrow, white/silver, outlined red.
 const blade=(points,depth,col,dx=0,dz=0)=>{const g=new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([u,v])=>new THREE.Vector2(u,v))),{depth,bevelEnabled:false});g.translate(x+dx,0,d/2+.17+dz);m.add(g,col);};
 blade([[-.78,3.64],[.78,3.64],[.78,9.5],[-.78,8.96]],.24,maroon);
 blade([[-.65,3.80],[.65,3.80],[.65,9.24],[-.65,8.81]],.04,chrome,0,.25);
 m.box(x+.93,3.68,d/2+.18,.35,5.21,.38,0xa8b4b1);
 if(m.near)for(let i=0;i<14;i++)m.box(x+.93,3.76+i*.35,d/2+.39,.31,.025,.035,white);
 for(let i=0;i<7;i++)letters(m,'VARSITY'[i],x,8.62-i*.68,d/2+.48,.53,'x',red);
 // Spring Street / east parking elevation photographed with red lettering
 // across a 9-bay glazed transom, chrome/red cantilever marquee and glass blocks.
 const ex=w*.499,cz=15.3;
 m.box(ex+.035,.30,d/2-1.18,.10,3.85,2.36,maroon);m.box(ex-.5,.30,d/2+.04,1.02,3.85,.09,maroon);
 const sb=(z,y,l,h,col,depth=.11,offset=.10)=>m.box(ex+offset,y,z,depth,h,l,col);
 sb(cz,.32,12.1,2.18,0x91a2a0);
 for(let i=0;i<10;i++){const zz=cz+(i-4.5)*1.18;sb(zz,2.6,1.10,1.02,glass);sb(zz,3.00,1.10,.62,0x91a2a0,.065,.185);sb(zz+.56,2.54,.075,1.18,chrome,.16,.18);}
 sb(cz,2.5,12.1,.07,chrome,.17,.20);sb(cz,3.66,12.1,.075,chrome,.17,.20);
 sb(cz,.04,3.25,2.52,glass,.14,.20);for(let i=-1;i<=1;i++)sb(cz+i*1.03,.07,.10,2.39,chrome,.14,.30);
 for(let y of [.22,2.08])sb(cz,y,3.22,.09,chrome,.13,.29);
 if(m.near){for(let k=0;k<23;k++){const zz=cz+(k-11)*.50;if(Math.abs(zz-cz)<1.95)continue;sb(zz,.37,.042,1.93,chrome,.06,.22);}
 for(let y=.40;y<2.3;y+=.28)for(let zz of [cz-3.92,cz+3.92])sb(zz,y,4.0,.035,chrome,.06,.22);}
 const er=smoothRect(1.72,13.75,.56).map(([a,b])=>[a+ex+.25,b+cz]);
 for(const [yy,h,col] of [[2.37,.095,chrome],[2.465,.105,red],[2.57,.17,chrome],[2.74,.095,red],[2.835,.095,chrome]])m.prism(er,yy,h,col);
 varsityLetters(m,'THE VARSITY',{x:ex+.25,y:2.82,z:cz,h:.75,span:10.7,axis:'z',direction:-1},red);
 // Three short protective yellow bollards in front of the public storefront.
 if(m.near)for(let zz of [cz-5.7,cz+5.7,cz-2.25])m.cylinder(ex+.74,0,zz,.075,.08,1.02,0xd6bc60,8);
 // West drive-in side visible behind the long canopy: glazed block bands,
 // larger dark service windows, brick-red lower wall and red panel door.
 const wx=-w*.292;for(let zz of [-5,2,26]){m.box(wx-.09,.57,zz,.17,1.36,5.6,0x91a2a0);if(m.near){for(let j=-7;j<=7;j++)m.box(wx-.2,.57,zz+j*.37,.05,1.35,.035,chrome);for(let k=1;k<5;k++)m.box(wx-.2,.57+k*.27,zz,.05,.028,5.6,chrome);}}
 m.box(wx-.13,.05,14,.12,2.66,3.45,maroon);m.box(wx-.22,.30,14,.10,2.23,1.74,red);m.box(wx-.26,1.09,14,.07,.09,.36,chrome);
 // Roof flags and mechanical vents remain inside the actual roof plane.
 if(m.near){for(const [px,pz] of [[-7,29],[9,29],[12,7],[-3,-7]]){m.beam([px,5.17,pz],[px,7.5,pz],.075,chrome);m.faces([[px,7.5,pz],[px,6.7,pz],[px+1.3,7.15,pz]],red);}for(const [px,pz,bw,bd,bh] of [[8,18,2.5,1.9,.55],[8,-3,2.5,1.9,.55],[-6,-30,3,2.6,.8],[12,11,2.6,1.8,.65],[6,30,1.8,1.5,.7],[-3,22,3.1,2.4,.6],[0,-29,2.3,2,.7],[12,3,2,2,.55],[-4,1,2,3.2,.7],[-8,29,1.5,2.5,.8]])m.box(px,5.25,pz,bw,bh,bd,0x969891);}
}
function varsityCanopy(m,f){
 const {w,d}=f,red=0xc93137,chrome=0xc9cecc,cream=0xd8d3c1,shadow=0x777a75;
 const r=smoothRect(w,d,Math.min(1.28,w*.18));m.prism(r,3.18,.15,cream);
 // Solid polished stacked perimeter fascia: three bright chrome bands
 // separated by two red rounded accent bars, matching approach photo.
 for(const [yy,h,col] of [[3.33,.15,chrome],[3.48,.115,red],[3.595,.18,chrome],[3.775,.115,red],[3.89,.145,chrome]])m.prism(r,yy,h,col);
 m.prism(r,4.035,.07,cream);if(m.near)for(let i=0;i<5;i++){const x=(i-2)*w*.17;m.box(x,4.105,0,.085,.025,d*.94,shadow);}for(let i=0;i<6;i++)m.box(0,4.105,(i-2.5)*d*.15,w*.92,.045,.18,shadow);
 for(let i=0;i<(m.near?10:5);i++){const z=-d*.42+i*(d*.84)/(m.near?9:4);m.box(0,0,z,.32,3.18,.42,red);m.box(0,1.10,z,.34,.95,.44,chrome);}
 if(m.near){for(let i=0;i<12;i++)m.box(0,3.15,-d*.44+i*d*.88/11,5.7,.06,.09,0xf2efdc);for(let i=-2;i<=2;i++)m.box(i*w*.15,3.12,0,.075,.11,d*.96,shadow);}
 // Independent pylon base from the 2024 Fulton County orthophoto, within
 // approximately 0.5m image picking precision. Sign panel spans east-west.
 const dx=-227.1-f.x,dz=-2482.5-f.z,c=Math.cos(f.angle),sn=Math.sin(f.angle),x=c*dx+sn*dz,z=-sn*dx+c*dz,signY=13.716;
 m.cylinder(x,0,z,.26,.34,8.0,chrome,14);m.cylinder(x,0,z,.48,.56,.28,shadow,14);
 // Two tapered, silver-rimmed red wings and tapered lower triangular panel.
 // Flat original panels extruded along the north/south viewing normal.
 const face=(pts,depth,color,offset=0)=>{const sh=new THREE.Shape(pts.map(([u,v])=>new THREE.Vector2(u,v)));const g=new THREE.ExtrudeGeometry(sh,{depth,bevelEnabled:false});g.translate(x,0,z-depth/2+offset);m.add(g,color);};
 const wings=[[[-3.0,signY],[-1.05,signY],[.0,10.35],[-1.85,10.35]],[[3.0,signY],[1.05,signY],[.0,10.35],[1.85,10.35]],[[-1.75,10.36],[1.75,10.36],[.58,7.65],[-.58,7.65]]];
 for(const poly of wings){face(poly,.28,chrome);const center=poly.reduce((p,q)=>[p[0]+q[0]/poly.length,p[1]+q[1]/poly.length],[0,0]);const inset=poly.map(p=>p.map((v,i)=>center[i]+(v-center[i])*.86));for(const dir of [-1,1])face(inset,.05,red,dir*.17);}
 const disk=new THREE.CylinderGeometry(.58,.58,.35,24);disk.rotateX(Math.PI/2);disk.translate(x,12.53,z);m.add(disk,red);
 m.box(x,10.21,z,6.65,.84,.60,chrome);m.box(x,10.11,z,6.72,.12,.65,shadow);
 // Widely spaced red individual capitals (the sign designer's real lettering
 // is a straight bold sans serif). Both faces readable, not mirrored.
 for(const dir of [-1,1]){varsityLetters(m,'VARSITY',{x,y:10.35,z:z+dir*.34,h:.60,span:5.73,direction:dir},red);varsityLetters(m,'THE',{x,y:11.09,z:z+dir*.22,h:.28,span:.8,direction:dir},cream);}
}
function varsityParking(m,f){
 const {ring}=f,brick=0x8f5140,concrete=0xbab5a4,shadow=0x646967,red=0x8d3031;
 // Open-sided garage rather than opaque generic warehouse. Raised floor deck,
 // slender supports and brick lower walls are modeled on the mapped polygon.
 for(const y of [.12,3.80])m.prism(ring,y,.43,concrete);
 edges(ring,(a,b,len,n)=>{const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;for(let t=.6;t<len-.4;t+=m.near?5.4:10.8){const x=a[0]+dx*t-n[0]*.42,z=a[1]+dz*t-n[1]*.42;m.box(x,.45,z,.54,3.35,.54,brick);}m.beam([a[0],4.29,a[1]],[b[0],4.29,b[1]],.21,concrete);});
 if(m.near){band(m,ring,1.05,shadow,.16);
 // Yellow angled parking bays visible on the public 2024 overhead image.
 edges(ring,(a,b,len,n)=>{if(len<24)return;const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;for(let t=3;t<len-3;t+=3.25){const x=a[0]+dx*t-n[0]*.6,z=a[1]+dz*t-n[1]*.6;m.beam([x,4.27,z],[x-n[0]*4.3+dx*1.6,4.27,z-n[1]*4.3+dz*1.6],.12,0xb79232);}});
 }
}
function tech(m,f){const {ring,w,d}=f,brick=0x853f35,trim=0xc3ae94,slate=0x414952;
 m.prism(ring,0,1.1,0x888b86);m.prism(ring,1.1,14.1,brick);band(m,ring,1.35,trim,.28);band(m,ring,14.4,trim,.32);masonryWindows(m,ring,1.4,12.6,4);
 // Low hipped slate wings; seven-storey central tower on the south face.
 m.roof(0,-d*.07,w*.82,d*.75,15.2,4.6,slate);
 const tw=Math.min(9,w*.29),td=Math.min(10,d*.25),tz=d*.33;
 m.box(0,1,tz,tw,24.5,td,brick);m.box(0,24,tz,tw+.55,.65,td+.55,trim);
 const tr=rectangle(tw,td,0,tz);masonryWindows(m,tr,2,20,5,0x273e47);band(m,tr,23.9,trim,.26);
 m.roof(0,tz,tw+.5,td+.5,25.45,5.55,slate);
 for(const x of [-tw*.43,tw*.43]){m.cylinder(x,22,tz+td*.43,.36,.45,3,brick,8);m.cylinder(x,25,tz+td*.43,0,.54,1.6,slate,8);}
 const signY=22.2;letters(m,'TECH',0,signY,tz+td/2+.24,2.35,'x',0xe8d2aa,0x9e331b);letters(m,'TECH',0,signY,tz-td/2-.24,2.35,'x',0xe8d2aa,0x9e331b);
 letters(m,'TECH',tw/2+.24,signY,tz,2.35,'z',0xe8d2aa,0x9e331b);letters(m,'TECH',-tw/2-.24,signY,tz,2.35,'z',0xe8d2aa,0x9e331b);
 // Simplified double arch entry glazing / pale lintel.
 m.box(0,.9,tz+td/2+.16,tw*.64,3.4,.2,0x27363b);m.box(0,.9,tz+td/2+.28,.35,3.5,.25,trim);m.box(0,4.25,tz+td/2+.28,tw*.71,.32,.22,trim);
}
function coda(m,f){const {ring,w,d}=f;const glass=0x325568,trim=0xabbac1;
 m.prism(ring,0,15,0x4a5459);glazing(m,ring,0,14,{spacing:4,floor:4,trim:0x8e9b9f});
 m.prism(ring,15,103.9,glass);glazing(m,ring,15,103.9,{spacing:3.4,floor:4.45,trim,bands:0x526b79});
 for(const y of [41,69,95,118])band(m,ring,y,0x80949c,.26);
 // The visible rounded collaborative-core form and pale flared column.
 const cx=w*.1,cz=-d*.09,r=Math.min(w,d)*.075;m.cylinder(cx,15,cz,r,r,103,0x55778a,18);m.cylinder(cx,2,cz,r,.55,13,0xc6cac8,16);
 for(let k=0;k<(m.near?12:5);k++){const a=k*Math.PI*2/(m.near?12:5);m.beam([cx+(r+.03)*Math.cos(a),15,cz+(r+.03)*Math.sin(a)],[cx+(r+.03)*Math.cos(a),118,cz+(r+.03)*Math.sin(a)],.18,trim);}
}
function bank(m,f){const {ring,w,d}=f;const granite=0xa28b83,gold=0xd3a956,black=0x46505a;
 m.prism(ring,0,7.5,0x87776f);m.prism(ring,7.5,247.5,granite);
 glazing(m,ring,8,246,{spacing:3.0,floor:9.6,trim:0x685e5c,bands:0x8a7a74,width:.23});
 edges(ring,(a,b,len,n)=>{const spacing=m.near?3.5:7;for(let q=spacing*.5;q<len-.25;q+=spacing){const t=q/len,x=a[0]+(b[0]-a[0])*t+n[0]*.07,z=a[1]+(b[1]-a[1])*t+n[1]*.07;m.beam([x,8,z],[x,252,z],m.near?.82:1.05,0x53616a);}});
 for(const y of [8,45,100,155,210,248,255])band(m,ring,y,0xb5a094,.55);
 const a=w*.35,b=d*.35;const points=[[-a,255,-b],[a,255,-b],[a,255,b],[-a,255,b]];m.prism(rectangle(w*.70,d*.70),255,4,black);
 const apex=[0,291.8,0];for(let i=0;i<4;i++){m.beam(points[i],points[(i+1)%4],1.4,gold);m.beam(points[i],apex,1.15,gold,0x352006);if(m.near)for(let j=1;j<8;j++){const t=j/8,p=points[i].map((v,k)=>v+(apex[k]-v)*t),q=points[(i+1)%4].map((v,k)=>v+(apex[k]-v)*t);m.beam(p,q,.53,gold);if(j<7){const q2=points[(i+1)%4].map((v,k)=>v+(apex[k]-v)*(t+1/8));m.beam(p,q2,.38,gold);}}}
 m.cylinder(0,291.8,0,.3,1.05,20,gold,8);
}
function stadium(m,f){const {ring,w,d}=f;const steel=0x9ba4a8; m.prism(ring,0,31,0x68767c);
 const n=ring.length,outer=ring.map(([x,z])=>[x*.99,58,z*.99]),upper=ring.map(([x,z],i)=>[x*.90,71+(i%2)*9,z*.90]);
 for(let i=0;i<n;i++){const j=(i+1)%n,a=[ring[i][0],31,ring[i][1]],b=[ring[j][0],31,ring[j][1]],c=outer[i],e=outer[j];m.faces([a,b,c,b,e,c],i%3===0?0x47616d:steel);m.faces([c,e,upper[i],e,upper[j],upper[i]],i%2?0xc2c7c6:0x879297);}
 m.prism(ring.map(([x,z])=>[x*.90,z*.90]),70,2,0xa3abad);
 const out=(a,r,y)=>[Math.cos(a)*w*.5*r,y,Math.sin(a)*d*.5*r],rim=Array.from({length:8},(_,i)=>out(i*Math.PI/4,.89,78+(i%2)*3)),inner=Array.from({length:8},(_,i)=>out(i*Math.PI/4+.34,.24,91.6));
 m.cylinder(0,74,0,Math.min(w,d)*.122,Math.min(w,d)*.122,14,0x41474c,8);
 for(let i=0;i<8;i++){const j=(i+1)%8;const a=rim[i],b=rim[j],c=inner[j],e=inner[i];m.faces([a,b,c,a,c,e],i%2===0?0xdadcd7:0xb6c0c2);m.beam(a,c,m.near?.9:1.4,0x7f8c91);m.beam(e,c,.75,0x64727a);}
 // Closed roof oculus with faceted petal seams; not a transparent hole.
 for(let i=0;i<8;i++)m.faces([inner[i],inner[(i+1)%8],[0,93,0]],i%2?0xc2c8c9:0xe0e0da);
 if(m.near){for(let i=0;i<n;i++){const a=outer[i],b=outer[(i+1)%n];m.beam([a[0],31,a[2]],a,.65,0xc0c8c8);m.beam(a,b,.65,0xc2c9c8);}}
}
function glassRect(m,x,z,w,d,y,h,glass=0x314e5c,trim=0x899da2,spacing=3.1){const r=rectangle(w,d,x,z);m.prism(r,y,h,glass);glazing(m,r,y,h,{spacing,floor:4.4,trim,bands:0x526773});return r;}
function google(m,f){const {ring,w,d}=f;const base=0x777c7b;m.prism(ring,0,23,base);glazing(m,ring,2,20,{spacing:4,floor:3.4,trim:0xb0b6b1,bands:0x4c5254});
 // The OSM ring is the composite development podium. Subtower positions
 // estimated within it; west facade office, lower hotel/condo volumes east.
 const tw=w*.46,td=d*.43,x=-w*.23,z=d*.19;let r=glassRect(m,x,z,tw,td,23,101.9,0x315b70,0x90a5ad,3.4);
 const ex=0xbfc9ca,br=.60;edges(r,(a,b,len,n)=>{for(let i=0;i<3;i++){const t=i/3,xx=a[0]+(b[0]-a[0])*t+n[0]*.30,zz=a[1]+(b[1]-a[1])*t+n[1]*.30;m.beam([xx,23,zz],[xx,124.9,zz],br,ex);}
 const levels=m.near?6:3;for(let i=0;i<levels;i++){const lo=23+i*101.9/levels,hi=23+(i+1)*101.9/levels,t=i%2?.08:.92;const p=[a[0]+(b[0]-a[0])*t+n[0]*.34,lo,a[1]+(b[1]-a[1])*t+n[1]*.34],q=[a[0]+(b[0]-a[0])*(1-t)+n[0]*.34,hi,a[1]+(b[1]-a[1])*(1-t)+n[1]*.34];m.beam(p,q,br,ex,0x18383c);}});
 band(m,r,124.7,ex,.7);glassRect(m,w*.23,-d*.19,w*.39,d*.40,23,55,0x778796,0xb4bab9,4.3);glassRect(m,w*.24,d*.23,w*.36,d*.32,23,39,0x686f77,0xb8b8b1,4);
 m.box(0,23,-d*.27,w*.22,.45,d*.18,0x657e57);
}
function ey(m,f){const {ring,w,d}=f;const copper=0x86664e,glass=0x344c58,dark=0x37464e;
 m.prism(ring,0,28,dark);glazing(m,ring,1,26,{spacing:2.9,floor:4.25,trim:0x727b7c,bands:0x454b4e});
 const podium=rectangle(w*.94,d*.71,0,d*.10);m.prism(podium,9,18,copper);glazing(m,podium,9,18,{spacing:2.4,floor:6,trim:0xa47a5c,bands:0x69513d,width:.2});
 const tw=w*.83,td=d*.77,y=30;const half=td*.44,a=glassRect(m,0,-td*.25,tw,half,y,76,glass,0x88999f,2.5),b=glassRect(m,0,td*.25,tw*.96,half,y,76,glass,0x839aa3,2.5);
 m.box(0,y,0,tw*.74,76,td*.11,0x25373f);for(const h of [53,76,99]){band(m,a,h,0x6e858c,.25);band(m,b,h,0x6e858c,.25);}
 // Podium-top terrace and staggered balcony edges from architect references.
 m.box(0,28,-d*.28,w*.60,.35,d*.19,0x70865c);letters(m,'EY',-tw*.5-.17,100,-td*.25,3.8,'z',0xe7e2d8,0x25221e);for(let i=0;i<(m.near?13:4);i++){const yb=35+i*(m.near?5:16);m.box(i%2?-tw*.44:tw*.44,yb,0,1.15,.21,td*.16,0x939c94);}
}
function kendeda(m,f){const {ring,w,d}=f;const timber=0xa9774b; m.prism(ring,0,8.5,0x876f58);glazing(m,ring,.4,8,{spacing:3.4,floor:4.2,trim:timber,bands:0x976f49,width:.25});
 const rw=w*.92,rd=d*.95,r=rectangle(rw,rd);
 m.prism(r,11.7,.45,0xe1e0d5);
 const cols=m.near?12:4,rows=m.near?18:6,cw=rw/cols,cd=rd/rows;
 for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)m.box(-rw/2+(i+.5)*cw,12.15,-rd/2+(j+.5)*cd,cw*.92,.14,cd*.92,(i+j)%5===0?0x3e6077:0x274456);
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)m.box(i*rw*.41,0,j*rd*.41,.42,11.8,.42,timber);
}
function georgeScheller(m,f){const {ring,w,d}=f,dark=0x31556b,trim=0xafb6ba;
 m.prism(ring,0,13,0x35434a);glazing(m,ring,1,12,{spacing:2.7,floor:4.3,trim,bands:0x6c7d84,width:.32});
 const tw=w*.42,td=d*.68,x=w*.24;
 const tall=glassRect(m,-x,0,tw,td,13,65,dark,0x8096a3,2.2);
 const shorter=glassRect(m,x,d*.06,tw,td*.88,13,49,0x3a6077,trim,2.1);
 for(const y of [27,43,58,77])if(y<78)band(m,tall,y,trim,.35);
 for(const y of [27,43,60])band(m,shorter,y,trim,.35);
 for(let i=0;i<(m.near?21:7);i++){const tx=x-tw/2+(i+.5)*tw/(m.near?21:7);m.beam([tx,13,d*.06+td*.44+.1],[tx,61,d*.06+td*.44+.1],.36,trim);}
}
function crum(m,f){const {ring,w,d}=f,brick=0x925a48,stone=0xc5b49e;
 m.prism(ring,0,10.3,brick);masonryWindows(m,ring,.8,8.5,3);band(m,ring,2.8,stone,.3);band(m,ring,9.6,stone,.34);m.roof(0,0,w*.85,d*.88,10.3,3.2,0x67443c);
 const x=-w*.47;for(let i=-1;i<=1;i++){const z=i*d*.22;m.box(x,0,z,.6,4.8,1,stone);m.box(x-.28,.3,z,.2,3.7,.8,0x36484a);}m.box(x-.1,4.75,0,.55,.46,d*.75,stone);
}
function fox(m,f){const {ring,w,d}=f,sand=0xc0a578,stone=0xe0c59d;
 m.prism(ring,0,14,sand);masonryWindows(m,ring,1,11,3,0x4c4e4d);for(const y of [2,9,13.7])band(m,ring,y,stone,.3);
 m.box(w*.20,13,0,w*.42,9,d*.70,0x957b5f);
 const x=-w*.38,z=d*.28;for(const dz of [-d*.31,d*.31]){m.cylinder(x,13,dz,1.8,2.4,10,sand,12);m.cylinder(x,23,dz,.3,2,4,0x756452,12);}
 m.cylinder(x,14,0,4.5,4.5,2,sand,16);m.cylinder(x,16,0,.3,4.5,4,0x7a966e,16);
 // Public exterior's distinctive vertical theatre marquee, plain original
 // stroke lettering rather than a photographed sign or traced logo.
 m.box(-w*.49,6,z,.42,10,2.0,0xa3252f);
 for(let i=0;i<3;i++)letters(m,'FOX'[i],-w*.49-.27,13.1-i*2.7,z,2.2,'z',0xf4df9e,0x6e3812);
 m.box(-w*.49,3.1,z,2.5,.52,8,0xa62b32);m.box(-w*.49,3.63,z,2.55,.35,8.1,0xd1b278);
}
function westin(m,f){
 const {ring,w,d}=f,blue=0x375268,r=Math.min(d,w)*.43,x=0,z=0;
 m.prism(ring,0,19,0x737b80);glazing(m,ring,1,17,{spacing:3.5,floor:4,trim:0x87959a,width:.23});
 const sides=m.near?36:20; m.cylinder(x,19,z,r,r,193,blue,sides);m.cylinder(x,212,z,r,r,8,0x263742,sides);
 for(let i=0;i<(m.near?36:12);i++){const t=i*Math.PI*2/(m.near?36:12),xx=x+Math.cos(t)*(r+.06),zz=z+Math.sin(t)*(r+.06);m.beam([xx,19,zz],[xx,220,zz],.14,0x8b9ca5);}
 for(let y=23;y<220;y+=m.near?7:22){const g=new THREE.TorusGeometry(r+.04,.10,4,sides);g.rotateX(Math.PI/2);g.translate(x,y,z);m.add(g,0x465a67);}
 m.cylinder(x,220,z,.06,.28,10,0xaeb7b9,6);
}
function marriott(m,f){
 const {ring,w,d}=f;const pale=0xaaa9a2,glass=0x2e4657;const base=12,h=168.86-base,tx=w*.19,tz=0;
 m.prism(ring,0,base,0x817f79);glazing(m,ring,1,10,{spacing:4,floor:4,trim:0xaaa89f});
 const w0=w*.47,d0=d*.58,levels=m.near?16:7;
 const shape=t=>rectangle(w0*(.64+.36*(1-t)**2),d0,tx,tz);
 for(let i=0;i<levels;i++){const t=i/levels,u=(i+1)/levels,a=shape(t),b=shape(u),y0=base+t*h,y1=base+u*h;
  for(let k=0;k<4;k++){const j=(k+1)%4,p=[a[k][0],y0,a[k][1]],q=[a[j][0],y0,a[j][1]],r=[b[k][0],y1,b[k][1]],s=[b[j][0],y1,b[j][1]];m.faces([p,q,r,q,s,r],k%2===0?glass:pale);m.beam(p,r,.32,pale);m.beam(r,s,.20,pale);
   if(k%2===0){const count=m.near?14:5;for(let n=1;n<count;n++){const p1=n/count;const interp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);m.beam(interp(p,q,p1),interp(r,s,p1),.15,pale);}}
  }
 }
 m.prism(shape(1),168.46,.4,pale);
 // Strong pale paired edge piers beside central atrium facade.
 for(const sign of [-1,1])m.box(tx+sign*w0*.11,base,tz+d0*.5+.04,w0*.09,h,.45,pale);
}
function hyatt(m,f){
 const {ring,w,d}=f,pale=0xa39c90,dark=0x41525d;
 m.prism(ring,0,8,0x777c7c);glazing(m,ring,1,6,{spacing:4,floor:3.2,trim:0xaeb0ab});
 const tw=w*.68,td=d*.66,x=w*.08,z=-d*.05,r=glassRect(m,x,z,tw,td,8,68,dark,pale,3.6);
 for(let y=12;y<76;y+=m.near?4:12)band(m,r,y,pale,.38);
 m.box(-w*.30,8,d*.17,w*.25,55,d*.38,pale);m.box(w*.28,8,d*.27,w*.28,52,d*.30,0x96938b);
 // Blue-domed rotating rooftop restaurant, signature saucer silhouette.
 const rr=Math.min(w,d)*.13;m.cylinder(x,76,z,rr*.45,rr*.45,5,pale,20);m.cylinder(x,81,z,rr,rr*.67,2.2,pale,24);m.cylinder(x,83.2,z,rr,rr,2.3,0x586f79,26);m.cylinder(x,85.5,z,rr*.95,rr,1.5,0xe3d8bd,24);
 const points=[];for(let i=0;i<=8;i++){const a=i*Math.PI/16;points.push(new THREE.Vector2(rr*.85*Math.cos(a),Math.sin(a)*8));}const g=new THREE.LatheGeometry(points,m.near?28:16);g.translate(x,87,z);m.add(g,0x287b9c);
}
function capitol(m,f){
 const {ring,w,d}=f,stone=0xd0c7b6,shadow=0x6c7474,gold=0xcaa646,trim=0xebe0c1;
 m.prism(ring,0,2,0xa7a394);m.prism(ring,2,20,stone);masonryWindows(m,ring,2.5,17.5,m.near?4:2,shadow,5.4,false);
 for(const y of (m.near?[2.1,7,19,21.8]:[21.8]))band(m,ring,y,trim,.36);
 // Public neoclassical columned facade and pediment.
 const portW=w*.29,portZ=d*.40;for(let i=0;i<6;i++){const x=(i-2.5)*portW/6;m.cylinder(x,1.9,portZ,.62,.72,14.7,stone,12);m.cylinder(x,16.6,portZ,.85,.72,.62,trim,12);}
 m.box(0,17.2,portZ,portW*.96,1.05,2.2,trim);m.roof(0,portZ,portW,3.0,18.25,3.6,trim);
 const r=Math.min(w,d)*.151;m.cylinder(0,22,0,r*1.07,r*1.18,3.2,stone,24);m.cylinder(0,25.2,0,r,r,16,stone,24);
 for(let i=0;i<(m.near?20:10);i++){const a=i*Math.PI*2/(m.near?20:10),x=Math.cos(a)*r,z=Math.sin(a)*r;m.beam([x,27,z],[x,40,z],.47,trim);}
 const points=[];for(let i=0;i<=12;i++){const t=i*Math.PI/24;points.push(new THREE.Vector2(r*Math.cos(t),21.3*Math.sin(t)));}const g=new THREE.LatheGeometry(points,m.near?32:20);g.translate(0,41.2,0);m.add(g,gold);
 for(let i=0;i<(m.near?16:4);i++){let last=null,a=i*Math.PI*2/(m.near?16:4);for(let j=0;j<=8;j++){const t=j*Math.PI/16,r0=r*Math.cos(t),p=[Math.cos(a)*r0,41.2+21.3*Math.sin(t),Math.sin(a)*r0];if(last)m.beam(last,p,.18,0xb38d32);last=p;}}
 m.cylinder(0,62.5,0,1.6,2.1,2.2,stone,12);m.cylinder(0,64.7,0,.7,1.3,3.1,gold,12);
 // Minimal original silhouette of the public statue atop the gold dome.
 m.cylinder(0,67.8,0,.36,.7,2.9,stone,8);m.cylinder(0,70.7,0,.38,.38,.65,stone,8);m.beam([0,70.4,0],[.8,72.15,0],.20,stone);
}
const models={varsity,varsityCanopy,varsityParking,tech,coda,bank,stadium,google,ey,kendeda,georgeScheller,crum,fox,westin,marriott,hyatt,capitol};
export function createAtlantaLandmark(building,elevation=()=>0,{detail='lod'}={}){
 const profile=ATLANTA_LANDMARKS[String(building?.id)];if(!profile)return null;
 const f=landmarkFrame(building.ring),make=near=>{const m=new MeshBatch(near);models[profile.model](m,f);return m.finish();};
 const model=detail==='lod'?new THREE.LOD():new THREE.Group();
 if(detail==='lod'){model.addLevel(make(true),0);model.addLevel(make(false),Math.max(420,Math.max(f.w,f.d,profile.height)*6.5));}
 else model.add(make(detail!=='far'));
 model.position.set(f.x,landmarkBaseHeight(building.id,f,elevation),f.z);model.rotation.y=-f.angle;
 model.name=profile.name;model.userData={osmId:String(building.id),landmark:true,...profile,footprint:building.ring,frame:{x:f.x,z:f.z,angle:f.angle,w:f.w,d:f.d}};
 return model;
}
