import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewedAlignedCrosswalk} from '../src/atlanta-reviewed-aligned-crosswalk.js';
import {paintOverlapArea} from '../src/atlanta-crosswalk-reach.js';
// Tiny local reference signature and a planar fan mock, not an atlas fixture.
const road={"id":"311764308","osmWay":"311764308","nodes":["69372785","5996555203","5416381248","5416381232","5416381242","5416381236","5996555215","69228746","5996555218","12431635879","6869921094","5996555223","69365771","5996555227","9659822926","69372259","9659296927","69372787"],"points":[[-5.62,-2587.95],[-5.63,-2597.52],[-5.68,-2607.12],[-6.22,-2627.46],[-6.57,-2659.32],[-7.71,-2724.06],[-8,-2742.99],[-8.19,-2755.98],[-8.33,-2766.14],[-9.71,-2849.35],[-9.81,-2857.14],[-10.45,-2889.36],[-10.58,-2895.55],[-10.76,-2904.66],[-11.05,-2924.14],[-11.96,-2983.2],[-12.69,-3023.53],[-12.86,-3033.46]],"tags":{"highway":"secondary","name":"West Peachtree Street Northwest","oneway":"yes","lanes":"4","maxspeed":"30 mph","surface":"asphalt"},"clipped":false,"category":"motor"};
const control={"id":"5996555215","point":[-8,-2742.99],"tags":{"highway":"crossing","crossing":"traffic_signals"},"connected":true};
const plan=[[-8.19,-2755.98],[-14.7115,-2771.0046],[-22.9986,-2760.75],[-8.19,-2755.98],[-2.113,-2771.1956],[-14.7115,-2771.0046],[-8.19,-2755.98],[7.0905,-2757.1459],[-2.113,-2771.1956],[-8.19,-2755.98],[6.5049,-2750.8686],[7.0905,-2757.1459],[-8.19,-2755.98],[-1.6681,-2740.9553],[6.5049,-2750.8686],[-8.19,-2755.98],[-14.2666,-2740.7645],[-1.6681,-2740.9553],[-8.19,-2755.98],[-23.4002,-2754.45],[-14.2666,-2740.7645],[-8.19,-2755.98],[-22.9986,-2760.75],[-23.4002,-2754.45]];

const old={node:control.id,kind:'mapped-crosswalk',style:'lines',styleSource:'modeled-unspecified',vertices:[]};
const vertices=plan.flatMap(([x,z])=>[x,(z+2756)*.02,z]);
const fixture=()=>structuredClone({control,road,junction:'69228746',layer:0,elevated:false,vertices,paint:[old]});
const triangle=v=>Array.from({length:v.length/9},(_,i)=>[v.slice(i*9,i*9+3),v.slice(i*9+3,i*9+6),v.slice(i*9+6,i*9+9)]);
test('exact reference produces paired ladder only on unchanged supported fan',()=>{
 const f=fixture(),before=JSON.stringify(f),m=reviewedAlignedCrosswalk(f);
 assert(m);assert.equal(m.node,control.id);assert.equal(m.style,'ladder:paired');assert.equal(m.styleSource,'fulton-2023-2024-orthophoto');
 assert.equal(JSON.stringify(f),before);assert.equal(m.vertices.length%9,0);assert(m.vertices.length>900);
 for(let i=0;i<m.vertices.length;i+=3)assert(Math.abs(m.vertices[i+1]-(m.vertices[i+2]+2756)*.02-.026)<1e-8);
 const faces=triangle(m.vertices);assert(faces.every((face,i)=>paintOverlapArea(face,faces.slice(0,i))<1e-6));
});
test('source road geometry, tags, clip, control, grade and intersection changes preserve original fallback',()=>{
 for(const alter of [
  f=>f.road.points[0][0]+=.01,f=>f.road.nodes[0]='changed',f=>f.road.tags.oneway='no',f=>f.road.tags.lanes='3',f=>f.road.clipped=true,
  f=>f.control.point[0]+=.01,f=>f.control.tags['crossing:markings']='zebra',f=>f.control.connected=false,f=>f.control.id='5996555218',
  f=>f.junction='other',f=>f.elevated=true,f=>f.layer=1,f=>f.vertices[3]+=.1,f=>f.vertices[1]=NaN,
  f=>f.paint[0].style='zebra',f=>f.paint=[]
 ]){const f=fixture();alter(f);assert.equal(reviewedAlignedCrosswalk(f),null);}
});
test('existing unrelated fan paint overlap rejects entire replacement',()=>{
 const f=fixture(),m=reviewedAlignedCrosswalk(f);assert(m);f.paint.push({...old,node:'another',vertices:m.vertices.slice(0,9)});assert.equal(reviewedAlignedCrosswalk(f),null);
});
test('small allowed fan numerical differences retain a supported marking and do not alter source or mesh',()=>{
 const f=fixture();f.vertices[3]+=.001;const before=JSON.stringify(f);assert(reviewedAlignedCrosswalk(f));assert.equal(JSON.stringify(f),before);
});
