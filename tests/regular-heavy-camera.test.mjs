import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import * as T from 'three';import {createHash} from 'node:crypto';
import {load,spec} from './decode-fleet.mjs';
import {heavyLegacyCameraPosition} from '../src/regular-heavy-camera.js';
const fixtures={
 hgv:['packed-carla-hgv-reviewed.glb',Math.PI/2,3.381,3.47,7.977,'ef199c780f1a4da8c2ce96d35bd604293e749a9e3f4476a3426bca9c39ad1e90'],
 ambulance:['carla-ambulance-reviewed-livery.glb',Math.PI/2,2.617,2.431,6.366,'e0b749140dbfa7c1bef8463c4f2983e61092bc6a9e0c15da622fcbb76cf10c94'],
 truck:['packed-carla-truck.glb',Math.PI/2,2.63,2.47,5.2,'0e5265b39c0d779fecead58e1c69cf69869f7c2a55152201497d813acafbb1fd']
};
for(const [id,row] of Object.entries(fixtures))spec[id]=row.slice(0,5);
const get=(id)=>{const root=load(id).root;/* Conservative geometric clearance: reject a ray crossing any actual surface, even its back face. Native old rendered clipping is separate evidence. */root.traverse(o=>{if(o.isMesh)o.material.side=T.DoubleSide;});return root;};
const eye=(id,rear)=>{const [, ,w,h,l]=fixtures[id];return new T.Vector3(0,rear?2.2:Math.max(1.43,h*.94),rear?-2.3:-Math.max(1.7,l*.38));};
const aim=rear=>new T.Vector3(0,rear?1.1:1.07,rear?30:-20);
function sample(root,position,target,aspect=1280/720,fov=67,xy=[[0,0],[-.25,0],[.25,0],[0,.2],[-.25,.2],[.25,.2]]){
 const camera=new T.PerspectiveCamera(fov,aspect,.1,460);camera.position.copy(position);camera.lookAt(target);camera.updateMatrixWorld(true);const r=new T.Raycaster();r.near=camera.near;return xy.map(([x,y])=>{r.setFromCamera(new T.Vector2(x,y),camera);return r.intersectObject(root,true)[0]?.distance??null;});
}
test('exact decoded near-tier source assets, old blocked camera, new real central/upper road aperture',()=>{
 for(const [id,[asset,rot,w,h,l,hash]] of Object.entries(fixtures)){
  const b=fs.readFileSync(new URL('../src/assets/'+asset,import.meta.url));assert.equal(createHash('sha256').update(b).digest('hex'),hash);
  const root=get(id),box=new T.Box3().setFromObject(root);for(const [a,b] of [[box.min.x,-w/2],[box.min.y,0],[box.min.z,-l/2],[box.max.x,w/2],[box.max.y,h],[box.max.z,l/2]])assert(Math.abs(a-b)<1e-6);
  for(const rear of id==='hgv'?[false,true]:[true])for(const fov of [59,67,80]){
   const old=eye(id,rear),target=aim(rear),hits=sample(root,old,target,1280/720,fov);assert(hits.some(x=>x!==null),id+' expected old obstruction');
   const next=heavyLegacyCameraPosition({carId:id,legacy:1,rear,eye:old,aim:target,body:{position:new T.Vector3(),quaternion:new T.Quaternion()},heading:0,near:.1,fov});assert(next,id);
   assert(next.z<old.z);if(rear)assert(next.y>old.y);else assert.equal(next.y,old.y);
   for(const aspect of [1280/720,390/844,320/568,844/390]){assert.deepEqual(sample(root,next,target,aspect,fov),[null,null,null,null,null,null],id+' '+rear+' '+aspect);if(rear)assert.deepEqual(sample(root,next,target,aspect,fov,[[0,-.1],[-.25,-.1],[.25,-.1]]),[null,null,null],id+' actual below-center rear-road aperture');}
  }
 }
});
test('actual transformed source geometry preserves yaw and meaningful road rays under sampled pitch/roll/ride',()=>{
 for(const id of Object.keys(fixtures)){
  const root=get(id);
  for(const rear of id==='hgv'?[false,true]:[true])for(const pitch of [-.10,.10])for(const roll of [-.08,.08])for(const heading of [-.30,.30]){
   const q=new T.Quaternion().setFromEuler(new T.Euler(pitch,-heading,roll,'YXZ')),position=new T.Vector3(2,.14,-6),pose=new T.Group();pose.position.copy(position);pose.quaternion.copy(q);pose.add(root);pose.updateMatrixWorld(true);
   const yaw=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-heading),old=eye(id,rear).applyQuaternion(yaw).add(position),target=aim(rear).applyQuaternion(yaw).add(position);
   const next=heavyLegacyCameraPosition({carId:id,legacy:1,rear,eye:old,aim:target,body:{position,quaternion:q},heading,near:.1,fov:67});assert(next,id);
   // Move only along the original yaw axis and Y, not sideways; aim untouched.
   const lateral=new T.Vector3(Math.cos(heading),0,Math.sin(heading));assert(Math.abs(next.clone().sub(old).dot(lateral))<1e-8);
   for(const aspect of [1280/720,390/844,844/390]){assert.deepEqual(sample(pose,next,target,aspect),[null,null,null,null,null,null],id+' transformed');if(rear)assert.deepEqual(sample(pose,next,target,aspect,67,[[0,-.1],[-.25,-.1],[.25,-.1]]),[null,null,null],id+' transformed rear road');}
   pose.remove(root);
  }
 }
});
test('unqualified vehicle/view and malformed pose fail unchanged; ambulance genuine hood not intercepted',()=>{
 const e=new T.Vector3(0,2,-2.3),a=new T.Vector3(0,1,30),base={carId:'hgv',legacy:1,rear:true,eye:e,aim:a,body:{position:new T.Vector3(),quaternion:new T.Quaternion()},heading:0,near:.1,fov:67};
 for(const p of [{carId:'porsche'},{carId:'tesla'},{carId:'ambulance',rear:false},{carId:'truck',rear:false},{rear:false,legacy:0},{rear:false,legacy:2},{heading:NaN},{near:0},{near:Infinity},{fov:NaN},{fov:180},{body:null},{body:{position:new T.Vector3(),quaternion:new T.Quaternion(0,0,0,0)}},{aim:new T.Vector3(0,1,-20)}])assert.equal(heavyLegacyCameraPosition({...base,...p}),null);
 assert.deepEqual(e.toArray(),[0,2,-2.3]);assert.deepEqual(a.toArray(),[0,1,30]);
});
test('regular entry exact lifecycle guard; renderer compile guard and unchanged mode registry',()=>{
 const main=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),render=fs.readFileSync(new URL('../src/render.js',import.meta.url),'utf8');
 assert.match(main,/driverViewsEnabled&&!cameraRankedLocked&&!wasRanked&&!rankedUI\?\.active\(\)&&!qaReplay&&!dailyWatch&&!homeOpen&&!garageOpen&&!worldOpen/);
 assert.match(render,/if\(REGULAR_DRIVER_VIEWS&&!visionFleet\)\{[\s\S]*?this\.regularHeavyCameraClearance=arguments\[3\]\?\.heavyCameraClearance/);
 assert.match(render,/if\(REGULAR_DRIVER_VIEWS&&this\.regularHeavyCameraClearance&&!menuPreview&&!arrive&&!s\.patrolIntro/);
 assert.match(render,/this\.regularHeavyCameraClearance\(\{carId:this\.heroSpec\.id,legacy:legacyCamera,rear:!!this\.rearView,eye:this\.camera\.position,aim:this\.cameraAim,body:this\.player,heading:h,near:this\.camera\.near,fov:this\.camera\.fov\}\)/);
 assert(!render.includes("from './regular-heavy-camera.js'"));
});

test('actual regular main callback keeps all excluded lifecycle modes inert and resumes only in casual drive',()=>{
 const main=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 const match=main.match(/heavyCameraClearance:driverViewsEnabled&&\['hgv','ambulance','truck'\]\.includes\(spec\.id\)\?\(args=>([^}]+)\):null\}\);/);assert(match);
 const keys=['driverViewsEnabled','cameraRankedLocked','wasRanked','rankedUI','qaReplay','dailyWatch','homeOpen','garageOpen','worldOpen','heavyLegacyCameraPosition','args'];
 const actual=new Function(...keys,'return '+match[1]);
 const marker={},base={driverViewsEnabled:true,cameraRankedLocked:false,wasRanked:false,rankedUI:{active:()=>false},qaReplay:null,dailyWatch:null,homeOpen:false,garageOpen:false,worldOpen:false,heavyLegacyCameraPosition:x=>x,args:marker};
 const run=patch=>actual(...keys.map(k=>({...base,...patch})[k]));
 assert.equal(run({}),marker);
 for(const p of [{driverViewsEnabled:false},{cameraRankedLocked:true},{wasRanked:true},{rankedUI:{active:()=>true}},{qaReplay:{}},{dailyWatch:{}},{homeOpen:true},{garageOpen:true},{worldOpen:true}])assert.equal(run(p),null);
 assert.equal(run({}),marker);
});
